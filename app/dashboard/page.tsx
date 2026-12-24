"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/app-provider";
import { createClient } from "@/lib/supabase/client";

type MediaItemRow = {
  duration_sec?: number | null;
  id: string;
  creator_id: string;
  type: string;
  title: string;
  category: string;
  genre: string | null;
  summary: string | null;
  storage_path: string | null;
  media_path: string | null;
  created_at: string;
};

const cardStyle: React.CSSProperties = {
  padding: "16px",
  borderRadius: "14px",
  background: "#11152b",
  border: "1px solid rgba(232, 121, 168, 0.24)",
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
};

export default function DashboardPage() {
  const appCtx = (useApp() ?? {}) as Record<string, any>;
  const queue = Array.isArray(appCtx.queue) ? appCtx.queue : [];
  const favorites = Array.isArray(appCtx.favorites) ? appCtx.favorites : [];
  const playlists = Array.isArray(appCtx.playlists) ? appCtx.playlists : [];
  const drafts = Array.isArray(appCtx.drafts) ? appCtx.drafts : [];
  const tracks = Array.isArray(appCtx.tracks) ? appCtx.tracks : [];
  const currentTrackId = appCtx.currentTrackId ?? null;
  const playTrack = typeof appCtx.playTrack === "function" ? appCtx.playTrack : () => {};
  const playSignedUrl = typeof appCtx.playSignedUrl === "function" ? appCtx.playSignedUrl : null;
  const toggle = typeof appCtx.toggle === "function" ? appCtx.toggle : () => {};
  const globalPlaying = Boolean(appCtx.playing ?? appCtx.isPlaying ?? false);
  const playFavorites = typeof appCtx.playFavorites === "function" ? appCtx.playFavorites : () => {};

  const [mediaItems, setMediaItems] = useState<MediaItemRow[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !activeMediaId || !signedUrl) return;
    el.pause();
    if (el.src !== signedUrl) { el.src = signedUrl; }
    el.load();
    const p = el.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }, [activeMediaId, signedUrl]);

  const loadUploadedMedia = useCallback(async () => {
    setLoadingMedia(true);
    setMediaError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setMediaItems([]);
        setMediaError("Sign in to view and stream your uploaded tracks.");
        setLoadingMedia(false);
        return;
      }

      const { data, error } = await supabase
        .from("media_items")
        .select(
          "id, creator_id, type, title, category, genre, summary, storage_path, media_path, duration_sec, created_at"
        )
        .eq("creator_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        setMediaError(error.message);
        setMediaItems([]);
      } else {
        setMediaItems(data ?? []);
      }
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMedia(false);
    }
  }, []);

  useEffect(() => {
    loadUploadedMedia();
  }, [loadUploadedMedia]);

  async function handlePlayUploaded(item: MediaItemRow) {
    setPlayerError(null);
    const objectPath = item.storage_path || item.media_path;

    if (!objectPath) {
      setPlayerError(`No storage path found for "${item.title}".`);
      return;
    }

    setSigningId(item.id);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.storage
        .from("media-private")
        .createSignedUrl(objectPath, 60 * 10);

      if (error || !data?.signedUrl) {
        setPlayerError(error?.message || "Could not create signed playback URL.");
        return;
      }

      setActiveMediaId(item.id);
      if (playSignedUrl) {
        const itemDur = typeof item.duration_sec === "number" && Number.isFinite(item.duration_sec) ? item.duration_sec : 0; const queueTracks = mediaItems.map((m) => ({ id: m.id, title: m.title, artist: "Entity", genre: m.genre || m.category || "Electronic", durationSec: typeof m.duration_sec === "number" && Number.isFinite(m.duration_sec) ? m.duration_sec : 0, audioUrl: m.id === item.id ? data.signedUrl : "" }));
        playSignedUrl({ id: item.id, title: item.title, artist: "Entity", genre: item.genre || item.category || "Electronic", durationSec: itemDur, audioUrl: data.signedUrl }, data.signedUrl, queueTracks);
      }
      setSignedUrl(data.signedUrl);

    } catch (err) {
      setPlayerError(err instanceof Error ? err.message : String(err));
    } finally {
      setSigningId(null);
    }
  }

  const activeItem = mediaItems.find((m) => m.id === activeMediaId) ?? null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
      }}
    >
      <section style={cardStyle}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#eef7ff" }}>
              Studio Dashboard
            </h1>
            <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: "#8fb3d4" }}>
              Uploaded: {mediaItems.length} · Queue: {queue.length} · Favorites:{" "}
              {favorites.length} · Playlists: {playlists.length} · Drafts: {drafts.length}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              onClick={playFavorites}
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                border: "1px solid #38e8ff",
                background: "#38e8ff",
                color: "#090b16",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Play Favorites
            </button>
            <Link
              href="/create"
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                border: "1px solid #f09bc0",
                background: "#f09bc0",
                color: "#090b16",
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              Upload / Create
            </Link>
          </div>
        </div>
      </section>

      <section style={cardStyle} aria-labelledby="uploaded-tracks-heading">
        <div
          style={{
            display: "flex",
            alignItems: "center",
justifyContent: "space-between",
            gap: "10px",
            marginBottom: "10px",
          }}
        >
          <h2
            id="uploaded-tracks-heading"
            style={{ margin: 0, fontSize: "1.08rem", color: "#38e8ff" }}
          >
            Uploaded Tracks ({mediaItems.length})
          </h2>
          <button
            type="button"
            onClick={loadUploadedMedia}
            disabled={loadingMedia}
            style={{
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(56, 232, 255, 0.45)",
              background: "transparent",
              color: "#38e8ff",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: loadingMedia ? "not-allowed" : "pointer",
            }}
          >
            {loadingMedia ? "Refreshing..." : "Refresh"}
          </button>

            
        </div>
        {playerError ? (
          <p
            role="alert"
            style={{
              margin: "0 0 10px",
              padding: "8px 12px",
              borderRadius: "8px",
              background: "rgba(240, 155, 192, 0.14)",
              border: "1px solid rgba(240, 155, 192, 0.45)",
              color: "#ffd6e7",
              fontSize: "0.82rem",
            }}
          >
            {playerError}
          </p>
        ) : null}

        {loadingMedia ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "#8fb3d4" }}>
            Loading uploaded tracks...
          </p>
        ) : mediaError ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "#f4b8d1" }}>{mediaError}</p>
        ) : mediaItems.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "#8fb3d4" }}>
            No uploaded tracks yet. Head to Upload / Create to add your first audio file.
          </p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {mediaItems.map((item) => {
              const isPlaying = activeMediaId === item.id;
              const isSigning = signingId === item.id;
              const hasFile = Boolean(item.storage_path || item.media_path);

              return (
                <li
                  key={item.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "10px",
                    background: "#090b16",
                    border: isPlaying
                      ? "1px solid #38e8ff"
                      : "1px solid rgba(232, 121, 168, 0.22)",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                    <div
                      style={{
                        fontWeight: 700,
                        color: "#eef7ff",
                        fontSize: "0.95rem",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {item.title}
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "#8fb3d4" }}>
                      {item.genre || item.category} · {item.type}
                    </div>
                    {item.summary ? (
                      <div
                        style={{
                          fontSize: "0.78rem",
                          color: "#9db6cf",
                          marginTop: "4px",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {item.summary}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={!hasFile || isSigning}
                    onClick={() => (isPlaying ? toggle() : handlePlayUploaded(item))}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #38e8ff",
                      background: isPlaying ? "#38e8ff" : "transparent",
                      color: isPlaying ? "#090b16" : "#38e8ff",
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      cursor: !hasFile || isSigning ? "not-allowed" : "pointer",
                    }}
                  >
                    {isSigning
                      ? "Signing..."
                      : !hasFile
                        ? "No File"
                        : isPlaying ? (globalPlaying ? "Pause" : "Resume") : "Play"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section style={cardStyle}>
        <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem", color: "#f09bc0" }}>
          Active Queue ({queue.length})
        </h2>
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          {queue.map((trackId, index) => {
            const track = tracks.find((t: any) => t.id === trackId);
            if (!track) return null;
            const isCurrent = currentTrackId === track.id;

            return (
              <li
                key={`${track.id}-${index}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#090b16",
                  border: "1px solid rgba(232, 121, 168, 0.18)",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: "#eef7ff", fontSize: "0.9rem" }}>
                    {index + 1}. {track.title}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#8fb3d4" }}>
                    {track.artist} · {track.genre}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playTrack(track.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid #38e8ff",
                    background: isCurrent ? "#38e8ff" : "transparent",
                    color: isCurrent ? "#090b16" : "#38e8ff",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    cursor: "pointer",
                  }}
                >
                  {isCurrent ? "Playing" : "Play"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
          width: "100%",
        }}
      >
        <section style={cardStyle}>
          <h2 style={{ margin: "0 0 8px", fontSize: "1rem", color: "#f09bc0" }}>
            Playlists ({playlists.length})
          </h2>
          {playlists.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#8fb3d4" }}>
              No saved playlists yet. Create one from Discover.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", color: "#eef7ff", fontSize: "0.86rem" }}>
              {playlists.map((pl: any) => (
                <li key={pl.id}>{pl.name}</li>
              ))}
            </ul>
          )}
        </section>

        <section style={cardStyle}>
          <h2 style={{ margin: "0 0 8px", fontSize: "1rem", color: "#f09bc0" }}>
            Favorites ({favorites.length})
          </h2>
          {favorites.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#8fb3d4" }}>
              No favorites saved yet.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", color: "#eef7ff", fontSize: "0.86rem" }}>
              {favorites.map((favId: any) => {
                const track = tracks.find((t: any) => t.id === favId);
                return <li key={favId}>{track ? track.title : favId}</li>;
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}