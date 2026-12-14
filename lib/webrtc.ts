"use client";

/**
 * STUN lets most networks connect directly. Candidates behind strict firewalls/NAT need a TURN
 * relay: set NEXT_PUBLIC_TURN_URL, NEXT_PUBLIC_TURN_USERNAME and NEXT_PUBLIC_TURN_CREDENTIAL.
 */
export function rtcConfig(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const turn = process.env.NEXT_PUBLIC_TURN_URL;
  if (turn) {
    iceServers.push({
      urls: turn.split(",").map((u) => u.trim()),
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return { iceServers };
}

/** Small, low frame rate video keeps bandwidth low when many candidates are watched at once. */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 15 }, facingMode: "user" },
};

/**
 * Signalling goes through plain HTTP polling, so we send complete descriptions
 * (all ICE candidates included) instead of trickling candidates one by one.
 */
export function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 4000) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", check);
      resolve();
    };
    const check = () => pc.iceGatheringState === "complete" && done();
    const timer = setTimeout(done, timeoutMs);
    pc.addEventListener("icegatheringstatechange", check);
  });
}

export function cameraUnsupportedReason(): string | null {
  if (typeof window === "undefined") return null;
  if (!window.isSecureContext) return "Camera access needs a secure (https://) connection. Please contact the administrator.";
  if (!navigator.mediaDevices?.getUserMedia) return "This browser does not support camera access. Please use a current version of Chrome, Edge or Firefox.";
  return null;
}

export function cameraErrorMessage(err: unknown) {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera permission was blocked. Allow camera access for this site in your browser's address bar, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (name === "NotReadableError") return "Your camera is being used by another application. Close it and try again.";
  return "The camera could not be started. Please try again.";
}
