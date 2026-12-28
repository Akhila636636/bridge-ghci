import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import type { Pack } from "../../lib/pack";

export type Loaded = { state: "loading" } | { state: "failed"; message: string; retry: () => void } | { state: "ready"; pack: Pack };

export function useChapter(id: string): Loaded {
  const [loaded, setLoaded] = useState<{ id: string; pack?: Pack; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let current = true;
    api.chapter(id).then(
      (pack) => current && setLoaded({ id, pack }),
      (error: unknown) => current && setLoaded({ id, error: error instanceof ApiError ? error.message : "The chapter did not open." }),
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);
  if (!loaded || loaded.id !== id) return { state: "loading" };
  if (loaded.pack) return { state: "ready", pack: loaded.pack };
  return { state: "failed", message: loaded.error ?? "", retry };
}
