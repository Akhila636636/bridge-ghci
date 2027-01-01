import { useStore } from "../../lib/store";
import { languageOf, overlay, type Overlay, type Second } from "../../lib/language";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import type { Pack } from "../../lib/pack";

export type Loaded = { state: "loading" } | { state: "failed"; message: string; retry: () => void } | { state: "ready"; pack: Pack };

/** The chapter, with the reader's second language laid over the Telugu when it is not Telugu. */
export async function withLanguage(id: string, language: Second): Promise<Pack> {
  const pack = await api.chapter(id);
  if (language === (pack.language ?? "te")) return pack;
  const response = await fetch(`${import.meta.env.BASE_URL}packs/${encodeURIComponent(id)}/${encodeURIComponent(language)}.json`).catch(() => null);
  const over = response?.ok && response.headers.get("content-type")?.includes("json") ? ((await response.json()) as Overlay) : null;
  const name = languageOf(language).name;
  // A chapter with no translation yet shows its English alone, and says so, rather than a language the reader did not choose.
  if (!over) return { ...overlay(pack, { title: "", subject: "", sections: {}, blocks: {}, questions: {}, doubts: {}, glossary: {} }), notice: `${name} is not ready for this chapter yet. The English is shown, and you can listen to it. ${pack.origin === "sample" ? "Choose another language" : `This chapter was added in ${languageOf(pack.language ?? "te").name}. Choose it`} at the top of the page.` };
  return overlay(pack, over);
}

export function useChapter(id: string): Loaded {
  const [loaded, setLoaded] = useState<{ id: string; pack?: Pack; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const language = useStore((s) => s.profile.language);
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let current = true;
    withLanguage(id, language).then(
      (pack) => current && setLoaded({ id, pack }),
      (error: unknown) => current && setLoaded({ id, error: error instanceof ApiError ? error.message : "The chapter did not open." }),
    );
    return () => {
      current = false;
    };
  }, [id, attempt, language]);
  if (!loaded || loaded.id !== id) return { state: "loading" };
  if (loaded.pack) return { state: "ready", pack: loaded.pack };
  return { state: "failed", message: loaded.error ?? "", retry };
}
