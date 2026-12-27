const OLD_PREFIX = "kestrel.";

/** Data from before the renaming is no longer supported. Removed, so it does not take up space. */
export function clearOldStorage(storage: Storage): void {
  try {
    for (const key of Array.from({ length: storage.length }, (_, i) => storage.key(i)!)) if (key.startsWith(OLD_PREFIX)) storage.removeItem(key);
  } catch { /* Without storage there is nothing to remove. */ }
}
