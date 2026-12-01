"use client";

import { useEffect, useState } from "react";
import { getOrCreateUserId } from "@/lib/fingerprint";

export function useUserId() {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const id = await getOrCreateUserId();
      if (!cancelled) {
        setUserId(id);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { userId, ready };
}
