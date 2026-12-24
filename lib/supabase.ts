import { createClient } from "@supabase/supabase-js";
import type { MediaItem } from "@/lib/media";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export type SupabaseCheck = {
  configured: boolean;
  reachable: boolean;
  message: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function checkSupabase(): Promise<SupabaseCheck> {
  if (!supabase) {
    return {
      configured: false,
      reachable: false,
      message: "Supabase env vars not set; using local sample data.",
    };
  }

  const { error } = await supabase.from("media_items").select("id").limit(1);
  if (error) {
    return {
      configured: true,
      reachable: false,
      message: "Supabase did not respond to a read. This feed stays on sample data.",
    };
  }

  return {
    configured: true,
    reachable: true,
    message: "Connected to Supabase media_items.",
  };
}

export async function fetchPublishedMedia(): Promise<MediaItem[] | null> {
  if (!supabase) return null;

  let { data, error } = await supabase
    .from("media_items")
    .select(
      "id, type, title, category, summary, license_tier, duration_sec, series_title, episode_number, plays, profiles(display_name)"
    )
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    const fallback = await supabase
      .from("media_items")
      .select(
        "id, type, title, category, summary, license_tier, duration_sec, series_title, episode_number, plays"
      )
      .eq("status", "published")
      .order("created_at", { ascending: false });
    data = (fallback.data ?? []).map((row: any) => ({ ...row, profiles: [] })) as any;
    error = fallback.error;
  }

  if (error || !data) {
    return null;
  }

  return data.map((row: any) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    creator: row.profiles?.display_name ?? "Creator",
    category: row.category,
    summary: row.summary ?? undefined,
    licenseTier: row.license_tier,
    durationSec: row.duration_sec ?? undefined,
    seriesTitle: row.series_title ?? undefined,
    episodeNumber: row.episode_number ?? undefined,
    plays: Number(row.plays ?? 0),
  }));
}

export async function recordPlayEvent(mediaItemId: string): Promise<boolean> {
  if (!supabase || !UUID_RE.test(mediaItemId)) {
    return false;
  }

  const { error } = await supabase.from("play_events").insert({
    media_item_id: mediaItemId,
  });

  return !error;
}