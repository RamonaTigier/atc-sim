const OLD_PREFIX = "kestrel.", PREFIX = "final-vector.";

/** Up to 0.2.1 everything was stored under the old game name. Moves it once; newer entries win. */
export function importOldStorage(storage: Storage): number {
  let moved = 0;
  try {
    const old = Array.from({ length: storage.length }, (_, i) => storage.key(i)!).filter((key) => key.startsWith(OLD_PREFIX));
    for (const key of old) {
      const value = storage.getItem(key)!, next = PREFIX + key.slice(OLD_PREFIX.length);
      // Removed first, so a large saved game does not need twice the space.
      storage.removeItem(key);
      if (storage.getItem(next) === null) { storage.setItem(next, value); moved++; }
    }
  } catch { /* Without storage there is nothing to import. */ }
  return moved;
}
