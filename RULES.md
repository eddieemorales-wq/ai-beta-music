# ai-beta-music — Project Rules & AI Handoff Guide

## 1. Project Overview
- **Name:** ai-beta-music
- **Goal:** AI music streaming and creator monetization beta app.
- **Stage:** $0 sandbox / local prototype. Do not add paid APIs, Stripe checkout, Cloudflare R2 billing, or external paid services.

## 2. Tech Stack
- **Framework:** Next.js (App Router) with TypeScript
- **Styling:** Tailwind CSS (dark-mode first)
- **Database / Auth:** Supabase (browser reads via public anon/publishable key only)
- **Local Path:** `C:\Users\eddie\Documents\ai-beta-music`

## 3. Strict Security Rules (DO NOT VIOLATE)
- **Never** read, print, log, modify, or overwrite `.env`, `.env.local`, or `.cursorignore`.
- **Never** hardcode API keys, URLs, or credentials directly inside source files.
- Use only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for client-side Supabase helpers.
- Never add `service_role` or secret keys to client-side code or `.env.local`.

## 4. Architecture & Naming Conventions
- **Pages/Routes:** Next.js App Router inside `src/app/` (or `app/` — keep consistent once created).
- **Components:** Reusable UI components in `src/components/` using PascalCase (`AudioPlayer.tsx`, `TrackCard.tsx`, `Sidebar.tsx`).
- **Helpers/Lib:** Supabase client and utilities in `src/lib/` (`supabaseClient.ts`).
- **Core UI Shell:**
  - Top bar
  - Left navigation: `Home`, `Discover`, `Upload/Create`, `Creator Dashboard`
  - Persistent bottom audio player bar (with play/pause state)
  - Mock track feed on Home/Discover with a safe Supabase connection check that does not crash if tables do not exist yet.

## 5. Multi-AI Workflow Rules
- **One step at a time:** Complete only the task requested. Do not refactor unrelated files.
- **Verify first:** After making changes, confirm the app still runs cleanly via `npm run dev` with no hardcoded secrets.
- **If unsure:** Ask before creating new top-level folders or installing new npm packages.