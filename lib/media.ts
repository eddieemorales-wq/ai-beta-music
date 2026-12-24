import type { Track } from "@/lib/tracks";

export type MediaType =
  | "music"
  | "video"
  | "art"
  | "literature"
  | "design"
  | "anime"
  | "cartoon";

export type LicenseTier = "personal" | "editorial" | "commercial";

export type MediaItem = {
  id: string;
  type: MediaType;
  title: string;
  creator: string;
  category: string;
  plays: number;
  durationSec?: number;
  licenseTier: LicenseTier;
  seriesTitle?: string;
  episodeNumber?: number;
  summary?: string;
};

export const MEDIA_FILTERS: { id: "all" | MediaType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "music", label: "Music" },
  { id: "anime", label: "Anime" },
  { id: "cartoon", label: "Cartoons" },
  { id: "video", label: "Video" },
  { id: "art", label: "Art" },
  { id: "literature", label: "Literature" },
  { id: "design", label: "Designs" },
];

export function tracksToMediaItems(list: Track[]): MediaItem[] {
  return list.map((track) => ({
    id: track.id,
    type: "music",
    title: track.title,
    creator: track.artist,
    category: track.genre,
    plays: track.plays,
    durationSec: track.durationSec,
    licenseTier: "personal",
  }));
}

export const sampleMediaExtras: MediaItem[] = [
  {
    id: "anime-neon-drift-1",
    type: "anime",
    title: "Neon Drift",
    creator: "Entity",
    category: "Cyberpunk",
    plays: 1420,
    durationSec: 210,
    licenseTier: "editorial",
    seriesTitle: "Neon Drift",
    episodeNumber: 1,
    summary: "Pilot episode proof-of-concept.",
  },
  {
    id: "cartoon-night-shift-1",
    type: "cartoon",
    title: "Night Shift Crew",
    creator: "Studio Zero",
    category: "Comedy",
    plays: 890,
    durationSec: 180,
    licenseTier: "personal",
    seriesTitle: "Night Shift",
    episodeNumber: 1,
    summary: "Animated short loop.",
  },
  {
    id: "video-city-pulse-1",
    type: "video",
    title: "City Pulse Visualizer",
    creator: "Entity",
    category: "Music Video",
    plays: 2310,
    durationSec: 240,
    licenseTier: "commercial",
  },
  {
    id: "art-vice-horizon-1",
    type: "art",
    title: "Vice Horizon Key Art",
    creator: "Mina Voss",
    category: "Digital Art",
    plays: 640,
    licenseTier: "commercial",
  },
  {
    id: "lit-static-rain-1",
    type: "literature",
    title: "Static in the Rain",
    creator: "June Archive",
    category: "Poem",
    plays: 410,
    licenseTier: "personal",
  },
  {
    id: "design-drop-pack-1",
    type: "design",
    title: "Launch Banner Kit",
    creator: "Parcel",
    category: "Marketing Design",
    plays: 780,
    licenseTier: "commercial",
  },
];