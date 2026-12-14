"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconAlert, IconClock, IconUsers, IconVideo, IconVideoOff } from "@/components/Icons";
import { api } from "@/lib/client";
import { PAPERS, departmentTitle, type DepartmentKey, type PaperKey } from "@/lib/papers";
import { rtcConfig, waitForIceGathering } from "@/lib/webrtc";

interface LiveCandidate {
  id: string;
  name: string;
  employeeId: string;
  department: DepartmentKey | null;
  paper: PaperKey;
  startedAt: string;
  expiresAt: string;
  answered: number;
  total: number;
  online: boolean;
  cameraActive: boolean;
}

type TileState = "connecting" | "live" | "camera_off" | "offline";

const LIST_REFRESH_MS = 5000;
const ANSWER_TIMEOUT_MS = 30_000;
const RETRY_MS = 3000;

function minutesLeft(expiresAt: string) {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 60_000));
}

function LiveTile({ c, expanded, onToggle }: { c: LiveCandidate; expanded: boolean; onToggle: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [connected, setConnected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const canWatch = c.online && c.cameraActive;

  useEffect(() => {
    if (!canWatch) {
      setConnected(false);
      return;
    }
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const pc = new RTCPeerConnection(rtcConfig());
    const reconnect = () => {
      if (cancelled) return;
      cancelled = true;
      setConnected(false);
      pc.close();
      retry = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
    };

    pc.addTransceiver("video", { direction: "recvonly" });
    pc.addEventListener("track", (e) => {
      if (videoRef.current) videoRef.current.srcObject = e.streams[0] ?? new MediaStream([e.track]);
    });
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "connected") setConnected(true);
      else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") reconnect();
    });

    (async () => {
      try {
        await pc.setLocalDescription(await pc.createOffer());
        await waitForIceGathering(pc);
        if (cancelled) return;
        const { sessionId } = await api<{ sessionId: string }>(`/api/admin/live/${c.id}`, {
          method: "POST",
          json: { sdp: pc.localDescription?.sdp },
        });
        const deadline = Date.now() + ANSWER_TIMEOUT_MS;
        while (!cancelled && Date.now() < deadline) {
          const { answer } = await api<{ answer: string | null }>(`/api/admin/live/${c.id}?session=${sessionId}`);
          if (answer) {
            if (!cancelled) await pc.setRemoteDescription({ type: "answer", sdp: answer });
            return;
          }
          await new Promise((r) => setTimeout(r, 1000));
        }
        reconnect();
      } catch {
        reconnect();
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(retry);
      pc.close();
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [c.id, canWatch, attempt]);

  const state: TileState = !c.online ? "offline" : !c.cameraActive ? "camera_off" : connected ? "live" : "connecting";
  const meta = PAPERS[c.paper];

  return (
    <article className={`live-tile glass ${expanded ? "expanded" : ""}`}>
      <button className="live-video" onClick={onToggle} title={expanded ? "Shrink" : "Enlarge"}>
        <video ref={videoRef} autoPlay playsInline muted style={{ opacity: state === "live" ? 1 : 0 }} />
        {state !== "live" && (
          <div className="live-placeholder">
            {state === "connecting" ? <span className="spinner" style={{ width: 26, height: 26 }} /> : <IconVideoOff size={28} />}
            <span>
              {state === "connecting" ? "Connecting..." : state === "camera_off" ? "Camera is off" : "Candidate offline"}
            </span>
          </div>
        )}
        <span className={`cam-badge ${state === "live" ? "live" : state === "connecting" ? "" : "off"}`}>
          {state === "live" ? <><i /> Live</> : state === "connecting" ? "Connecting" : state === "camera_off" ? "Camera off" : "Offline"}
        </span>
      </button>
      <div className="live-info">
        <div style={{ minWidth: 0 }}>
          <strong className="live-name">{c.name}</strong>
          <span className="muted">{c.employeeId} · {departmentTitle(c.department)} · {meta.label}</span>
        </div>
        <div className="live-meta">
          <span><IconClock size={14} /> {minutesLeft(c.expiresAt)} min</span>
          <span>{c.answered}/{c.total}</span>
        </div>
      </div>
    </article>
  );
}

export default function LiveMonitoringPage() {
  const [candidates, setCandidates] = useState<LiveCandidate[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      api<{ enabled: boolean; candidates: LiveCandidate[] }>("/api/admin/live")
        .then((d) => {
          if (!active) return;
          setEnabled(d.enabled);
          setCandidates(d.candidates);
          setError("");
        })
        .catch((e) => active && setError((e as Error).message));
    load();
    const t = setInterval(load, LIST_REFRESH_MS);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  const liveCount = candidates?.filter((c) => c.online && c.cameraActive).length ?? 0;

  return (
    <>
      <div className="admin-head">
        <div className="rise">
          <span className="eyebrow">Monitoring</span>
          <h1>Live monitoring</h1>
          <p className="muted">Live camera view of candidates sitting a paper right now. Video is not recorded.</p>
        </div>
        {candidates && (
          <div className="badge badge-primary rise d1" style={{ height: 34, padding: "0 16px", fontSize: 13 }}>
            <IconVideo size={16} /> {liveCount} live of {candidates.length}
          </div>
        )}
      </div>

      {error && <div className="notice notice-error" style={{ marginBottom: 18 }}><IconAlert size={18} /> {error}</div>}

      {!enabled && (
        <div className="notice notice-warn" style={{ marginBottom: 18 }}>
          <IconAlert size={18} />
          <span>
            Live camera monitoring is turned off, so new examinations start without a camera. Turn it on in{" "}
            <Link href="/admin/settings" style={{ textDecoration: "underline" }}>Settings</Link>.
          </span>
        </div>
      )}

      {!candidates ? (
        !error && <div className="live-grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 240 }} />)}</div>
      ) : candidates.length === 0 ? (
        <div className="glass card empty">
          <div className="empty-icon"><IconUsers size={28} /></div>
          <strong style={{ color: "var(--navy)" }}>No one is sitting a monitored paper right now</strong>
          <span>Candidates appear here as soon as they start an examination with camera monitoring.</span>
        </div>
      ) : (
        <div className="live-grid">
          {candidates.map((c) => (
            <LiveTile
              key={c.id}
              c={c}
              expanded={expanded === c.id}
              onToggle={() => setExpanded((e) => (e === c.id ? null : c.id))}
            />
          ))}
        </div>
      )}
    </>
  );
}
