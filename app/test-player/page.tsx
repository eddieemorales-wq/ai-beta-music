'use client';

import { useEffect, useState } from 'react';

const TEST_MEDIA_ID = '74c8248b-0718-4440-a4bf-c8708f14f0f0';

export default function TestPlayerPage() {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadSignedUrl() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/media/${TEST_MEDIA_ID}/signed-url`, {
        cache: 'no-store',
      });
      const data = await res.json();

      if (!res.ok || !data.url) {
        setError(data.error || 'Failed to load signed URL');
        setAudioUrl(null);
      } else {
        setAudioUrl(data.url);
        setExpiresIn(data.expiresIn ?? 60);
      }
    } catch {
      setError('Network error while requesting signed URL');
      setAudioUrl(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSignedUrl();
  }, []);

  return (
    <main className="min-h-screen bg-[#0b0618] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-pink-500/40 bg-[#140a2e] p-6 shadow-[0_0_40px_rgba(255,42,133,0.18)] space-y-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.25em] text-cyan-300">
            Miami Vice Sandbox
          </p>
          <h1 className="text-2xl font-bold text-pink-400">
            Bass on the Bay (Test)
          </h1>
          <p className="text-xs text-slate-400 break-all">
            ID: {TEST_MEDIA_ID}
          </p>
        </div>

        {loading && (
          <p className="text-sm text-cyan-200">Requesting signed URL...</p>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/50 bg-red-950/50 p-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {audioUrl && (
          <div className="space-y-3">
            <audio
              key={audioUrl}
              controls
              preload="metadata"
              src={audioUrl}
              className="w-full"
            />
            <p className="text-xs text-emerald-300">
              Signed link active (expires in ~{expiresIn}s).
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={loadSignedUrl}
          className="rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-4 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-500/25 transition"
        >
          Refresh Signed URL
        </button>
      </div>
    </main>
  );
}