"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { IconVideo, IconVideoOff } from "./Icons";
import { CAMERA_CONSTRAINTS, cameraErrorMessage, cameraUnsupportedReason, rtcConfig, waitForIceGathering } from "@/lib/webrtc";

export type CameraStatus = "off" | "starting" | "live" | "error";

const HEARTBEAT_MS = 2500;

/**
 * Turns on the candidate's camera and shares it live with administrators who open a view.
 * Nothing is recorded: the video goes browser to browser and is never uploaded.
 */
export function useCandidateCamera(attemptId: string, tokenRef: MutableRefObject<string | null>, enabled: boolean) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("off");
  const [error, setError] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const peers = useRef(new Map<string, RTCPeerConnection>());

  const stop = useCallback(() => {
    peers.current.forEach((pc) => pc.close());
    peers.current.clear();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(async () => {
    const unsupported = cameraUnsupportedReason();
    if (unsupported) {
      setError(unsupported);
      setStatus("error");
      return;
    }
    setStatus("starting");
    setError("");
    try {
      const s = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
      const track = s.getVideoTracks()[0];
      track.addEventListener("ended", () => {
        stop();
        setError("Your camera was turned off. Turn it back on to continue the examination.");
        setStatus("error");
      });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = s;
      setStream(s);
      setStatus("live");
      // Existing viewers were sending the old track; let them reconnect with the new one.
      peers.current.forEach((pc) => pc.close());
      peers.current.clear();
    } catch (e) {
      setError(cameraErrorMessage(e));
      setStatus("error");
    }
  }, [stop]);

  // Answer an administrator's offer with our camera track.
  const answer = useCallback(
    async (sessionId: string, sdp: string) => {
      const track = streamRef.current?.getVideoTracks()[0];
      if (!track) return;
      const pc = new RTCPeerConnection(rtcConfig());
      peers.current.set(sessionId, pc);
      pc.addEventListener("connectionstatechange", () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          pc.close();
          if (peers.current.get(sessionId) === pc) peers.current.delete(sessionId);
        }
      });
      try {
        await pc.setRemoteDescription({ type: "offer", sdp });
        const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === "video");
        if (!transceiver) throw new Error("Offer has no video");
        transceiver.direction = "sendonly";
        await transceiver.sender.replaceTrack(track);
        await pc.setLocalDescription(await pc.createAnswer());
        await waitForIceGathering(pc);
        await fetch(`/api/attempts/${attemptId}/camera/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tokenRef.current, sessionId, sdp: pc.localDescription?.sdp }),
        });
      } catch {
        pc.close();
        peers.current.delete(sessionId);
      }
    },
    [attemptId, tokenRef],
  );

  // Heartbeat: tells the server the camera is on and collects pending viewer offers.
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const handled = new Set<string>();
    const beat = async () => {
      try {
        const res = await fetch(`/api/attempts/${attemptId}/camera`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tokenRef.current, active: !!streamRef.current }),
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { closed: boolean; offers: { sessionId: string; sdp: string }[] };
        if (data.closed) return stop();
        for (const o of data.offers) {
          if (handled.has(o.sessionId) || !streamRef.current) continue;
          handled.add(o.sessionId);
          answer(o.sessionId, o.sdp);
        }
      } catch {
        /* network blip: try again on the next beat */
      }
    };
    beat();
    const t = setInterval(beat, HEARTBEAT_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [enabled, attemptId, tokenRef, answer, stop]);

  useEffect(() => stop, [stop]);

  return { stream, status, error, start, stop };
}

export function CameraPreview({ stream, status }: { stream: MediaStream | null; status: CameraStatus }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="cam-preview glass">
      <video ref={ref} autoPlay playsInline muted />
      {!stream && (
        <div className="cam-empty"><IconVideoOff size={22} /></div>
      )}
      <span className={`cam-badge ${status === "live" ? "live" : ""}`}>
        {status === "live" ? <><i /> Live</> : <><IconVideo size={13} /> Camera off</>}
      </span>
    </div>
  );
}
