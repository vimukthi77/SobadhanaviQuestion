import { ObjectId, type Db } from "mongodb";
import type { AttemptDoc } from "./attempts";

/**
 * Live camera monitoring.
 *
 * Video flows peer-to-peer (WebRTC) from the candidate's browser to the administrator's browser.
 * The server only relays the one-off connection handshake (SDP offer/answer) through this
 * collection. No video is stored anywhere; handshake documents expire automatically (TTL index).
 */
export interface LiveSessionDoc {
  _id: ObjectId;
  attemptId: ObjectId;
  offer: string;
  answer: string | null;
  createdAt: Date;
}

/** A candidate is considered online when a camera heartbeat arrived within this window. */
export const ONLINE_MS = 15_000;
/** Offers older than this are ignored by candidates; the administrator retries with a new one. */
export const OFFER_MS = 45_000;
export const MAX_SDP_LENGTH = 100_000;

export const liveCol = (db: Db) => db.collection<LiveSessionDoc>("live_sessions");

export function isSdp(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length <= MAX_SDP_LENGTH && v.startsWith("v=0");
}

export function liveView(a: AttemptDoc) {
  const seen = a.cameraSeenAt?.getTime() ?? 0;
  return {
    id: String(a._id),
    name: a.name,
    employeeId: a.employeeId,
    department: a.department ?? null,
    paper: a.paper,
    startedAt: a.startedAt,
    expiresAt: a.expiresAt,
    answered: a.items.filter((i) => i.selected !== null).length,
    total: a.total,
    online: Date.now() - seen < ONLINE_MS,
    cameraActive: !!a.cameraActive,
  };
}
