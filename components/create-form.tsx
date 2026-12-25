"use client";

import { useState } from "react";
import { useApp } from "@/components/app-provider";
import { genres } from "@/lib/tracks";
import { createClient } from "@/lib/supabase/client";

const fieldStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  minWidth: 0,
  fontSize: "0.84rem",
  fontWeight: 700,
  color: "#f4b8d1",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(232, 121, 168, 0.3)",
  background: "#090b16",
  color: "#eef7ff",
  fontSize: "0.92rem",
  outline: "none",
};

async function probeAudioDurationSec(file: File): Promise<number> {
  // Fast RIFF/WAV header fallback for uncompressed PCM files
  try {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    if (
      head.length >= 44 &&
      head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
      head[8] === 0x57 && head[9] === 0x41 && head[10] === 0x56 && head[11] === 0x45
    ) {
      const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
      const byteRate = view.getUint32(28, true);
      if (byteRate > 0) {
        const riffSize = view.getUint32(4, true);
        const dataBytes = riffSize > 36 ? riffSize - 36 : Math.max(0, file.size - 44);
        const sec = Math.round(dataBytes / byteRate);
        if (Number.isFinite(sec) && sec > 0) return sec;
      }
    }
  } catch {
    // Fall through to HTMLAudioElement probe
  }

  return new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let done = false;
    const finish = (val: number) => {
      if (done) return;
      done = true;
      audio.src = "";
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(val) && val > 0 ? Math.round(val) : 0);
    };
    const timer = window.setTimeout(() => finish(0), 1500);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = url;
  });
}

