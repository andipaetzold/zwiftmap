import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { build } from "vite";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { handlePreloadError } from "./preloadError";

// Exercise the installed production initializer, including its access to .default.
const require = createRequire(import.meta.url);
const { lazy } = require(
  join(dirname(require.resolve("react/package.json")), "cjs/react.production.js"),
) as typeof import("react");

type Preload = (importer: () => Promise<unknown>) => Promise<unknown>;
let preload: Preload;

beforeAll(async () => {
  // Build Vite's actual helper rather than duplicating its error handling here.
  const result = await build({
    configFile: false,
    logLevel: "silent",
    plugins: [
      {
        name: "preload-error-test",
        resolveId(id) {
          if (id === "preload-error-test") return id;
        },
        load(id) {
          if (id === "preload-error-test") {
            return 'export { __vitePreload as preload } from "\0vite/preload-helper.js";';
          }
        },
      },
    ],
    build: {
      write: false,
      minify: false,
      rolldownOptions: {
        input: "preload-error-test",
        preserveEntrySignatures: "strict",
        output: { format: "iife", name: "PreloadTest" },
      },
    },
  });
  if (!("output" in result)) throw new Error("Expected a single Vite build");
  const chunk = result.output.find((item) => item.type === "chunk");
  if (!chunk) throw new Error("Expected Vite's preload helper");
  preload = new Function(`${chunk.code}; return PreloadTest.preload;`)() as Preload;
});

afterEach(() => {
  window.removeEventListener("vite:preloadError", handlePreloadError);
  vi.restoreAllMocks();
  sessionStorage.clear();
  document.body.replaceChildren();
});

function lazyImport(importPromise: Promise<unknown>) {
  // React's lazy initializer is internal; using it here isolates the production
  // failure without depending on renderer scheduling or development diagnostics.
  const component = lazy(() => importPromise as Promise<{ default: () => null }>);
  const { _init, _payload } = component as unknown as {
    _init: (payload: unknown) => unknown;
    _payload: unknown;
  };
  expect(() => _init(_payload)).toThrow(importPromise);
  return () => _init(_payload);
}

it("reproduces the secondary React error when a preload error is canceled", async () => {
  window.addEventListener("vite:preloadError", (event) => event.preventDefault(), {
    once: true,
  });
  const importPromise = preload(() => Promise.reject(new Error("Chunk failed")));
  const initialize = lazyImport(importPromise);

  await expect(importPromise).resolves.toBeUndefined();
  expect(initialize).toThrow("Cannot read properties of undefined (reading 'default')");
});

it.each(["automatic reload", "already reloaded", "storage unavailable", "reload blocked"])(
  "preserves the original import error with %s",
  async (recovery) => {
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    if (recovery === "already reloaded") handlePreloadError();
    if (recovery === "storage unavailable") {
      vi.spyOn(sessionStorage, "getItem").mockImplementation(() => {
        throw new DOMException("Storage unavailable");
      });
    }
    if (recovery === "reload blocked") {
      reload.mockImplementation(() => {
        throw new DOMException("Navigation blocked");
      });
    }
    window.addEventListener("vite:preloadError", handlePreloadError);
    const error = new TypeError("Failed to fetch dynamically imported module");
    const importPromise = preload(() => Promise.reject(error));
    const initialize = lazyImport(importPromise);

    await expect(importPromise).rejects.toBe(error);
    expect(initialize).toThrow(error);
    expect(document.querySelector("dialog[open] button")?.textContent).toBe("Reload the page");
  },
);
