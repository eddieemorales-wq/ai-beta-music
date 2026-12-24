export type Track = {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  genre: string;
  plays: number;
  audioUrl?: string;
};

export const tracks: Track[] = [
  {
    id: "entity-bass-on-the-bay",
    title: "Bass on the Bay",
    artist: "Entity",
    durationSec: 210,
    genre: "Electronic",
    plays: 0,
    audioUrl: "/audio/bass-preview.wav",
  },
  {
    id: "entity-take-control",
    title: "Take Control",
    artist: "Entity",
    durationSec: 240,
    genre: "Electronic",
    plays: 0,
    audioUrl: "/audio/take-control.wav",
  },
  {
    id: "glass-harbor",
    title: "Glass Harbor",
    artist: "Northline",
    durationSec: 214,
    genre: "Ambient",
    plays: 18420,
  },
  {
    id: "copper-line",
    title: "Copper Line",
    artist: "Mina Voss",
    durationSec: 187,
    genre: "Electronic",
    plays: 24011,
  },
  {
    id: "late-rent",
    title: "Late Rent",
    artist: "Parcel",
    durationSec: 156,
    genre: "Hip-hop",
    plays: 12880,
  },
  {
    id: "paper-moon",
    title: "Paper Moon",
    artist: "June Archive",
    durationSec: 241,
    genre: "Folk",
    plays: 9640,
  },
  {
    id: "station-four",
    title: "Station Four",
    artist: "Northline",
    durationSec: 198,
    genre: "Score",
    plays: 15102,
  },
  {
    id: "soft-alarm",
    title: "Soft Alarm",
    artist: "Kite Room",
    durationSec: 173,
    genre: "Electronic",
    plays: 22140,
  },
  {
    id: "river-index",
    title: "River Index",
    artist: "June Archive",
    durationSec: 226,
    genre: "Ambient",
    plays: 7344,
  },
  {
    id: "night-shift",
    title: "Night Shift",
    artist: "Parcel",
    durationSec: 164,
    genre: "Hip-hop",
    plays: 30112,
  },
];

export const genres = ["Ambient", "Electronic", "Hip-hop", "Folk", "Score"] as const;
