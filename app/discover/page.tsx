'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/components/app-provider';
import { loadLibrary, saveLibrary, type LibraryState } from '@/lib/library';
import type { Track } from '@/lib/tracks';

type MediaItem = {
  id: string;
  title: string;
  type: string;
  category: string | null;
  status: string;
  created_at: string;
};

type DiscoverMode = 'all' | 'unheard' | 'newest';

function formatGenreLabel(label: string) {
  const trimmed = label.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function toProviderTrack(item: MediaItem, signedUrl = ''): Track {
  return {
    id: item.id,
    title: item.title,
    artist: 'Entity',
    genre: item.category ? formatGenreLabel(item.category) : 'Electronic',
    durationSec: 180,
    plays: 0,    audioUrl: signedUrl,
  };
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
}

export default function DiscoverPage() {
  const { current, playing, toggle, playSignedUrl } = useApp();

  const [items, setItems] = useState<MediaItem[]>([]);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [discoverMode, setDiscoverMode] = useState<DiscoverMode>('unheard');
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [library, setLibrary] = useState<LibraryState>({
    favorites: [],
    playlists: [],
  });
  const [libraryReady, setLibraryReady] = useState(false);
  const [heardIds, setHeardIds] = useState<string[]>([]);
  const [pickerTrackId, setPickerTrackId] = useState<string | null>(null);
  const [inlinePlaylistName, setInlinePlaylistName] = useState('');

  const [activeItem, setActiveItem] = useState<MediaItem | null>(null);
  const [expiresIn, setExpiresIn] = useState<number | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    setLibrary(loadLibrary());
    setLibraryReady(true);
  }, []);

  useEffect(() => {
    if (libraryReady) {
      saveLibrary(library);
    }
  }, [library, libraryReady]);

  function markHeard(trackId: string) {
    setHeardIds((prev) => (prev.includes(trackId) ? prev : [trackId, ...prev]));
  }

  function toggleFavorite(trackId: string) {
    const wasFav = library.favorites.includes(trackId);
    setLibrary((prev) => ({
      ...prev,
      favorites: wasFav
        ? prev.favorites.filter((id) => id !== trackId)
        : [trackId, ...prev.favorites],
    }));
    if (!wasFav) {
      setPickerTrackId(trackId);
      setInlinePlaylistName('');
    }
  }

  function toggleTrackInPlaylist(playlistId: string, trackId: string) {
    setLibrary((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      }),
    }));
  }

  function handleCreateInlinePlaylist(trackId: string) {
    const trimmed = inlinePlaylistName.trim();
    if (!trimmed) return;
    const nextPlaylist = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `pl_${Date.now()}`,
      name: trimmed,
      trackIds: [trackId],
    };
    setLibrary((prev) => ({
      ...prev,
      playlists: [nextPlaylist, ...prev.playlists],
    }));
    setInlinePlaylistName('');
  }

  async function loadFeed() {
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const res = await fetch('/api/media', { cache: 'no-store' });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        setFeedError(typeof data.error === 'string' ? data.error : 'Failed to load discover feed');
      } else {
        setItems(Array.isArray(data.items) ? data.items : []);
        if (typeof data.authenticated === "boolean") setAuthenticated(data.authenticated);
      }
    } catch {
      setFeedError('Network error while loading discover feed');
    } finally {
      setLoadingFeed(false);
    }
  }

  useEffect(() => {
    loadFeed();
  }, []);

  const playlistTrackSet = useMemo(() => {
    const ids = new Set<string>();
    for (const pl of library.playlists) {
      for (const id of pl.trackIds) ids.add(id);
    }
    return ids;
  }, [library.playlists]);

  const unheardCount = useMemo(
    () =>
      items.filter(
        (item) =>
          !heardIds.includes(item.id) &&
          !library.favorites.includes(item.id) &&
          !playlistTrackSet.has(item.id)
      ).length,
    [items, heardIds, library.favorites, playlistTrackSet]
  );

  const categories = useMemo(() => {
    const found = Array.from(
      new Set(
        items
          .map((item) => item.category?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );
    return ['All', ...found];
  }, [items]);

  const visibleItems = useMemo(() => {
    let list = items;

    if (selectedCategory !== 'All') {
      list = list.filter(
        (item) => (item.category?.trim() ?? '') === selectedCategory
      );
    }

    if (discoverMode === 'unheard') {
      list = list.filter(
        (item) =>
          item.id === current?.id ||
          item.id === activeItem?.id ||
          (!heardIds.includes(item.id) &&
            !library.favorites.includes(item.id) &&
            !playlistTrackSet.has(item.id))
      );
    }

    if (discoverMode === 'newest') {
      list = [...list].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    return list;
  }, [
    items,
    selectedCategory,
    discoverMode,
    current?.id,
    activeItem?.id,
    heardIds,
    library.favorites,
    playlistTrackSet,
  ]);

  async function playItem(item: MediaItem) {
    if (authenticated === false) {
      setActiveItem(item);
      setRequiresSignIn(true);
      setAudioError('Create a free profile or sign in to stream tracks.');
      return;
    }
    if (current?.id === item.id && current.audioUrl) {
      toggle();
      return;
    }

    const seq = ++requestSeqRef.current;
    setActiveItem(item);
    setAudioError(null);
    setLoadingAudio(true);

    try {
      const res = await fetch(`/api/media/${item.id}/signed-url`, {
        cache: 'no-store',
      });
      const data = await res.json();

      if (seq !== requestSeqRef.current) return;

      if (res.status === 401) {
        setAuthenticated(false);
        setRequiresSignIn(true);
        setAudioError('Create a free profile or sign in to stream tracks.');
        return;
      }
      if (!res.ok || !data.url) {
        setAudioError(data.error || `Signed URL failed (${res.status})`);
      } else {
        setExpiresIn(data.expiresIn ?? 60);
        markHeard(item.id);
        const queueTracks = visibleItems.map((entry) =>
          toProviderTrack(entry, entry.id === item.id ? data.url : '')
        );
        playSignedUrl(toProviderTrack(item, data.url), data.url, queueTracks);
      }
    } catch {
      if (seq !== requestSeqRef.current) return;
      setAudioError('Network error while requesting signed URL');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoadingAudio(false);
      }
    }
  }

  return (
    <main style={{ maxWidth: '960px', margin: '0 auto', padding: '12px 0 120px' }}>
      <header
        style={{
          borderBottom: '1px solid rgba(232, 121, 168, 0.22)',
          paddingBottom: '20px',
          marginBottom: '22px',
        }}
      >
        <p
          style={{
            margin: '0 0 6px',
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: '#38e8ff',
          }}
        >
          Miami Vice Sandbox
        </p>
        <h1
          style={{
            margin: '0 0 8px',
            fontSize: '2.2rem',
            fontWeight: 800,
            color: '#f09bc0',
            textShadow: '0 0 12px rgba(232, 121, 168, 0.16)',
          }}
        >
          Discover
        </h1>
        <p style={{ margin: 0, fontSize: '0.92rem', color: '#8fb3d4' }}>
          Surface tracks outside your saved library first, preview drops, and sync with Home.
        </p>
      </header>

      {!loadingFeed && !feedError && items.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '22px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(
              [
                ['unheard', `Unheard (${unheardCount})`],
                ['newest', 'Newest'],
                ['all', 'All Catalog'],
              ] as const
            ).map(([mode, label]) => {
              const active = discoverMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDiscoverMode(mode)}
                  style={{
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '6px 14px',
                    borderRadius: '999px',
                    color: active ? '#090b16' : '#f4b8d1',
                    background: active ? '#f09bc0' : 'rgba(232, 121, 168, 0.12)',
                    border: active
                      ? '1px solid #f09bc0'
                      : '1px solid rgba(232, 121, 168, 0.28)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '6px 14px',
                    borderRadius: '999px',
                    color: active ? '#090b16' : '#f4b8d1',
                    background: active ? '#38e8ff' : 'rgba(232, 121, 168, 0.12)',
                    border: active
                      ? '1px solid #38e8ff'
                      : '1px solid rgba(232, 121, 168, 0.28)',
                  }}
                >
                  {formatGenreLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {audioError && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 80, 100, 0.5)',
            background: 'rgba(90, 16, 32, 0.65)',
            color: '#ffc2cc',
            fontSize: '0.84rem',
            marginBottom: '16px',
          }}
        >
          {audioError}
        </div>
      )}

      {expiresIn !== null && current && (
        <p style={{ margin: '0 0 14px', fontSize: '0.76rem', color: '#28c76f' }}>
          Shared player active for {current.title} (signed link ~{expiresIn}s).
        </p>
      )}

      {loadingFeed && (
        <p style={{ color: '#38e8ff', fontSize: '0.95rem' }}>
          Loading published tracks...
        </p>
      )}

      {feedError && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 80, 100, 0.5)',
            background: 'rgba(90, 16, 32, 0.55)',
            color: '#ffc2cc',
            marginBottom: '20px',
          }}
        >
          {feedError}
        </div>
      )}

      {!loadingFeed && !feedError && visibleItems.length === 0 && (
        <div
          style={{
            padding: '16px 18px',
            borderRadius: '12px',
            background: '#11152b',
            border: '1px solid rgba(56, 232, 255, 0.3)',
            color: '#8fb3d4',
          }}
        >
          {discoverMode === 'unheard'
            ? 'You have heard or saved every track in this filter. Switch to All Catalog to replay.'
            : 'No published tracks in this category yet.'}
        </div>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {visibleItems.map((item, idx) => {
          const isCurrent = current?.id === item.id;
          const isPlayingThis = isCurrent && playing;
          const isFav = library.favorites.includes(item.id);
          const isPickerOpen = pickerTrackId === item.id;

          return (
            <div
              key={`${item.id}-${idx}`}
              style={{
                padding: '16px 18px',
                borderRadius: '14px',
                background: isCurrent ? '#171633' : '#11152b',
                border: isCurrent
                  ? '1px solid rgba(56, 232, 255, 0.7)'
                  : '1px solid rgba(232, 121, 168, 0.2)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => playItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playItem(item);
                    }
                  }}
                  style={{ cursor: 'pointer', minWidth: 0, flex: '1 1 220px' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        color: '#f4b8d1',
                        background: 'rgba(232, 121, 168, 0.14)',
                        border: '1px solid rgba(232, 121, 168, 0.28)',
                      }}
                    >
                      {item.type}
                    </span>
                    {item.category && (
                      <span
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 800,
                          color: '#38e8ff',
                        }}
                      >
                        {formatGenreLabel(item.category)}
                      </span>
                    )}
                  </div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: '1.08rem',
                      fontWeight: 700,
                      color: '#eef7ff',
                    }}
                  >
                    {item.title}
                  </h2>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => playItem(item)}
                    disabled={loadingAudio && activeItem?.id === item.id}
                    style={{
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '5px 12px',
                      borderRadius: '999px',
                      color: '#090b16',
                      background: '#38e8ff',
                      border: '1px solid #38e8ff',
                    }}
                  >
                    {loadingAudio && activeItem?.id === item.id
                      ? 'Loading...'
                      : isPlayingThis
                        ? 'Pause'
                        : 'Play'}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(item.id)}
                    style={{
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '5px 11px',
                      borderRadius: '999px',
                      color: isFav ? '#090b16' : '#f4b8d1',
                      background: isFav ? '#f09bc0' : 'rgba(232, 121, 168, 0.14)',
                      border: '1px solid rgba(232, 121, 168, 0.45)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span
                      style={{
                        color: '#ff2e4c',
                        fontSize: '1.15rem',
                        lineHeight: 1,
                      }}
                    >
                      {isFav ? '\u2665' : '\u2661'}
                    </span>
                    <span>{isFav ? 'Favorited' : 'Favorite'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPickerTrackId((prev) =>
                        prev === item.id ? null : item.id
                      )
                    }
                    style={{
                      cursor: 'pointer',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      padding: '5px 10px',
                      borderRadius: '999px',
                      color: '#38e8ff',
                      background: 'rgba(56, 232, 255, 0.12)',
                      border: '1px solid rgba(56, 232, 255, 0.45)',
                    }}
                  >
                    + Playlist
                  </button>
                </div>
              </div>

              {isPickerOpen && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px',
                    borderRadius: '10px',
                    background: '#090b16',
                    border: '1px solid rgba(56, 232, 255, 0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {library.playlists.map((pl) => {
                    const inPl = pl.trackIds.includes(item.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => toggleTrackInPlaylist(pl.id, item.id)}
                        style={{
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          padding: '6px 9px',
                          borderRadius: '8px',
                          color: inPl ? '#090b16' : '#f4b8d1',
                          background: inPl
                            ? '#38e8ff'
                            : 'rgba(232, 121, 168, 0.12)',
                          border: '1px solid rgba(232, 121, 168, 0.3)',
                        }}
                      >
                        {inPl ? '\u2713 ' : '+ '}
                        {pl.name}
                      </button>
                    );
                  })}

                  <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                    <input
                      value={inlinePlaylistName}
                      onChange={(e) => setInlinePlaylistName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateInlinePlaylist(item.id);
                        }
                      }}
                      placeholder="New playlist..."
                      aria-label="New playlist for this song"
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: '5px 8px',
                        borderRadius: '7px',
                        border: '1px solid rgba(232, 121, 168, 0.35)',
                        background: '#11152b',
                        color: '#eef7ff',
                        fontSize: '0.76rem',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => handleCreateInlinePlaylist(item.id)}
                      style={{
                        cursor: 'pointer',
                        padding: '5px 9px',
                        borderRadius: '7px',
                        border: '1px solid #38e8ff',
                        background: '#38e8ff',
                        color: '#090b16',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      + Create
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}