'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

export default function HomePage() {
  const { current, playing, toggle, playSignedUrl } = useApp();

  const [items, setItems] = useState<MediaItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [library, setLibrary] = useState<LibraryState>({
    favorites: [],
    playlists: [],
  });
  const [libraryReady, setLibraryReady] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingPlaylistName, setEditingPlaylistName] = useState('');
  const [pickerTrackId, setPickerTrackId] = useState<string | null>(null);
  const [inlinePlaylistName, setInlinePlaylistName] = useState('');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);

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

  function createPlaylistRecord(name: string, initialTrackId?: string) {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const nextPlaylist = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `pl_${Date.now()}`,
      name: trimmed,
      trackIds: initialTrackId ? [initialTrackId] : [],
    };
    setLibrary((prev) => ({
      ...prev,
      playlists: [nextPlaylist, ...prev.playlists],
    }));
    return nextPlaylist;
  }

  function handleCreatePlaylist(e: React.FormEvent) {
    e.preventDefault();
    const created = createPlaylistRecord(newPlaylistName);
    if (!created) return;
    setActivePlaylistId(created.id);
    setNewPlaylistName('');
  }

  function handleCreateInlinePlaylist(trackId: string) {
    const created = createPlaylistRecord(inlinePlaylistName, trackId);
    if (!created) return;
    setInlinePlaylistName('');
  }

  function startRenamePlaylist(playlistId: string, currentName: string) {
    setEditingPlaylistId(playlistId);
    setEditingPlaylistName(currentName);
  }

  function commitRenamePlaylist(playlistId: string) {
    const trimmed = editingPlaylistName.trim();
    if (trimmed) {
      setLibrary((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, name: trimmed } : pl
        ),
      }));
    }
    setEditingPlaylistId(null);
    setEditingPlaylistName('');
  }

  function handleDeletePlaylist(playlistId: string) {
    setLibrary((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((pl) => pl.id !== playlistId),
    }));
    setActivePlaylistId((prev) => (prev === playlistId ? null : prev));
    if (editingPlaylistId === playlistId) {
      setEditingPlaylistId(null);
      setEditingPlaylistName('');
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

  function removeTrackFromPlaylist(playlistId: string, trackId: string) {
    setLibrary((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) =>
        pl.id === playlistId
          ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
          : pl
      ),
    }));
  }

  async function loadFeed() {
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const res = await fetch('/api/media', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setFeedError(data.error || 'Failed to load media feed');
      } else {
        setItems(data.items ?? []);
      }
    } catch {
      setFeedError('Network error while loading media feed');
    } finally {
      setLoadingFeed(false);
    }
  }

  useEffect(() => {
    loadFeed();
  }, []);

  const categories = useMemo(() => {
    const found = Array.from(
      new Set(
        items
          .map((item) => item.category?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );
    return ['All', 'Favorites', ...found];
  }, [items]);

  const activePlaylist = useMemo(
    () => library.playlists.find((pl) => pl.id === activePlaylistId) ?? null,
    [library.playlists, activePlaylistId]
  );

  const visibleItems = useMemo(() => {
    if (activePlaylist) {
      const idSet = new Set(activePlaylist.trackIds);
      return items.filter((item) => idSet.has(item.id));
    }
    if (selectedCategory === 'All') return items;
    if (selectedCategory === 'Favorites') {
      return items.filter((item) => library.favorites.includes(item.id));
    }
    return items.filter(
      (item) => (item.category?.trim() ?? '') === selectedCategory
    );
  }, [items, selectedCategory, library.favorites, activePlaylist]);

  async function playItem(item: MediaItem) {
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

      if (!res.ok || !data.url) {
        setAudioError(data.error || 'Failed to get signed URL');
      } else {
        setExpiresIn(data.expiresIn ?? 60);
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
          Media Feed
        </h1>
        <p style={{ margin: 0, fontSize: '0.92rem', color: '#8fb3d4' }}>
          Streaming straight from your private Supabase bucket via 60s signed URLs.
        </p>
      </header>

      {!loadingFeed && !feedError && items.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '22px',
          }}
        >
          {categories.map((cat) => {
            const active = !activePlaylist && selectedCategory === cat;
            const label =
              cat === 'Favorites'
                ? `Favorites (${library.favorites.length})`
                : formatGenreLabel(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActivePlaylistId(null);
                  setSelectedCategory(cat);
                }}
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
                  transition: 'all 140ms ease',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {activePlaylist && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'rgba(56, 232, 255, 0.1)',
            border: '1px solid rgba(56, 232, 255, 0.4)',
            marginBottom: '18px',
          }}
        >
          <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#38e8ff' }}>
            Viewing playlist: {activePlaylist.name} ({activePlaylist.trackIds.length})
          </span>
          <button
            type="button"
            onClick={() => setActivePlaylistId(null)}
            style={{
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 700,
              color: '#090b16',
              background: '#f09bc0',
              border: 'none',
              borderRadius: '8px',
              padding: '5px 10px',
            }}
          >
            Show All
          </button>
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
          Loading published items...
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
        <p style={{ color: '#8fb3d4' }}>
          {activePlaylist
            ? 'This playlist has no songs yet. Tap + Playlist on any card.'
            : selectedCategory === 'Favorites'
              ? 'No favorites yet. Tap Favorite on any song.'
              : 'No published items in this category yet.'}
        </p>
      )}

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        {visibleItems.map((item, idx) => {
          const isCurrent = current?.id === item.id;
          const isPlayingThis = isCurrent && playing;
          const isFav = library.favorites.includes(item.id);
          const isPickerOpen = pickerTrackId === item.id;
          return (
            <div
              key={`${item.id}-${idx}`}
              role="button"
              tabIndex={0}
              onClick={() => playItem(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  playItem(item);
                }
              }}
              style={{
                textAlign: 'left',
                padding: '20px',
                borderRadius: '14px',
                cursor: 'pointer',
                background: isCurrent ? '#171633' : '#11152b',
                border: isCurrent
                  ? '1px solid rgba(56, 232, 255, 0.7)'
                  : '1px solid rgba(232, 121, 168, 0.2)',
                boxShadow: isCurrent
                  ? '0 0 20px rgba(56, 232, 255, 0.18)'
                  : '0 6px 18px rgba(0, 0, 0, 0.25)',
                transition: 'all 150ms ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    padding: '3px 10px',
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
                      fontSize: '0.98rem',
                      fontWeight: 800,
                      letterSpacing: '0.03em',
                      color: '#38e8ff',
                    }}
                  >
                    {formatGenreLabel(item.category)}
                  </span>
                )}
              </div>

              <h2
                style={{
                  margin: '0 0 6px',
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: '#eef7ff',
                }}
              >
                {item.title}
              </h2>
              <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: '#8fb3d4' }}>
                {loadingAudio && activeItem?.id === item.id
                  ? 'Requesting signed link...'
                  : isPlayingThis
                    ? 'Playing in shared bar'
                    : isCurrent
                      ? 'Paused in shared bar'
                      : 'Click to play (signed link)'}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(item.id);
                  }}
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
                  onClick={(e) => {
                    e.stopPropagation();
                    setPickerTrackId((prev) =>
                      prev === item.id ? null : item.id
                    );
                  }}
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

                {activePlaylist && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTrackFromPlaylist(activePlaylist.id, item.id);
                    }}
                    style={{
                      cursor: 'pointer',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      padding: '5px 10px',
                      borderRadius: '999px',
                      color: '#ffc2cc',
                      background: 'rgba(255, 80, 100, 0.18)',
                      border: '1px solid rgba(255, 80, 100, 0.5)',
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>

              {isPickerOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    marginTop: '10px',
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

      <section
        aria-label="Playlists"
        style={{
          padding: '18px',
          borderRadius: '14px',
          background: '#11152b',
          border: '1px solid rgba(232, 121, 168, 0.25)',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#f09bc0' }}>
            Playlists ({library.playlists.length})
          </h2>

          <form
            onSubmit={handleCreatePlaylist}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
          >
            <input
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="New playlist name..."
              aria-label="New playlist name"
              style={{
                padding: '7px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(232, 121, 168, 0.35)',
                background: '#090b16',
                color: '#eef7ff',
                fontSize: '0.86rem',
                minWidth: '180px',
              }}
            />
            <button
              type="submit"
              style={{
                cursor: 'pointer',
                padding: '7px 14px',
                borderRadius: '10px',
                border: '1px solid #38e8ff',
                background: '#38e8ff',
                color: '#090b16',
                fontSize: '0.84rem',
                fontWeight: 800,
              }}
            >
              Create
            </button>
          </form>
        </div>

        {library.playlists.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#8fb3d4' }}>
            No playlists yet. Type a name and click Create.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {library.playlists.map((pl) => {
              const selected = activePlaylistId === pl.id;
              const isEditing = editingPlaylistId === pl.id;

              if (isEditing) {
                return (
                  <div
                    key={pl.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 8px',
                      borderRadius: '999px',
                      background: '#090b16',
                      border: '1px solid #38e8ff',
                    }}
                  >
                    <input
                      value={editingPlaylistName}
                      onChange={(e) => setEditingPlaylistName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitRenamePlaylist(pl.id);
                        } else if (e.key === 'Escape') {
                          setEditingPlaylistId(null);
                          setEditingPlaylistName('');
                        }
                      }}
                      aria-label={`Rename ${pl.name}`}
                      autoFocus
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#eef7ff',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        width: '130px',
                        outline: 'none',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => commitRenamePlaylist(pl.id)}
                      style={{
                        cursor: 'pointer',
                        border: 'none',
                        borderRadius: '999px',
                        padding: '2px 8px',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        color: '#090b16',
                        background: '#38e8ff',
                      }}
                    >
                      Save
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={pl.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 8px 4px 12px',
                    borderRadius: '999px',
                    background: selected
                      ? '#38e8ff'
                      : 'rgba(232, 121, 168, 0.14)',
                    border: '1px solid rgba(232, 121, 168, 0.35)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setActivePlaylistId((prev) => (prev === pl.id ? null : pl.id))
                    }
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: selected ? '#090b16' : '#f4b8d1',
                    }}
                  >
                    {pl.name} ({pl.trackIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => startRenamePlaylist(pl.id, pl.name)}
                    aria-label={`Rename ${pl.name}`}
                    title={`Rename ${pl.name}`}
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      borderRadius: '999px',
                      padding: '2px 7px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: '#eef7ff',
                      background: 'rgba(17, 21, 43, 0.85)',
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlaylist(pl.id)}
                    aria-label={`Delete ${pl.name}`}
                    title={`Delete ${pl.name}`}
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      borderRadius: '999px',
                      padding: '2px 6px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: '#ffc2cc',
                      background: 'rgba(90, 16, 32, 0.75)',
                    }}
                  >
                    {'\u2715'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}