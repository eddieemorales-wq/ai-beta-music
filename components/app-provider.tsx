"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { tracks, type Track } from "@/lib/tracks";

export type Draft = {
  id: string;
  title: string;
  prompt: string;
  genre: string;
  fileName: string | null;
};

export type RepeatMode = "off" | "all" | "one";

const PLAYER_STORAGE_KEY = "ai_beta_music_player_v1";
const REFRESH_LEAD_MS = 12_000;
const REFRESH_COOLDOWN_MS = 15_000;

type PersistedPlayerState = {
  shuffle: boolean;
  repeat: RepeatMode;
  position: number;
  current: Track | null;
  queue: Track[];
};

function sanitizeTrackForStorage(track: Track): Track {
  return { ...track, audioUrl: "" };
}

function loadPersistedPlayer(): PersistedPlayerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPlayerState>;
    const repeat: RepeatMode =
      parsed.repeat === "all" || parsed.repeat === "one" ? parsed.repeat : "off";
    const queue = Array.isArray(parsed.queue)
      ? parsed.queue
          .filter((t): t is Track => Boolean(t && typeof t.id === "string" && typeof t.title === "string"))
          .map(sanitizeTrackForStorage)
      : [];
    const current =
      parsed.current &&
      typeof parsed.current.id === "string" &&
      typeof parsed.current.title === "string"
        ? sanitizeTrackForStorage(parsed.current)
        : null;
    const position =
      typeof parsed.position === "number" && Number.isFinite(parsed.position) && parsed.position > 0
        ? parsed.position
        : 0;
    return {
      shuffle: Boolean(parsed.shuffle),
      repeat,
      position,
      current,
      queue,
    };
  } catch {
    return null;
  }
}

type PlaySignedOptions = {
  expiresInSec?: number;
  resumeAtSec?: number;
  autoPlay?: boolean;
};

