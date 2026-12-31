/** Keys that move a page, with their direction */
const KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -1, PageDown: 1, Home: -1, End: 1, Space: 1 };

/** Whether something from here outwards can still be scrolled that way */
function scrollsOn(from: Element | null, direction: number): boolean {
  for (let el = from; el; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (direction < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
  }
  return false;
}

/**
 * On itch.io the game runs in a frame of a longer page. What nothing in the game can scroll would move that page instead,
 * and the game would slide out of sight in the middle of a shift.
 */
export function keepPageStill(): void {
  if (window.parent === window) return;
  window.addEventListener("wheel", (event) => { if (!event.ctrlKey && !scrollsOn(event.target as Element, Math.sign(event.deltaY))) event.preventDefault(); }, { passive: false });
  window.addEventListener("keydown", (event) => {
    const direction = KEYS[event.code], target = event.target as Element; if (!direction || event.ctrlKey || event.altKey || event.metaKey) return;
    if (target.matches("input, textarea, select, button, a, summary, [contenteditable=true]") || scrollsOn(target, direction)) return;
    event.preventDefault();
  });
}
