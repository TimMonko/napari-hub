// "/" puts the cursor in a search box (as on GitHub and napari.org's docs),
// unless someone is typing somewhere else or holds a modifier key. The box's
// text is selected, so typing replaces it.
export function focusOnSlash(input: HTMLInputElement) {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as Element).closest?.("input, select, textarea, [contenteditable]")) return;
    event.preventDefault();
    input.focus();
    input.select();
  });
}