type AppContextValue = {
  query: string;
  setQuery: (value: string) => void;
  current: Track | null;
  playing: boolean;
  position: number;
  queue: Track[];
  shuffle: boolean;
  repeat: RepeatMode;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggle: () => void;
  playTrack: (track: Track) => void;
  playSignedUrl: (
    track: Track,
    signedUrl: string,
    nextQueue?: Track[],
    options?: PlaySignedOptions,
  ) => void;
  playNext: () => void;
  playPrev: () => void;
  seek: (seconds: number) => void;
  drafts: Draft[];
  saveDraft: (draft: Omit<Draft, "id">) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number>(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [hydrated, setHydrated] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<RepeatMode>("off");
  const playingRef = useRef(false);
  const positionRef = useRef(0);
  const expiresAtRef = useRef<number | null>(null);
  const resumeAtRef = useRef<number | null>(null);
  const refreshingUrlRef = useRef(false);
  const lastRefreshAtRef = useRef(0);
  const requestSeqRef = useRef(0);

  currentRef.current = current;
  queueRef.current = queue;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  playingRef.current = playing;
  positionRef.current = position;

  useEffect(() => {
    const saved = loadPersistedPlayer();
    if (saved) {
      setShuffle(saved.shuffle);
      setRepeat(saved.repeat);
      setQueue(saved.queue);
      queueRef.current = saved.queue;
      if (saved.current) {
        setCurrent(saved.current);
        currentRef.current = saved.current;
        const limit = saved.current.durationSec > 0 ? saved.current.durationSec : saved.position;
        const clamped = Math.min(saved.position, limit);
        setPosition(clamped);
        positionRef.current = clamped;
        resumeAtRef.current = clamped > 0 ? clamped : null;
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      const payload: PersistedPlayerState = {
        shuffle,
        repeat,
        position: Number.isFinite(position) ? Math.max(0, position) : 0,
        current: current ? sanitizeTrackForStorage(current) : null,
        queue: queue.map(sanitizeTrackForStorage),
      };
      window.localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [hydrated, shuffle, repeat, position, current, queue]);

  const applySignedUrl = useCallback(
    (
      track: Track,
      signedUrl: string,
      nextQueue?: Track[],
      options?: PlaySignedOptions,
    ) => {
      if (nextQueue && nextQueue.length > 0) {
        setQueue(nextQueue);
        queueRef.current = nextQueue;
      }

      const expiresInSec =
        typeof options?.expiresInSec === "number" && options.expiresInSec > 0
          ? options.expiresInSec
          : 60;
      expiresAtRef.current = Date.now() + expiresInSec * 1000;

      const resumeAt =
        typeof options?.resumeAtSec === "number" && options.resumeAtSec > 0
          ? options.resumeAtSec
          : 0;
      resumeAtRef.current = resumeAt > 0 ? resumeAt : null;

      const shouldPlay = options?.autoPlay ?? true;
      const audio = audioRef.current;
      const merged: Track = { ...track, audioUrl: signedUrl };
      setCurrent(merged);
      currentRef.current = merged;
      setPosition(resumeAt);
      positionRef.current = resumeAt;

      if (!audio) {
        setPlaying(shouldPlay);
        return;
      }

      audio.pause();
      audio.src = signedUrl;
      setDuration(0);
      if (resumeAt > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.min(resumeAt, audio.duration);
        resumeAtRef.current = null;
      } else {
        audio.currentTime = 0;
      }
      setPlaying(shouldPlay);
      playingRef.current = shouldPlay;
      if (shouldPlay) {
        audio.play().catch((err) => {
          if (err?.name === "AbortError") return;
          console.warn("Signed audio play failed:", err?.name, err?.message);
          setPlaying(false);
        });
      }
    },
    [],
  );

  const playSignedUrl = useCallback(
    (track: Track, signedUrl: string, nextQueue?: Track[]) => {
      applySignedUrl(track, signedUrl, nextQueue, {
        expiresInSec: 60,
        resumeAtSec: 0,
        autoPlay: true,
      });
    },
    [applySignedUrl],
  );

  const loadAndPlayQueueTrack = useCallback(
    async (target: Track, options?: { resumeAtSec?: number; autoPlay?: boolean }) => {
      const seq = ++requestSeqRef.current;
      try {
        const res = await fetch(`/api/media/${target.id}/signed-url`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (seq !== requestSeqRef.current) return;
        if (!res.ok || !data.url) {
          console.warn("Queue signed-url failed:", data?.error || res.status);
          return;
        }
        applySignedUrl(target, data.url, undefined, {
          expiresInSec: data.expiresIn ?? 60,
          resumeAtSec: options?.resumeAtSec ?? 0,
          autoPlay: options?.autoPlay ?? true,
        });
      } catch (err) {
        console.warn("Queue network error:", err);
      }
    },
    [applySignedUrl],
  );

  const refreshActiveSignedUrl = useCallback(async () => {
    if (refreshingUrlRef.current) return;
    const now = Date.now();
    if (now - lastRefreshAtRef.current < REFRESH_COOLDOWN_MS) return;

    const active = currentRef.current;
    const audio = audioRef.current;
    if (!active || !audio) return;

    refreshingUrlRef.current = true;
    lastRefreshAtRef.current = now;
    const seq = ++requestSeqRef.current;
    const keepTime =
      Number.isFinite(audio.currentTime) && audio.currentTime > 0
        ? audio.currentTime
        : positionRef.current;
    const wasPlaying = playingRef.current;

    try {
      const res = await fetch(`/api/media/${active.id}/signed-url`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (!res.ok || !data.url) return;

      expiresAtRef.current = Date.now() + (data.expiresIn ?? 60) * 1000;
      resumeAtRef.current = keepTime > 0 ? keepTime : null;

      const updated: Track = { ...active, audioUrl: data.url };
      setCurrent(updated);
      currentRef.current = updated;

      audio.src = data.url;
      setDuration(0);
      if (Number.isFinite(audio.duration) && audio.duration > 0 && keepTime > 0) {
        audio.currentTime = Math.min(keepTime, audio.duration);
        resumeAtRef.current = null;
      }
      if (wasPlaying) {
        await audio.play().catch((err) => {
          if (err?.name === "AbortError") return;
          setPlaying(false);
        });
      }
    } catch {
      // Ignore transient refresh failure
    } finally {
      refreshingUrlRef.current = false;
    }
  }, []);

  const playNext = useCallback(() => {
    const list = queueRef.current;
    const active = currentRef.current;
    if (!list.length) return;

    if (shuffleRef.current && list.length > 1) {
      const candidates = list.filter((t) => t.id !== active?.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void loadAndPlayQueueTrack(next);
      return;
    }

    const idx = list.findIndex((t) => t.id === active?.id);
    if (idx === -1) {
      void loadAndPlayQueueTrack(list[0]);
      return;
    }
    if (idx + 1 >= list.length && repeatRef.current === "off") {
      setPlaying(false);
      return;
    }
    const next = list[(idx + 1) % list.length];
    if (next) void loadAndPlayQueueTrack(next);
  }, [loadAndPlayQueueTrack]);

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setPosition(0);
      return;
    }

    const list = queueRef.current;
    const active = currentRef.current;
    if (!list.length) return;

    const idx = list.findIndex((t) => t.id === active?.id);
    const prevIdx = idx <= 0 ? list.length - 1 : idx - 1;
    const prev = list[prevIdx];
    if (prev) void loadAndPlayQueueTrack(prev);
  }, [loadAndPlayQueueTrack]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) =>
      prev === "off" ? "all" : prev === "all" ? "one" : "off",
    );
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.volume = 0.8;
    audioRef.current = audio;

    const syncDuration = () => {
      const realDuration = audio.duration;
      if (!Number.isFinite(realDuration) || realDuration <= 0) return;
      const rounded = Math.round(realDuration);
      setDuration(rounded);
      setCurrent((prev) =>
        prev && Math.abs(prev.durationSec - rounded) >= 1
          ? { ...prev, durationSec: rounded }
          : prev,
      );

      if (resumeAtRef.current !== null && resumeAtRef.current > 0) {
        const target = Math.min(resumeAtRef.current, realDuration);
        resumeAtRef.current = null;
        audio.currentTime = target;
        setPosition(target);
      }
    };

    const onTimeUpdate = () => {
      if (!currentRef.current?.audioUrl) return;
      const realDuration = audio.duration;
      const nextPos = audio.currentTime || 0;
      if (Number.isFinite(realDuration) && realDuration > 0) {
        setPosition(Math.min(nextPos, realDuration));
      } else {
        setPosition(nextPos);
      }

      const expiresAt = expiresAtRef.current;
      if (
        playingRef.current &&
        expiresAt !== null &&
        expiresAt - Date.now() <= REFRESH_LEAD_MS
      ) {
        void refreshActiveSignedUrl();
      }
    };

    const onEnded = () => {
      const active = currentRef.current;
      if (repeatRef.current === "one" && active) {
        if (active.audioUrl) {
          audio.currentTime = 0;
          setPosition(0);
          setPlaying(true);
          audio.play().catch((err) => {
            if (err?.name === "AbortError") return;
            setPlaying(false);
          });
        } else {
          void loadAndPlayQueueTrack(active);
        }
        return;
      }

      const list = queueRef.current;
      if (list.length > 0) {
        const idx = list.findIndex((t) => t.id === active?.id);
        if (
          !shuffleRef.current &&
          repeatRef.current === "off" &&
          idx !== -1 &&
          idx + 1 >= list.length
        ) {
          const limit =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : active?.durationSec ?? 0;
          setPosition(limit);
          setPlaying(false);
          return;
        }
        playNext();
        return;
      }

      const limit =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : active?.durationSec ?? 0;
      setPosition(limit);
      setPlaying(false);
    };

    const onError = () => {
      if (!currentRef.current?.audioUrl) return;
      if (audio.error?.code === MediaError.MEDIA_ERR_ABORTED) return;
      console.warn("Audio element error code:", audio.error?.code, audio.src);
      setPlaying(false);
    };

    audio.addEventListener("loadedmetadata", syncDuration);
    audio.addEventListener("durationchange", syncDuration);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", syncDuration);
      audio.removeEventListener("durationchange", syncDuration);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audioRef.current = null;
    };
  }, [loadAndPlayQueueTrack, playNext, refreshActiveSignedUrl]);

  const playTrack = useCallback(
    (track: Track) => {
      if (current?.id === track.id) {
        if (position >= track.durationSec) {
          setPosition(0);
          if (audioRef.current && track.audioUrl) {
            audioRef.current.currentTime = 0;
          }
          setPlaying(true);
          return;
        }
        setPlaying((was) => !was);
        return;
      }
      setCurrent(track);
      setPosition(0);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      setPlaying(true);
    },
    [current, position],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    const active = currentRef.current;

    if (!active) {
      const first = tracks[0];
      if (!first) return;
      setCurrent(first);
      setPosition(0);
      setPlaying(true);
      return;
    }

    if (!active.audioUrl) {
      const resumeAt = positionRef.current > 0 ? positionRef.current : 0;
      void loadAndPlayQueueTrack(active, { resumeAtSec: resumeAt, autoPlay: true });
      return;
    }

    if (playingRef.current) {
      audio?.pause();
      setPlaying(false);
      return;
    }

    const audioDuration = audio?.duration;
    const limit =
      audioDuration && Number.isFinite(audioDuration) && audioDuration > 0
        ? audioDuration
        : active.durationSec;

    if (audio && positionRef.current >= limit) {
      audio.currentTime = 0;
      setPosition(0);
    }

    setPlaying(true);
    audio?.play().catch((err) => {
      if (err?.name === "AbortError") return;
      console.warn("Audio play failed:", err?.name, err?.message);
      setPlaying(false);
    });
  }, [loadAndPlayQueueTrack]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      const audioDuration = audio?.duration;
      const limit =
        audioDuration && Number.isFinite(audioDuration) && audioDuration > 0
          ? audioDuration
          : currentRef.current?.durationSec ?? 0;
      const next = Math.min(Math.max(0, seconds), limit);
      setPosition(next);
      positionRef.current = next;
      if (audio && currentRef.current?.audioUrl) {
        audio.currentTime = next;
      }
      if (limit > 0 && next >= limit) {
        audio?.pause();
        setPlaying(false);
      }
    },
    [],
  );

  const saveDraft = useCallback((draft: Omit<Draft, "id">) => {
    setDrafts((prev) => [{ ...draft, id: crypto.randomUUID() }, ...prev]);
  }, []);

  useEffect(() => {
    if (!playing || !current || current.audioUrl) return;
    const id = window.setInterval(() => {
      setPosition((value) => {
        const next = value + 0.25;
        if (next >= current.durationSec) {
          setPlaying(false);
          return current.durationSec;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [playing, current]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "BUTTON" ||
        tag === "SELECT" ||
        tag === "A" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      toggle();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  const value = useMemo(
    () => ({
      query,
      setQuery,
      current,
      playing,
      position,
      queue,
      duration,
      shuffle,
      repeat,
      toggleShuffle,
      cycleRepeat,
      toggle,
      playTrack,
      playSignedUrl,
      playNext,
      playPrev,
      seek,
      drafts,
      saveDraft,
    }),
    [
      query,
      current,
      playing,
      position,
      queue,
      duration,
      shuffle,
      repeat,
      toggleShuffle,
      cycleRepeat,
      toggle,
      playTrack,
      playSignedUrl,
      playNext,
      playPrev,
      seek,
      drafts,
      saveDraft,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return context;
}