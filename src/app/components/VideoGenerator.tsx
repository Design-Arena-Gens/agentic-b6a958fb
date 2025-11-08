"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

type RecordingState = "idle" | "preparing" | "recording" | "processing" | "done" | "error";

export default function VideoGenerator() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const [state, setState] = useState<RecordingState>("idle");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(15);
  const [message, setMessage] = useState<string>("");

  const width = 1080;
  const height = 1920; // 9:16 vertical
  const fps = 30;

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const drawFrame = useCallback((ctx: CanvasRenderingContext2D, t: number) => {
    // Background gradient
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, "#070A1A");
    g.addColorStop(1, "#0D1B2A");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);

    // Stars
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    const rand = (seed: number) => {
      const x = Math.sin(seed * 9999.123) * 10000;
      return x - Math.floor(x);
    };
    for (let i = 0; i < 400; i++) {
      const s = i + Math.floor(t * 0.2);
      const x = rand(s) * width;
      const y = (rand(s * 1.7) * height + (t * 15)) % height;
      const r = rand(s * 3.1) * 1.2;
      ctx.globalAlpha = 0.6 + 0.4 * rand(s * 5.3);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Globe
    const cx = width / 2;
    const cy = height * 0.45;
    const R = Math.min(width, height) * 0.32;

    // Atmosphere glow
    const glow = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.05);
    glow.addColorStop(0, "rgba(64,169,255,0.25)");
    glow.addColorStop(1, "rgba(64,169,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Earth body
    ctx.save();
    const rot = t * 0.25; // slow rotation
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Oceans
    ctx.fillStyle = "#0B4F6C";
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();

    // Longitudinal lines
    ctx.strokeStyle = "rgba(200,240,255,0.25)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.beginPath();
      for (let j = -90; j <= 90; j += 2) {
        const lat = (j / 180) * Math.PI;
        const x = R * Math.cos(lat) * Math.cos(a);
        const y = R * Math.sin(lat);
        if (j === -90) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Latitudinal lines
    for (let i = -6; i <= 6; i++) {
      const lat = (i / 6) * (Math.PI / 2);
      ctx.beginPath();
      for (let j = 0; j <= 360; j += 2) {
        const lon = (j / 180) * Math.PI;
        const x = R * Math.cos(lat) * Math.cos(lon);
        const y = R * Math.sin(lat);
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // AI connection arcs
    const nodes: Array<[number, number]> = [];
    const N = 36;
    for (let i = 0; i < N; i++) {
      const theta = ((i + (t * 0.2) % 1) / N) * Math.PI * 2;
      const phi = ((i * 3) % N / N) * Math.PI - Math.PI / 2;
      const x = R * Math.cos(phi) * Math.cos(theta);
      const y = R * Math.sin(phi);
      nodes.push([x, y]);
    }
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < nodes.length; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[(i + 7) % nodes.length];
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 - R * 0.25;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.strokeStyle = `rgba(64, 224, 208, ${0.25 + pulse * 0.35})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();
    }

    // Glowing core
    const core = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.6);
    core.addColorStop(0, "rgba(0,255,200,0.3)");
    core.addColorStop(1, "rgba(0,255,200,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Title text
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#E6F1FF";

    // Top label
    ctx.font = "700 64px system-ui, -apple-system, Segoe UI, Roboto";
    ctx.shadowColor = "rgba(0, 200, 255, 0.5)";
    ctx.shadowBlur = 24;
    ctx.fillText("AI COVERS THE WORLD", width / 2, height * 0.1);

    // Subtitle cycling
    ctx.shadowBlur = 0;
    ctx.font = "500 36px system-ui, -apple-system, Segoe UI, Roboto";
    const subtitles = [
      "Connecting minds across continents",
      "Unlocking ideas at light speed",
      "From code to culture ? everywhere",
      "Intelligence without borders",
    ];
    const idx = Math.floor(t / 2) % subtitles.length;
    ctx.fillStyle = "#A7C7E7";
    ctx.fillText(subtitles[idx], width / 2, height * 0.16);
    ctx.restore();

    // Footer branding
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#9FE7F5";
    ctx.font = "600 40px system-ui, -apple-system, Segoe UI, Roboto";
    ctx.fillText("#AICoverTheWorld", width / 2, height * 0.92);
    ctx.restore();
  }, [height, width]);

  const startRecording = useCallback(async () => {
    try {
      setMessage("");
      setState("preparing");
      setDownloadUrl((prev) => (prev ? (URL.revokeObjectURL(prev), null) : null));

      // Prepare canvas
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvasRef.current = canvas;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Failed to get 2D context");

      // Setup audio (ambient pad) and pipe to a media stream destination
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const destination = audioContext.createMediaStreamDestination();

      const masterGain = audioContext.createGain();
      masterGain.gain.value = 0.15; // subtle
      masterGain.connect(destination);
      // Do not connect to speakers to avoid feedback in recording

      // Create simple evolving chord pad using three oscillators
      const chordNotesHz = [220, 277.18, 329.63]; // A minor triad (A, C#, E) tweaked to sound airy
      const oscillators: OscillatorNode[] = [];
      const gains: GainNode[] = [];
      chordNotesHz.forEach((base, i) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = "triangle";
        osc.frequency.value = base;
        gain.gain.value = 0.0;
        osc.connect(gain).connect(masterGain);
        osc.start();
        oscillators.push(osc);
        gains.push(gain);
      });

      // Evolve the pad over time
      const startTime = audioContext.currentTime + 0.05;
      const noteEnv = (g: GainNode, offset: number) => {
        g.gain.cancelScheduledValues(0);
        g.gain.setValueAtTime(0.0, startTime);
        g.gain.linearRampToValueAtTime(0.3, startTime + 2 + offset);
        g.gain.linearRampToValueAtTime(0.05, startTime + durationSec - 1 + offset);
        g.gain.linearRampToValueAtTime(0.0, startTime + durationSec + offset);
      };
      gains.forEach((g, i) => noteEnv(g, i * 0.2));

      // Gentle motion via LFO
      const lfo = audioContext.createOscillator();
      const lfoGain = audioContext.createGain();
      lfo.type = "sine";
      lfo.frequency.value = 0.1;
      lfoGain.gain.value = 8; // Hz range shift
      lfo.connect(lfoGain);
      oscillators.forEach((osc, i) => lfoGain.connect(osc.frequency));
      lfo.start();

      // Capture canvas stream and merge with audio
      const canvasStream = (canvas as HTMLCanvasElement).captureStream(fps);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...destination.stream.getAudioTracks(),
      ]);

      // Recorder
      recordedChunksRef.current = [];
      const mimeTypes = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ];
      const mimeType = mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "video/webm";
      const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 6_000_000 });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        try {
          setState("processing");
          const blob = new Blob(recordedChunksRef.current, { type: mimeType });
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          setState("done");
        } catch (err: any) {
          setMessage(err?.message || "Failed to finalize recording");
          setState("error");
        }
      };

      // Animation loop
      setState("recording");
      let raf = 0;
      const t0 = performance.now();
      const maxMs = durationSec * 1000;
      const render = () => {
        const now = performance.now();
        const elapsed = now - t0;
        const seconds = elapsed / 1000;
        drawFrame(ctx, seconds);
        if (elapsed < maxMs) raf = requestAnimationFrame(render);
      };
      raf = requestAnimationFrame(render);

      // Start & stop recorder
      recorder.start(Math.max(1000 / fps, 100));
      setTimeout(() => {
        recorder.stop();
        cancelAnimationFrame(raf);
        // Stop audio nodes
        try {
          oscillators.forEach((o) => o.stop());
          lfo.stop();
        } catch {}
        audioContext.close().catch(() => {});
      }, durationSec * 1000 + 150);
    } catch (err: any) {
      setMessage(err?.message || "Unexpected error starting recording");
      setState("error");
    }
  }, [drawFrame, durationSec, fps, height, width]);

  const canRecord = useMemo(() => typeof window !== "undefined" && !!HTMLCanvasElement.prototype.captureStream, []);

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          AI Cover The World ? Reels Maker
        </h1>
        <p className="max-w-xl text-zinc-600 dark:text-zinc-400">
          Generate a vertical short with a stylized globe, ambient synth, and animated overlays.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <label className="text-sm text-zinc-500">Duration</label>
        <select
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-zinc-900 dark:text-zinc-100"
          value={durationSec}
          onChange={(e) => setDurationSec(parseInt(e.target.value, 10))}
        >
          <option value={10}>10s</option>
          <option value={15}>15s</option>
          <option value={20}>20s</option>
        </select>
      </div>

      <div className="relative flex aspect-[9/16] w-[340px] items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-black shadow-xl sm:w-[405px] md:w-[450px]">
        <canvas ref={canvasRef} width={width} height={height} className="h-full w-full" />
        {state !== "recording" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded bg-white/10 px-3 py-1 text-sm text-white backdrop-blur">
              Preview will appear here while recording
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        <button
          disabled={!canRecord || state === "recording" || state === "preparing"}
          onClick={startRecording}
          className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-zinc-100"
        >
          {state === "recording" ? "Recording?" : state === "preparing" ? "Preparing?" : "Generate Video"}
        </button>
        {message && <p className="text-sm text-red-500">{message}</p>}
      </div>

      {state === "recording" && (
        <p className="text-sm text-zinc-500">Rendering and recording {durationSec}s?</p>
      )}

      {downloadUrl && (
        <div className="mt-2 flex flex-col items-center gap-2">
          <a
            href={downloadUrl}
            download={`ai-cover-the-world-${durationSec}s.webm`}
            className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Download WebM
          </a>
          <p className="text-xs text-zinc-500">
            Tip: Convert to MP4 (H.264) with a desktop tool for Instagram.
          </p>
        </div>
      )}
    </div>
  );
}
