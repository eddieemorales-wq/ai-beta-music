"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/app-provider";
import { PauseIcon, PlayIcon } from "@/components/icons";
import { TrackCover } from "@/components/track-cover";
import { formatPlays, formatTime } from "@/lib/format";
import {
  MEDIA_FILTERS,
  sampleMediaExtras,
  tracksToMediaItems,
  type MediaItem,
  type MediaType,
} from "@/lib/media";
import { fetchPublishedMedia, recordPlayEvent } from "@/lib/supabase";
import { tracks, type Track } from "@/lib/tracks";

function formatGenreLabel(label: string) {
  const trimmed = label.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function TrackFeed({ variant }: { variant: "home" | "discover" }) {
  const { query, current, playing, playTrack } = useApp();
  const [activeFilter, setActiveFilter] = useState<"all" | MediaType>("all");
  const [remoteItems, setRemoteItems] = useState<MediaItem[] | null>(null);
  const [playBoosts, setPlayBoosts] = useState<Record<string, number>>({});
  const [isMobile, setIsMobile] = useState(false);
  const recordedPlaysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublishedMedia()
      .then((items) => {
        if (active && items && items.length > 0) {
          setRemoteItems(items);
        }
      })
      .catch(() => {
        // Keep local sample data if Supabase is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const trackById = useMemo(() => {
    return new Map(tracks.map((track) => [track.id, track]));
  }, []);

  const list = useMemo<MediaItem[]>(() => {
    const allItems = remoteItems ?? [...tracksToMediaItems(tracks), ...sampleMediaExtras];
    const withBoosts = allItems.map((item) => ({
      ...item,
      plays: item.plays + (playBoosts[item.id] ?? 0),
    }));
    const filteredByType =
      activeFilter === "all"
        ? withBoosts
        : withBoosts.filter((item) => item.type === activeFilter);
    const sorted =
      variant === "discover"
        ? [...filteredByType].sort((a, b) => b.plays - a.plays)
        : filteredByType;
    const needle = query.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter((item) =>
      [item.title, item.creator, item.category, item.type, item.seriesTitle ?? ""].some((value) =>
        value.toLowerCase().includes(needle)
      )
    );
  }, [activeFilter, playBoosts, query, remoteItems, variant]);

  const heading = query.trim()
    ? `Matches for "${query.trim()}"`
    : variant === "home"
      ? "For you"
      : "Trending";

  function maybeRecordPlay(item: MediaItem, willStartPlaying: boolean) {
    if (!willStartPlaying) return;
    if (recordedPlaysRef.current.has(item.id)) return;
    recordedPlaysRef.current.add(item.id);

    recordPlayEvent(item.id)
      .then((ok) => {
        if (ok) {
          setPlayBoosts((prev) => ({
            ...prev,
            [item.id]: (prev[item.id] ?? 0) + 1,
          }));
        }
      })
      .catch(() => {
        // Ignore network/RLS errors during local beta testing
      });
  }

  function handleActivate(item: MediaItem) {
    const isCurrent = current?.id === item.id;
    const willStartPlaying = !(isCurrent && playing);
    maybeRecordPlay(item, willStartPlaying);

    const existing = trackById.get(item.id);
    if (existing) {
      playTrack(existing);
      return;
    }
    const playable: Track = {
      id: item.id,
      title: item.title,
      artist: item.creator,
      genre: item.category,
      plays: item.plays,
      durationSec: item.durationSec ?? 0,
    };
    playTrack(playable);
  }

  return (
    <section
      className="feed"
      aria-labelledby="feed-heading"
      style={{ width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box" }}
    >
      <div className="feed-head" style={{ marginBottom: "10px" }}>
        <h2 id="feed-heading" style={{ margin: 0, fontSize: "1.1rem", color: "#f09bc0" }}>
          {heading}
        </h2>
      </div>

      <div
        className="media-filters"
        role="tablist"
        aria-label="Media categories"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: isMobile ? "6px" : "8px",
          paddingBottom: "6px",
          marginBottom: "14px",
        }}
      >
        {MEDIA_FILTERS.map((filter) => {
          const isActive = activeFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveFilter(filter.id)}
              style={{
                flex: "0 0 auto",
                cursor: "pointer",
                fontSize: isMobile ? "0.72rem" : "0.78rem",
                fontWeight: isActive ? 800 : 600,
                padding: isMobile ? "5px 10px" : "7px 13px",
                borderRadius: "999px",
                whiteSpace: "nowrap",
                color: isActive ? "#090b16" : "#f4b8d1",
                background: isActive ? "#38e8ff" : "rgba(232, 121, 168, 0.12)",
                border: isActive
                  ? "1px solid #38e8ff"
                  : "1px solid rgba(232, 121, 168, 0.28)",
              }}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {!isMobile && (
        <div
          className="feed-columns"
          aria-hidden="true"
          style={{
            display: "grid",
            gridTemplateColumns: "64px minmax(0, 2fr) minmax(0, 1fr) 110px 96px 110px 72px",
            gap: "12px",
            padding: "8px 14px",
            fontSize: "0.72rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#8fb3d4",
          }}
        >
          <span />
          <span>Title</span>
          <span>Creator</span>
          <span>Category</span>
          <span>License</span>
          <span>Plays Recorded</span>
          <span>Length</span>
        </div>
      )}

      <ol
        className="track-list"
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          width: "100%",
          minWidth: 0,
        }}
      >
        {list.map((item) => {
          const isCurrent = current?.id === item.id;
          const isPlaying = isCurrent && playing;
          const hasEpisode = Boolean(item.seriesTitle && item.episodeNumber);
          const categoryLabel = formatGenreLabel(item.category);

          return (
            <li
              key={item.id}
              style={{
                width: "100%",
                minWidth: 0,
                boxSizing: "border-box",
                borderRadius: "14px",
                padding: isMobile ? "12px" : "12px 14px",
                background: isCurrent ? "#171633" : "#11152b",
                border: isCurrent
                  ? "1px solid rgba(56, 232, 255, 0.7)"
                  : "1px solid rgba(232, 121, 168, 0.22)",
              }}
            >
              {isMobile ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    <div style={{ position: "relative", flex: "0 0 auto" }}>
                      <TrackCover seed={item.id} title={item.title} active={isPlaying} size={44} />
                      <button
                        type="button"
                        onClick={() => handleActivate(item)}
                        aria-label={`${isPlaying ? "Pause" : "Play"} ${item.title}`}
                        aria-pressed={isPlaying}
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: "8px",
                          border: "none",
                          background: "rgba(9, 11, 22, 0.65)",
                          color: "#38e8ff",
                          cursor: "pointer",
                        }}
                      >
                        {isPlaying ? <PauseIcon /> : <PlayIcon />}
                      </button>
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "0.94rem",
                          color: "#eef7ff",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {item.title}
                        {hasEpisode ? ` · Ep ${item.episodeNumber}` : ""}
                      </strong>
                      <span
                        style={{
                          display: "block",
                          fontSize: "0.78rem",
                          color: "#8fb3d4",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {item.creator}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                      fontSize: "0.76rem",
                    }}
                  >
                    <span style={{ fontWeight: 800, color: "#38e8ff" }}>{categoryLabel}</span>
                    <span style={{ color: "#f4b8d1" }}>{item.licenseTier}</span>
                    <span style={{ color: "#8fb3d4" }}>
                      {formatPlays(item.plays)}
                      {item.durationSec ? ` · ${formatTime(item.durationSec)}` : ""}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "64px minmax(0, 2fr) minmax(0, 1fr) 110px 96px 110px 72px",
                    alignItems: "center",
                    gap: "12px",
                    minWidth: 0,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <TrackCover seed={item.id} title={item.title} active={isPlaying} size={36} />
                    <button
                      type="button"
                      onClick={() => handleActivate(item)}
                      aria-label={`${isPlaying ? "Pause" : "Play"} ${item.title}`}
                      aria-pressed={isPlaying}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "28px",
                        height: "28px",
                        borderRadius: "8px",
                        border: "1px solid rgba(56, 232, 255, 0.45)",
                        background: "rgba(56, 232, 255, 0.12)",
                        color: "#38e8ff",
                        cursor: "pointer",
                      }}
                    >
                      {isPlaying ? <PauseIcon /> : <PlayIcon />}
                    </button>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ color: "#eef7ff", overflowWrap: "anywhere" }}>
                      {item.title}
                      {hasEpisode ? ` · Ep ${item.episodeNumber}` : ""}
                    </strong>
                  </div>
                  <span style={{ color: "#8fb3d4", overflowWrap: "anywhere" }}>{item.creator}</span>
                  <span style={{ fontWeight: 800, color: "#38e8ff" }}>{categoryLabel}</span>
                  <span style={{ color: "#f4b8d1" }}>{item.licenseTier}</span>
                  <span style={{ color: "#eef7ff" }}>{formatPlays(item.plays)}</span>
                  <span style={{ color: "#8fb3d4" }}>
                    {item.durationSec ? formatTime(item.durationSec) : "—"}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}