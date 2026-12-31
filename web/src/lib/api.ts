import type { ChapterSummary, Pack } from "./pack";
import { summarise } from "./pack";

/**
 * Bridge works in two ways. With its server it can add chapters and store a
 * teacher's edits. As plain files (or offline) it still opens every prepared
 * chapter. Callers never need to know which one they got.
 */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const BUNDLED = ["sound"];
const base = import.meta.env.BASE_URL;
const PIN = "bridge.pin";

export const teacherPin = {
  get: () => sessionStorage.getItem(PIN) ?? "",
  set: (pin: string) => sessionStorage.setItem(PIN, pin),
};

async function call<T>(path: string, init: RequestInit = {}, timeout = 20_000): Promise<T> {
  const headers = new Headers(init.headers);
  if (teacherPin.get()) headers.set("X-Teacher-Pin", teacherPin.get());
  let response: Response;
  try {
    response = await fetch(`${base}api${path}`, { ...init, headers, signal: AbortSignal.timeout(timeout) });
  } catch {
    throw new ApiError("The Bridge server did not answer. Check your connection and try again.", 0);
  }
  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (!isJson) throw new ApiError("This copy of Bridge has no server.", 0);
  const body = (await response.json()) as T & { detail?: unknown };
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : "Something in that request was not right.";
    throw new ApiError(detail, response.status);
  }
  return body;
}

const send = <T>(method: string, path: string, body?: unknown) =>
  call<T>(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });

async function bundled(id: string): Promise<Pack> {
  const response = await fetch(`${base}packs/${encodeURIComponent(id)}.json`);
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw new ApiError("We could not find that chapter.", 404);
  return (await response.json()) as Pack;
}

export interface Health {
  ai: { ready: boolean; model: string; where: string };
  ocr: boolean;
  teacher_pin: boolean;
}

export interface Job {
  id: string;
  chapter: string;
  state: "working" | "done" | "failed";
  step: string;
  done: number;
  total: number;
  detail: string;
}

export interface OpenDoubt {
  id: number;
  chapter: string;
  text: string;
  count: number;
}

export const api = {
  health: () => call<Health>("/health", {}, 5000),

  async chapters(): Promise<ChapterSummary[]> {
    try {
      return await call<ChapterSummary[]>("/chapters", {}, 6000);
    } catch {
      return Promise.all(BUNDLED.map(async (id) => summarise(await bundled(id))));
    }
  },

  async chapter(id: string): Promise<Pack> {
    try {
      return await call<Pack>(`/chapters/${encodeURIComponent(id)}`, {}, 8000);
    } catch (error) {
      if (BUNDLED.includes(id)) return bundled(id);
      throw error;
    }
  },

  add(file: File, language: string) {
    const form = new FormData();
    form.append("file", file);
    form.append("language", language);
    // Reading a photo of a page takes the longest, up to a minute on a small server.
    return call<{ chapter: string; job: Job | null; already: boolean }>("/chapters", { method: "POST", body: form }, 180_000);
  },
  job: (id: string) => call<Job>(`/jobs/${id}`),

  /** Unanswered doubts reach the teacher without a name. Losing one offline is acceptable. */
  leaveDoubt: (chapter: string, text: string) => send<{ kept: boolean }>("POST", "/doubts", { chapter, text }),

  /** A reading mode for a class, under a short code. Needs the Bridge server. */
  shareMode: (mode: { name: string; level: "simple" | "standard" | "original"; textSize: number; spacing: boolean }) => send<{ code: string }>("POST", "/class-modes", mode),
  openMode: (code: string) => call<{ name: string; level: "simple" | "standard" | "original"; textSize: number; spacing: boolean }>(`/class-modes/${encodeURIComponent(code.trim().toUpperCase())}`),

  teacher: {
    chapters: () => call<ChapterSummary[]>("/teacher/chapters"),
    chapter: (id: string) => call<Pack>(`/teacher/chapters/${id}`),
    doubts: () => call<OpenDoubt[]>("/teacher/doubts"),
    /** A teacher's own words count as checked. A machine translation saved here does not. */
    edit: (id: string, target: string, change: unknown, approve = true) => send<Pack>("PATCH", `/teacher/chapters/${id}/items/${target}`, { change, approve }),
    write: (id: string) => send<Job>("POST", `/teacher/chapters/${id}/write`),
    approve: (id: string, targets: string[]) => send<Pack>("POST", `/teacher/chapters/${id}/approve`, { targets }),
    publish: (id: string, published: boolean) => send<Pack>("POST", `/teacher/chapters/${id}/publish`, { published }),
    remove: (id: string) => send<{ removed: boolean }>("DELETE", `/teacher/chapters/${id}`),
    answer: (doubt: number, answer: { para: string; q_en: string; q_te: string; a_en: string; a_te: string }) =>
      send<Pack>("POST", `/teacher/doubts/${doubt}/answer`, answer),
    dismiss: (doubt: number) => send<{ removed: boolean }>("DELETE", `/teacher/doubts/${doubt}`),
  },
};
