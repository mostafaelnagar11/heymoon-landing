/* The landing's calls to the HeyMoon BFF. Same origin by default: on heymoon.ai
   CloudFront sends /api/* to the BFF; in dev Vite proxies /api (vite.config.ts).
   Set VITE_API_URL only to point a build at another host. */
import { visitorId } from "../visitor/visitor-id";
import type { CurrentChat, TrackRequest, VisitRequest } from "../types";

export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? "";

/** A response that was not 2xx. A network failure is a TypeError, as fetch throws it. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
}

/** A new chat session. The anonymous visitor id rides along so the BFF links the chat to the visit. */
export async function createSession(): Promise<string> {
  return (await call<{ sessionId: string }>("POST", "/api/session", { visitorId: visitorId() })).sessionId;
}

/** The chat this browser is signed in to; null when signed out or the BFF cannot be reached. */
export async function currentChat(): Promise<CurrentChat | null> {
  try {
    return (await call<{ current: CurrentChat | null }>("GET", "/api/session/current")).current;
  } catch (error) {
    if (error instanceof ApiError || error instanceof TypeError) return null;
    throw error;
  }
}

export const sendVisit = (body: VisitRequest) => call<{ ok: true }>("POST", "/api/visit", body);
export const sendTrack = (body: TrackRequest) => call<{ ok: true }>("POST", "/api/track", body);
export type { CurrentChat } from "../types";
