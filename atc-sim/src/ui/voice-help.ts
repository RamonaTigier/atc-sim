/** Where more voices come from. No browser API here, so it can be tested headless. */
export const SYSTEMS = ["windows", "macos", "linux", "android", "ios"] as const;
export type System = typeof SYSTEMS[number];

/** iPads call themselves Macintosh, but a Mac has no touch screen. */
export function systemOf(agent: string, touchPoints = 0): System {
  if (/android/i.test(agent)) return "android";
  if (/iphone|ipad|ipod/i.test(agent) || /macintosh/i.test(agent) && touchPoints > 1) return "ios";
  if (/mac os|macintosh/i.test(agent)) return "macos";
  return /linux|x11|cros/i.test(agent) ? "linux" : "windows";
}

/** Below this number of voices several crews sound alike. One voice is the player's own. */
export const ENOUGH_VOICES = 4;
export const fewVoices = (count: number) => count < ENOUGH_VOICES;

/** Official help pages, one per system */
export const HELP_PAGES: Record<System, string> = {
  windows: "https://support.microsoft.com/topic/4c83a8d8-7486-42f7-8e46-2b0fdf753130",
  macos: "https://support.apple.com/guide/mac-help/mchlp2290/mac",
  linux: "https://support.mozilla.org/kb/speechd-setup",
  android: "https://support.google.com/accessibility/android/answer/6006983",
  ios: "https://support.apple.com/guide/iphone/iph96b214f0/ios",
};
