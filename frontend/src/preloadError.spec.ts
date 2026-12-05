import { afterEach, expect, it, vi } from "vitest";
import { handlePreloadError } from "./preloadError";

function preloadError() {
  const event = new Event("vite:preloadError", { cancelable: true });
  handlePreloadError(event);
  return event;
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  document.body.replaceChildren();
});

it("only cancels the first failure and offers a manual reload on recurrence", () => {
  const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {
    expect(sessionStorage.length).toBe(1);
  });

  expect(preloadError().defaultPrevented).toBe(true);
  expect(preloadError().defaultPrevented).toBe(false);
  expect(preloadError().defaultPrevented).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);

  document.querySelector("dialog button")?.dispatchEvent(new Event("click"));
  expect(reload).toHaveBeenCalledTimes(2);
});

it.each(["getItem", "setItem"] as const)(
  "keeps the failure visible when sessionStorage.%s throws",
  (method) => {
    vi.spyOn(sessionStorage, method).mockImplementation(() => {
      throw new DOMException("Storage unavailable");
    });
    const reload = vi.spyOn(window.location, "reload");
    expect(preloadError().defaultPrevented).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(document.querySelector("dialog[open] button")?.textContent).toBe(
      "Reload the page",
    );
  },
);

it("requires the reload guard to be readable after writing it", () => {
  vi.spyOn(sessionStorage, "setItem").mockImplementation(() => {});
  const reload = vi.spyOn(window.location, "reload");
  expect(preloadError().defaultPrevented).toBe(false);
  expect(reload).not.toHaveBeenCalled();
  expect(document.querySelector("dialog[open] button")).not.toBeNull();
});
