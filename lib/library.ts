export type Playlist = {
  id: string;
  name: string;
  trackIds: string[];
};

export type LibraryState = {
  favorites: string[];
  playlists: Playlist[];
};

const KEY = 'ai_beta_music_library_v1';

export function loadLibrary(): LibraryState {
  if (typeof window === 'undefined') return { favorites: [], playlists: [] };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { favorites: [], playlists: [] };
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    };
  } catch {
    return { favorites: [], playlists: [] };
  }
}

export function saveLibrary(state: LibraryState): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify(state));
}