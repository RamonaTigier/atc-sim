/** Which shifts of an airfield are still on the list. The choice is remembered in the browser. */
export const SHIFT_FILTERS = ["all", "noS", "noA", "noB", "unplayed"] as const;
export type ShiftFilter = typeof SHIFT_FILTERS[number];
const STORE = "final-vector.shift-filter", GRADES = "CBAS";

/** `noA`: everything without an A yet, so shifts with a B, a C, or no result at all. */
export function stillOpen(filter: ShiftFilter, grade: string | undefined): boolean {
  if (filter === "all" || !grade) return true; if (filter === "unplayed") return false;
  return GRADES.indexOf(grade) < GRADES.indexOf(filter.at(-1)!);
}
export function readShiftFilter(): ShiftFilter { try { const saved = localStorage.getItem(STORE) as ShiftFilter; return SHIFT_FILTERS.includes(saved) ? saved : "all"; } catch { return "all"; } }
export function writeShiftFilter(filter: ShiftFilter): void { try { localStorage.setItem(STORE, filter); } catch { /* Applies until the page is closed. */ } }
