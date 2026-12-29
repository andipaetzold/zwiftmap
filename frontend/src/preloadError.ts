const reloadKey = "zwiftmap:preload-error-reloaded";

function claimReload() {
  try {
    if (window.sessionStorage.getItem(reloadKey) !== null) return false;
    window.sessionStorage.setItem(reloadKey, "1");
    return window.sessionStorage.getItem(reloadKey) === "1";
  } catch {
    return false;
  }
}

export function handlePreloadError() {
  // Do not cancel the event: Vite would resolve the failed import with undefined,
  // causing React.lazy to throw a secondary error instead of the original failure.
  if (claimReload()) {
    try {
      window.location.reload();
    } catch {
      // Keep the manual fallback available if navigation is blocked.
    }
  }

  // Reloading may be delayed or unsuccessful, so offer a fallback immediately.
  // Some lazy imports are outside the sidebar's error boundary.
  if (document.getElementById("preload-error")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "preload-error";
  dialog.setAttribute("aria-label", "Part of ZwiftMap could not load");
  dialog.textContent = "Part of ZwiftMap could not load. ";
  const button = document.createElement("button");
  button.textContent = "Reload the page";
  button.onclick = () => window.location.reload();
  dialog.append(button);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}
