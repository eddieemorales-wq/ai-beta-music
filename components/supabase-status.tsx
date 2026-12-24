"use client";

import { useEffect, useState } from "react";
import { checkSupabase, type SupabaseCheck } from "@/lib/supabase";

export function SupabaseStatus() {
  const [result, setResult] = useState<SupabaseCheck | null>(null);

  useEffect(() => {
    let active = true;
    checkSupabase()
      .then((res) => {
        if (active) setResult(res);
      })
      .catch(() => {
        if (active) {
          setResult({
            configured: true,
            reachable: false,
            message: "Supabase did not respond to a read. This feed stays on sample data.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const kind = !result
    ? "checking"
    : !result.configured
      ? "unconfigured"
      : !result.reachable
        ? "unreachable"
        : "ready";

  const label = result?.message ?? "Checking Supabase connection...";

  return (
    <div data-supabase-status={kind} style={{ fontSize: "0.82rem", color: "#8fb3d4" }}>
      {label}
    </div>
  );
}

export default SupabaseStatus;
