/* The few BFF wire shapes the landing uses. The app's @heymoon/contracts is the
   source of truth; these mirror it (session.ts, acquisition.ts). */

/** The chat this browser is signed in to (the BFF's `hm_chat` cookie). */
export interface CurrentChat {
  sessionId: string;
  website?: string;
}

export type LandingPage = "home" | "lp6" | "lp7";

/** POST /api/visit */
export interface VisitRequest {
  visitorId: string;
  page?: Exclude<LandingPage, "home">;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
}

export type TrackEvent =
  | "landing_engaged"
  | "store_field_focused"
  | "store_field_invalid"
  | "login_clicked"
  | "session_create_failed"
  | "signup_failed"
  | "lp_start_clicked";

export type TrackReason = "personal_email" | "apple_relay_email" | "invalid_email";

/** POST /api/track */
export interface TrackRequest {
  visitorId: string;
  event: TrackEvent;
  reason?: TrackReason;
  email?: string;
  page?: Exclude<LandingPage, "home">;
}