export function CreateForm() {
  const { saveDraft, drafts } = useApp();
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState<(typeof genres)[number]>("Ambient");
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");

  const MAX_AUDIO_BYTES = 150 * 1024 * 1024;
const ALLOWED_AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"];
const ALLOWED_AUDIO_MIME_TYPES = new Set(["audio/mpeg","audio/mp3","audio/wav","audio/wave","audio/x-wav","audio/mp4","audio/x-m4a","audio/aac","audio/ogg","audio/flac","audio/x-flac"]);
async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const nextTitle = title.trim();
    const nextPrompt = prompt.trim();

    if (!nextTitle) {
      setNotice("Add a title before uploading.");
      return;
    }

    if (!file) {
      setNotice("Select an audio file to upload.");
      return;
    }

    setUploading(true);
    setNotice("Uploading to media-private...");

    let storagePath: string | null = null;

    try {
      const supabase = createClient();

      // 1. Verify active session
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setNotice("You must be signed in to upload tracks.");
        setUploading(false);
        return;
      }

      // 2. Build a clean, collision-free storage path
      const probedDurationSec = await probeAudioDurationSec(file);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      storagePath = `${user.id}/${Date.now()}-${safeName}`;

      // 3. Upload file to private bucket
      const { error: uploadError } = await supabase.storage
        .from("media-private")
        .upload(storagePath, file, {
          contentType: file.type || "audio/mpeg",
          upsert: false,
        });

      if (uploadError) {
        setNotice(`Storage upload failed: ${uploadError.message}`);
        setUploading(false);
        return;
      }

      // 4. Insert metadata row into public.media_items
      const { error: dbError } = await supabase.from("media_items").insert({
        creator_id: user.id,
        type: "music",
        title: nextTitle,
        category: genre,
        genre,
        summary: nextPrompt || null,
        storage_path: storagePath,
        media_path: storagePath,
        duration_sec: probedDurationSec > 0 ? probedDurationSec : null,
      });

      if (dbError) {
        setNotice(`Uploaded file, but database insert failed: ${dbError.message}`);
        setUploading(false);
        return;
      }

      // 5. Keep a local record in session drafts too
      saveDraft({
        title: nextTitle,
        prompt: nextPrompt,
        genre,
        fileName: file.name,
      });

      setTitle("");
      setPrompt("");
      setGenre("Ambient");
      setFile(null);
      setFileName(null);
      setNotice(`Uploaded "${nextTitle}" to media-private and saved to your library!`);
      form.reset();
    } catch (err) {
      setNotice(`Unexpected error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
    }
  }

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
      <form
        onSubmit={onSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          padding: "16px",
          borderRadius: "14px",
          background: "#11152b",
          border: "1px solid rgba(232, 121, 168, 0.24)",
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          boxSizing: "border-box",
        }}
      >
        <label style={fieldStyle}>
          <span>Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={80}
            placeholder="Track title..."
            style={inputStyle}
            disabled={uploading}
          />
        </label>

        <label style={fieldStyle}>
          <span>Prompt</span>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Describe the piece you want to sketch later."
            style={{ ...inputStyle, resize: "vertical" }}
            disabled={uploading}
          />
        </label>

        <label style={fieldStyle}>
          <span>Genre</span>
          <select
            value={genre}
            onChange={(event) => setGenre(event.target.value as (typeof genres)[number])}
            style={inputStyle}
            disabled={uploading}
          >
            {genres.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label style={fieldStyle}>
          <span>Audio file</span>
          <input
            type="file"
            accept="audio/*"
            onChange={(event) => {
              const selected = event.target.files?.[0] ?? null;
              setFile(selected);
              setFileName(selected?.name ?? null);
            }}
            style={{
              ...inputStyle,
              padding: "8px",
              fontSize: "0.82rem",
              overflow: "hidden",
            }}
            disabled={uploading}
          />
          <span style={{ fontSize: "0.76rem", fontWeight: 400, color: "#8fb3d4", lineHeight: 1.4 }}>
            {fileName
              ? `Ready to upload: ${fileName}`
              : "Choose an audio file (.mp3, .wav, .m4a) to upload to media-private."}
          </span>
        </label>

        <button
          type="submit"
          disabled={uploading}
          style={{
            width: "100%",
            minHeight: "44px",
            padding: "10px 14px",
            borderRadius: "10px",
            border: "1px solid #38e8ff",
            background: uploading ? "rgba(56, 232, 255, 0.5)" : "#38e8ff",
            color: "#090b16",
            fontSize: "0.9rem",
            fontWeight: 800,
            cursor: uploading ? "not-allowed" : "pointer",
          }}
        >
          {uploading ? "Uploading..." : "Upload Track"}
        </button>

        {notice ? (
          <p
            role="status"
            style={{
              margin: 0,
              padding: "10px 12px",
              borderRadius: "10px",
              fontSize: "0.82rem",
              color: "#eef7ff",
              background: "rgba(56, 232, 255, 0.12)",
              border: "1px solid rgba(56, 232, 255, 0.35)",
              overflowWrap: "anywhere",
            }}
          >
            {notice}
          </p>
        ) : null}
      </form>

      <section
        aria-labelledby="drafts-heading"
        style={{
          padding: "16px",
          borderRadius: "14px",
          background: "#11152b",
          border: "1px solid rgba(232, 121, 168, 0.24)",
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          boxSizing: "border-box",
        }}
      >
        <h2
          id="drafts-heading"
          style={{ margin: "0 0 8px", fontSize: "1.05rem", fontWeight: 700, color: "#f09bc0" }}
        >
          Session drafts
        </h2>
        {drafts.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#8fb3d4" }}>No drafts yet.</p>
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
            {drafts.map((draft) => (
              <li
                key={draft.id}
                style={{
                  padding: "12px",
                  borderRadius: "10px",
                  background: "#090b16",
                  border: "1px solid rgba(232, 121, 168, 0.18)",
                  overflowWrap: "anywhere",
                }}
              >
                <strong style={{ display: "block", color: "#eef7ff", fontSize: "0.94rem" }}>
                  {draft.title}
                </strong>
                <span style={{ display: "block", color: "#38e8ff", fontSize: "0.8rem", fontWeight: 700 }}>
                  {draft.genre}
                  {draft.fileName ? ` · ${draft.fileName}` : ""}
                </span>
                {draft.prompt ? (
                  <p style={{ margin: "6px 0 0", fontSize: "0.82rem", color: "#8fb3d4" }}>
                    {draft.prompt}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}