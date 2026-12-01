// Neta build: the browser's own storage. The mini-tool build swaps in the platform storage.
export const store = {
  ready: Promise.resolve(),
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } },
};
