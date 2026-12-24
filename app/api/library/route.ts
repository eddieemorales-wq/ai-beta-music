import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { authenticated: false, favorites: [], playlists: [] },
      { status: 200 },
    );
  }

  const [{ data: favs }, { data: playlists }, { data: plTracks }] =
    await Promise.all([
      supabase
        .from("user_favorites")
        .select("media_id")
        .eq("user_id", user.id),
      supabase
        .from("user_playlists")
        .select("id, name")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("user_playlist_tracks")
        .select("playlist_id, media_id, position")
        .order("position", { ascending: true }),
    ]);

  const tracksByPlaylist = new Map<string, string[]>();
  for (const row of plTracks ?? []) {
    const list = tracksByPlaylist.get(row.playlist_id) ?? [];
    list.push(row.media_id);
    tracksByPlaylist.set(row.playlist_id, list);
  }

  return NextResponse.json({
    authenticated: true,
    favorites: (favs ?? []).map((f) => f.media_id),
    playlists: (playlists ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      trackIds: tracksByPlaylist.get(p.id) ?? [],
    })),
  });
}