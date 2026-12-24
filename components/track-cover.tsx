"use client";

type TrackCoverProps = {
  seed: string;
  title: string;
  imageUrl?: string | null;
  active?: boolean;
  size?: number;
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function TrackCover({
  seed,
  title,
  imageUrl,
  active = false,
  size = 48,
}: TrackCoverProps) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={title}
        width={size}
        height={size}
        className={`rounded-md object-cover shrink-0 border ${
          active
            ? "border-[#FF2E93] shadow-[0_0_18px_rgba(255,46,147,0.45)]"
            : "border-[#00F0FF]/30"
        }`}
        style={{ width: size, height: size }}
      />
    );
  }

  const gradId = `mv-grad-${seed.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const base = hashSeed(seed);
  const bars = Array.from({ length: 12 }, (_, i) => {
    const n = (base >> (i % 16)) ^ (i * 37);
    return 18 + (Math.abs(n) % 54);
  });

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={`rounded-md shrink-0 border ${
        active
          ? "border-[#FF2E93] shadow-[0_0_18px_rgba(255,46,147,0.45)]"
          : "border-[#00F0FF]/30"
      }`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1A0B2E" />
          <stop offset="55%" stopColor="#3B1054" />
          <stop offset="100%" stopColor="#092A3A" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${gradId})`} />
      <path
        d="M0 68 H100 M0 82 H100 M20 56 L5 100 M40 56 L35 100 M60 56 L65 100 M80 56 L95 100"
        stroke="rgba(0, 240, 255, 0.22)"
        strokeWidth="1"
      />
      {bars.map((h, i) => {
        const x = 10 + i * 7;
        const y = 52 - h / 2;
        const fill = active
          ? i % 2 === 0
            ? "#FF2E93"
            : "#00F0FF"
          : i % 3 === 0
            ? "#FF7A00"
            : "#00F0FF";
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width="4"
            height={h}
            rx="2"
            fill={fill}
            opacity={active ? 1 : 0.85}
          />
        );
      })}
    </svg>
  );
}
