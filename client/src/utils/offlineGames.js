const KEY = 'sox-offline-games';

export function readOfflineGames() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveOfflineGame(game) {
  try {
    const existing = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(existing)) return false;
    localStorage.setItem(KEY, JSON.stringify([game, ...existing].slice(0, 30)));
    return true;
  } catch {
    return false;
  }
}
