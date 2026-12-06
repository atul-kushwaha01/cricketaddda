"use client";

import { io, Socket } from "socket.io-client";
import { useEffect, useRef, useState } from "react";
import type { LiveScore } from "@/types";

// ─── Singleton Socket Instance ───────────────────────────────────────

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
    socket = io(url, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 20000,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

// ─── Connection Status ───────────────────────────────────────────────

export type ConnectionStatus = "connected" | "disconnected" | "reconnecting";

// ─── useSocket Hook ──────────────────────────────────────────────────

interface UseSocketOptions {
  onScoreUpdate?: (data: LiveScore) => void;
  onWicket?: (data: { liveScore: LiveScore }) => void;
  onOverComplete?: (data: { liveScore: LiveScore }) => void;
  onInningsEnd?: (data: { reason: string; liveScore: LiveScore }) => void;
  onMatchEnd?: (data: { result: string; liveScore: LiveScore }) => void;
}

export function useSocket(matchId: string | null, options: UseSocketOptions = {}) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    if (!matchId) return;

    const s = getSocket();

    // Connect if not already connected
    if (!s.connected) {
      s.connect();
    }

    // Connection status handlers
    const onConnect = () => {
      setStatus("connected");
      s.emit("join:match", matchId);
    };

    const onDisconnect = () => {
      setStatus("disconnected");
    };

    const onReconnectAttempt = () => {
      setStatus("reconnecting");
    };

    const onReconnect = () => {
      setStatus("connected");
      s.emit("join:match", matchId);
    };

    // Event handlers
    const onScoreUpdate = (data: LiveScore) => {
      optionsRef.current.onScoreUpdate?.(data);
    };

    const onWicket = (data: { liveScore: LiveScore }) => {
      optionsRef.current.onWicket?.(data);
    };

    const onOverComplete = (data: { liveScore: LiveScore }) => {
      optionsRef.current.onOverComplete?.(data);
    };

    const onInningsEnd = (data: { reason: string; liveScore: LiveScore }) => {
      optionsRef.current.onInningsEnd?.(data);
    };

    const onMatchEnd = (data: { result: string; liveScore: LiveScore }) => {
      optionsRef.current.onMatchEnd?.(data);
    };

    // Attach listeners
    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.io.on("reconnect_attempt", onReconnectAttempt);
    s.io.on("reconnect", onReconnect);
    s.on("score-update", onScoreUpdate);
    s.on("wicket", onWicket);
    s.on("over-complete", onOverComplete);
    s.on("innings-end", onInningsEnd);
    s.on("match-end", onMatchEnd);

    // If already connected, join the match room
    if (s.connected) {
      // Schedule outside effect to avoid cascading render
      queueMicrotask(() => setStatus("connected"));
      s.emit("join:match", matchId);
    }

    return () => {
      s.emit("leave:match", matchId);
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.io.off("reconnect_attempt", onReconnectAttempt);
      s.io.off("reconnect", onReconnect);
      s.off("score-update", onScoreUpdate);
      s.off("wicket", onWicket);
      s.off("over-complete", onOverComplete);
      s.off("innings-end", onInningsEnd);
      s.off("match-end", onMatchEnd);
    };
  }, [matchId]);

  return { status };
}

// ─── Sound Effects ───────────────────────────────────────────────────

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

function playTone(frequency: number, duration: number, type: OscillatorType = "sine") {
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Audio not available
  }
}

export function playBoundarySound() {
  // Two ascending tones for boundary
  playTone(523, 0.15, "square"); // C5
  setTimeout(() => playTone(659, 0.3, "square"), 100); // E5
}

export function playSixSound() {
  // Three ascending tones for six
  playTone(523, 0.12, "square"); // C5
  setTimeout(() => playTone(659, 0.12, "square"), 100); // E5
  setTimeout(() => playTone(784, 0.4, "square"), 200); // G5
}

export function playWicketSound() {
  // Descending tones for wicket
  playTone(440, 0.2, "sawtooth"); // A4
  setTimeout(() => playTone(330, 0.2, "sawtooth"), 150); // E4
  setTimeout(() => playTone(220, 0.5, "sawtooth"), 300); // A3
}
