/**
 * Texts and signs must never lie on each other. Runs in the page: collects every visible piece of text and every sign of the
 * interface, cut to what scroll areas really show, and returns the pairs that overlap. Labels in the 3D picture and the texts on
 * both maps move with the aircraft and are left out. `behind`: what an open panel on a phone covers on purpose.
 */
export const overlaps = (page, { area = ".session-main", behind = "" } = {}) => page.evaluate((selector, behind) => {
  const root = document.querySelector(selector); if (!root) return [`${selector} fehlt`];
  const skip = `${behind && `${behind},`}.visually-hidden,.ground-svg,.radar svg,.toast,script,style`, pieces = [];
  const visible = (el) => { for (let at = el; at && at !== document.body; at = at.parentElement) { const style = getComputedStyle(at); if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false; } return true; };
  const cut = (box, el) => { let { left, top, right, bottom } = box; for (let at = el; at && at !== document.documentElement; at = at.parentElement) { const style = getComputedStyle(at); if (style.overflowX !== "visible" || style.overflowY !== "visible") { const frame = at.getBoundingClientRect(); left = Math.max(left, frame.left); top = Math.max(top, frame.top); right = Math.min(right, frame.right); bottom = Math.min(bottom, frame.bottom); } if (style.position === "fixed") break; } return { left, top, right, bottom }; };
  const add = (box, el, name) => { const seen = cut(box, el); if (seen.right - seen.left > 1 && seen.bottom - seen.top > 1) pieces.push({ ...seen, el, name }); };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) { const node = walker.currentNode, el = node.parentElement; if (!node.data.trim() || el.closest(skip) || el.closest("option") || !visible(el)) continue; const range = document.createRange(); range.selectNodeContents(node); const size = parseFloat(getComputedStyle(el).fontSize); for (const box of range.getClientRects()) { const spare = Math.max(0, (box.height - size) / 2); add({ left: box.left + .5, right: box.right - .5, top: box.top + spare, bottom: box.bottom - spare }, el, node.data.trim().slice(0, 40)); } }
  for (const el of root.querySelectorAll(".state-bar,.aircraft-sign,.noise-sign,.wind-rose,textarea")) if (!el.closest(skip) && visible(el)) { const { left, top, right, bottom } = el.getBoundingClientRect(); add({ left: left + 1, top: top + 1, right: right - 1, bottom: bottom - 1 }, el, `[${el.className.baseVal ?? el.className}] ${el.getAttribute("aria-label") ?? ""}`); }
  // Something opaque in front hides what lies below; that counts too, because then a text cannot be read.
  const found = []; for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) { const a = pieces[i], b = pieces[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue; const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left), high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (wide > 1 && high > 1.5) found.push(`„${a.name}“ und „${b.name}“ (${Math.round(wide)}×${Math.round(high)})`); }
  return found.slice(0, 12);
}, area, behind);
