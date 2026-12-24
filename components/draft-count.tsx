"use client";

import { useApp } from "@/components/app-provider";

export function DraftCount() {
  const { drafts } = useApp();
  return <strong>{drafts.length}</strong>;
}
