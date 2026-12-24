"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { PauseIcon, PlayIcon } from "@/components/icons";
import { formatTime } from "@/lib/format";

const links = [
  { href: "/", label: "Home", shortLabel: "Home" },
  { href: "/discover", label: "Discover", shortLabel: "Explore" },
  { href: "/create", label: "Upload/Create", shortLabel: "Create" },
  { href: "/dashboard", label: "Dashboard", shortLabel: "Studio" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    query,
    setQuery,
    current,
    playing,
    position,
    queue,
    shuffle,
    repeat,
    toggleShuffle,
    cycleRepeat,
    toggle,
    playNext,
    playPrev,
    seek,
  } = useApp();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const duration = current?.durationSec ?? 0;
  const hasQueue = queue.length > 0;
  const repeatActive = repeat !== "off";
  const repeatLabel =
    repeat === "one" ? "Repeat One" : repeat === "all" ? "Repeat All" : "Repeat Off";
  const bottomOffset = isMobile ? "calc(58px + env(safe-area-inset-bottom))" : "16px";

  return (
    <div
      className="app"
      style={{
        display: isMobile ? "flex" : "grid",
        flexDirection: isMobile ? "column" : undefined,
        gridTemplateColumns: isMobile ? undefined : "248px minmax(0, 1fr)",
        minHeight: "100dvh",
        width: "100%",
        maxWidth: "100vw",
        overflowX: "clip",
        gap: isMobile ? "0" : "24px",
        padding: isMobile
          ? current
            ? "0 0 156px 0"
            : "0 0 84px 0"
          : current
            ? "20px 20px 104px 20px"
            : "20px",
        background: "#090b16",
        color: "#eef7ff",
        boxSizing: "border-box",
      }}
    >
      {!isMobile ? (
        <aside
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            padding: "20px",
            borderRadius: "16px",
            background: "#11152b",
            border: "1px solid rgba(232, 121, 168, 0.24)",
            height: "fit-content",
            position: "sticky",
            top: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <Link
              href="/"
              style={{ fontSize: "1.1rem", fontWeight: 800, color: "#f09bc0", textDecoration: "none" }}
            >
              ai-beta-music
            </Link>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                padding: "3px 8px",
                borderRadius: "999px",
                color: "#38e8ff",
                background: "rgba(56, 232, 255, 0.12)",
                border: "1px solid rgba(56, 232, 255, 0.35)",
              }}
            >
              Sandbox
            </span>
          </div>

          <form role="search" onSubmit={(event) => event.preventDefault()}>
            <input
              id="track-search"
              aria-label="Search tracks"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tracks..."
              autoComplete="off"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "12px",
                border: "1px solid rgba(232, 121, 168, 0.28)",
                background: "#090b16",
                color: "#eef7ff",
                fontSize: "0.9rem",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </form>

          <nav aria-label="Primary" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  style={{
                    padding: "11px 14px",
                    borderRadius: "12px",
                    fontSize: "0.92rem",
                    fontWeight: active ? 800 : 600,
                    textDecoration: "none",
                    color: active ? "#090b16" : "#f4b8d1",
                    background: active ? "#38e8ff" : "rgba(232, 121, 168, 0.08)",
                    border: active ? "1px solid #38e8ff" : "1px solid rgba(232, 121, 168, 0.16)",
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </aside>
      ) : (
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            padding: "10px 12px",
            background: "rgba(9, 11, 22, 0.94)",
            backdropFilter: "blur(12px)",
            borderBottom: "1px solid rgba(232, 121, 168, 0.22)",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <Link
              href="/"
              style={{ fontSize: "1rem", fontWeight: 800, color: "#f09bc0", textDecoration: "none" }}
            >
              ai-beta-music
            </Link>
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                padding: "2px 8px",
                borderRadius: "999px",
                color: "#38e8ff",
                background: "rgba(56, 232, 255, 0.12)",
                border: "1px solid rgba(56, 232, 255, 0.35)",
              }}
            >
              Sandbox
            </span>
          </div>

          <input
            aria-label="Search tracks"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tracks..."
            autoComplete="off"
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: "999px",
              border: "1px solid rgba(232, 121, 168, 0.28)",
              background: "#11152b",
              color: "#eef7ff",
              fontSize: "0.9rem",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </header>
      )}

      <main className="main" style={{ minWidth: 0, width: "100%", padding: isMobile ? "12px" : "0", boxSizing: "border-box" }}>
        {children}
      </main>

      {current ? (
        <div
          role="region"
          aria-label="Now playing"
          style={{
            position: "fixed",
            left: isMobile ? "10px" : "284px",
            right: "10px",
            bottom: bottomOffset,
            zIndex: 35,
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            padding: "10px 12px",
            borderRadius: "14px",
            background: "rgba(17, 21, 43, 0.98)",
            border: "1px solid rgba(56, 232, 255, 0.65)",
            boxShadow: "0 10px 28px rgba(0, 0, 0, 0.55)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={shuffle ? "Disable shuffle" : "Enable shuffle"}
              aria-pressed={shuffle}
              title={shuffle ? "Shuffle On" : "Shuffle Off"}
              style={{
                flex: "0 0 auto",
                width: "30px",
                height: "30px",
                borderRadius: "999px",
                border: "1px solid rgba(56, 232, 255, 0.35)",
                background: shuffle ? "#38e8ff" : "rgba(56, 232, 255, 0.1)",
                color: shuffle ? "#090b16" : "#38e8ff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: "0.82rem",
                fontWeight: 800,
              }}
            >
              ⇄
            </button>

            <button
              type="button"
              onClick={playPrev}
              disabled={!hasQueue}
              aria-label="Previous track"
              title="Previous"
              style={{
                flex: "0 0 auto",
                width: "30px",
                height: "30px",
                borderRadius: "999px",
                border: "1px solid rgba(56, 232, 255, 0.35)",
                background: "rgba(56, 232, 255, 0.1)",
                color: hasQueue ? "#38e8ff" : "rgba(56, 232, 255, 0.35)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: hasQueue ? "pointer" : "not-allowed",
                fontSize: "0.8rem",
                fontWeight: 800,
              }}
            >
              ⏮
            </button>

            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? "Pause" : "Play"}
              style={{
                flex: "0 0 auto",
                width: "36px",
                height: "36px",
                borderRadius: "999px",
                border: "1px solid #38e8ff",
                background: "#38e8ff",
                color: "#090b16",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>

            <button
              type="button"
              onClick={playNext}
              disabled={!hasQueue}
              aria-label="Next track"
              title="Next"
              style={{
                flex: "0 0 auto",
                width: "30px",
                height: "30px",
                borderRadius: "999px",
                border: "1px solid rgba(56, 232, 255, 0.35)",
                background: "rgba(56, 232, 255, 0.1)",
                color: hasQueue ? "#38e8ff" : "rgba(56, 232, 255, 0.35)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: hasQueue ? "pointer" : "not-allowed",
                fontSize: "0.8rem",
                fontWeight: 800,
              }}
            >
              ⏭
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={repeatLabel}
              aria-pressed={repeatActive}
              title={repeatLabel}
              style={{
                flex: "0 0 auto",
                height: "30px",
                padding: "0 8px",
                borderRadius: "999px",
                border: "1px solid rgba(56, 232, 255, 0.35)",
                background: repeatActive ? "#38e8ff" : "rgba(56, 232, 255, 0.1)",
                color: repeatActive ? "#090b16" : "#38e8ff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "2px",
                cursor: "pointer",
                fontSize: "0.78rem",
                fontWeight: 800,
              }}
            >
              <span>↻</span>
              {repeat === "one" ? <span style={{ fontSize: "0.65rem" }}>1</span> : null}
            </button>

            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: "block", fontSize: "0.88rem", color: "#eef7ff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {current.title}
              </strong>
              <span style={{ display: "block", fontSize: "0.74rem", color: "#8fb3d4", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {current.artist}
              </span>
            </div>
            <span style={{ fontSize: "0.72rem", color: "#f4b8d1", flex: "0 0 auto" }}>
              {formatTime(position)}
              {duration > 0 ? ` / ${formatTime(duration)}` : " - Streaming"}
            </span>
          </div>
          <div style={{ position: "relative", width: "100%", height: 18, display: "flex", alignItems: "center" }}>
            {duration > 0 ? (
              <input
                type="range"
                aria-label="Seek track"
                min={0}
                max={duration}
                step={0.5}
                value={Math.min(Math.max(0, position), duration)}
                onChange={(event) => seek(Number(event.target.value))}
                style={{ width: "100%", accentColor: "#38e8ff", cursor: "pointer", margin: 0 }}
              />
            ) : (
              <div
                aria-label="Streaming progress unavailable"
                style={{
                  width: "100%",
                  height: 6,
                  borderRadius: 999,
                  background: "rgba(56, 232, 255, 0.16)",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    width: playing ? "35%" : "12%",
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, rgba(56,232,255,0.2), rgba(56,232,255,0.85), rgba(56,232,255,0.2))",
                    transform: playing ? "translateX(120%)" : "translateX(0%)",
                    transition: "transform 1.2s ease-in-out, width 0.3s ease",
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ) : null}

      {isMobile && (
        <nav
          aria-label="Mobile Navigation"
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 30,
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "4px",
            padding: "6px 8px calc(6px + env(safe-area-inset-bottom))",
            background: "rgba(17, 21, 43, 0.97)",
            backdropFilter: "blur(14px)",
            borderTop: "1px solid rgba(232, 121, 168, 0.28)",
            boxSizing: "border-box",
          }}
        >
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: "42px",
                  padding: "4px 6px",
                  borderRadius: "10px",
                  fontSize: "0.74rem",
                  fontWeight: active ? 800 : 600,
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  color: active ? "#090b16" : "#f4b8d1",
                  background: active ? "#38e8ff" : "transparent",
                }}
              >
                {link.shortLabel}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}