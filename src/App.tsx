import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Event, PlayerState } from "./core/types";
import { bubble, codeLines } from "./core/alg/bubble";

// ──────────────────────────────────────────────────────────────────────────────
// Algorithm core (pure, UI-agnostic)
// ──────────────────────────────────────────────────────────────────────────────

// Helpers

function randArray(n: number, seed?: number) {
  const rng = mulberry32(seed ?? Math.floor(Math.random() * 2 ** 32));
  return Array.from({ length: n }, () => Math.floor(rng() * 99) + 1);
}

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// App (React + SVG viz)

export default function App() {
  // Controls
  const [size, setSize] = useState(30);
  const [speed, setSpeed] = useState(1.0); // 0.25x .. 4x
  const [seed, setSeed] = useState<number | null>(null);

  // Data + viz state
  const [data, setData] = useState<number[]>(() => randArray(size));
  const [idxA, setIdxA] = useState<number | null>(null);
  const [idxB, setIdxB] = useState<number | null>(null);
  const [sortedFrom, setSortedFrom] = useState<number>(data.length); // last N items are sorted
  const [player, setPlayer] = useState<PlayerState>("idle");

  // current code line for the code pane
  const [currentLine, setCurrentLine] = useState<number>(1);

  const genRef = useRef<Generator<Event, number[]> | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const accumRef = useRef<number>(0);
 
  // Rebuild data when size/seed changes
  useEffect(() => {
    const arr = randArray(size, seed ?? undefined);
    setData(arr);
    setIdxA(null);
    setIdxB(null);
    setSortedFrom(arr.length);
    setPlayer("idle");
    setCurrentLine(1);
    genRef.current = null;
  }, [size, seed]);

  // Start generator lazily
  function ensureGen() {
    if (!genRef.current) genRef.current = bubble(data);
  }

  // Player loop using rAF with time-scaling
  function loop(ts: number) {
    const baseStepMs = 280; // base pace per event at 1x
    const stepMs = baseStepMs / speed; // faster at higher speed

    if (!lastTickRef.current) lastTickRef.current = ts;
    accumRef.current += ts - lastTickRef.current;
    lastTickRef.current = ts;

    while (accumRef.current >= stepMs) {
      accumRef.current -= stepMs;
      const g = genRef.current!;
      const next = g.next();
      if (next.done) {
        setIdxA(null);
        setIdxB(null);
        setSortedFrom(0);
        setPlayer("done");
        setCurrentLine(11);
        stop();
        break;
      } else {
        const e = next.value as Event;
        if (e.t === "compare") {
          setIdxA(e.i);
          setIdxB(e.j);
          setCurrentLine(5);
        } else if (e.t === "swap") {
          setData((prev) => {
            const a = prev.slice();
            [a[e.i], a[e.j]] = [a[e.j], a[e.i]];
            return a;
          });
          setCurrentLine(7);
        } else if (e.t === "markSorted") {
          setSortedFrom(e.n);
          setCurrentLine(9);
        }
      }
    }

    if (player === "playing") rafRef.current = requestAnimationFrame(loop);
  }

  function play() {
    if (player === "playing") return;
    ensureGen();
    setPlayer("playing");
    lastTickRef.current = 0;
    accumRef.current = 0;
    rafRef.current = requestAnimationFrame(loop);
  }

  function pause() {
    setPlayer("paused");
    stop();
  }

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }

  function stepOnce() {
    ensureGen();
    const g = genRef.current!;
    const next = g.next();
    if (next.done) {
      setIdxA(null);
      setIdxB(null);
      setSortedFrom(0);
      setPlayer("done");
      setCurrentLine(11);
    } else {
      const e = next.value as Event;
      if (e.t === "compare") {
        setIdxA(e.i);
        setIdxB(e.j);
        setCurrentLine(5);
      } else if (e.t === "swap") {
        setData((prev) => {
          const a = prev.slice();
          [a[e.i], a[e.j]] = [a[e.j], a[e.i]];
          return a;
        });
        setCurrentLine(7);
      } else if (e.t === "markSorted") {
        setSortedFrom(e.n);
        setCurrentLine(9);
      }
    }
  }

  function reset() {
    stop();
    genRef.current = null;
    setIdxA(null);
    setIdxB(null);
    setSortedFrom(data.length);
    setPlayer("idle");
    setCurrentLine(1);
  }

  function randomize() {
    stop();
    genRef.current = null;
    const arr = randArray(size);
    setData(arr);
    setIdxA(null);
    setIdxB(null);
    setSortedFrom(arr.length);
    setPlayer("idle");
    setCurrentLine(1);
  }

  useEffect(() => () => stop(), []);

  // SVG sizing
  const W = 900;
  const H = 320;
  const padding = 24;

  const maxVal = useMemo(() => Math.max(...data, 1), [data]);
  const barW = useMemo(() => (W - padding * 2) / data.length, [data.length]);

  // UI helpers
  const canPlay = player === "idle" || player === "paused";
  const canStep = player !== "playing";

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-6">
      <div className="max-w-6xl mx-auto grid gap-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">AlgoViz · Bubble Sort (TS + React + SVG)</h1>
          <Badge label="Time O(n²) · Space O(1)" />
        </header>

        <section className="flex flex-wrap items-center gap-3">
          <button
            className={btnClass("primary")}
            onClick={canPlay ? play : pause}
          >
            {player === "playing" ? "Pause" : "Play"}
          </button>
          <button className={btnClass()} onClick={stepOnce} disabled={!canStep}>
            Step
          </button>
          <button className={btnClass()} onClick={reset}>
            Reset
          </button>
          <button className={btnClass()} onClick={randomize}>
            Shuffle
          </button>

          <div className="ml-4 flex items-center gap-2">
            <label className="text-sm">Speed</label>
            <input
              type="range"
              min={0.25}
              max={4}
              step={0.25}
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
            />
            <span className="text-sm tabular-nums w-10 text-center">{speed.toFixed(2)}x</span>
          </div>

          <div className="ml-4 flex items-center gap-2">
            <label className="text-sm">Size</label>
            <input
              type="range"
              min={5}
              max={120}
              step={1}
              value={size}
              onChange={(e) => setSize(parseInt(e.target.value))}
            />
            <span className="text-sm tabular-nums w-10 text-center">{size}</span>
          </div>

          <div className="ml-4 flex items-center gap-2">
            <label className="text-sm">Seed</label>
            <input
              className="border rounded px-2 py-1 w-28"
              placeholder="(optional)"
              value={seed ?? ""}
              onChange={(e) => setSeed(e.target.value ? Number(e.target.value) : null)}
            />
          </div>
        </section>

        {/* Visualization + Code pane side-by-side */}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-white rounded-2xl shadow p-4">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[340px]">
              <line x1={padding} y1={H - padding} x2={W - padding} y2={H - padding} stroke="#e5e7eb" />
              {data.map((v, i) => {
                const x = padding + i * barW;
                const h = Math.max(2, (v / maxVal) * (H - padding * 2));
                const y = H - padding - h;
                const isA = i === idxA;
                const isB = i === idxB;
                const isSorted = i >= sortedFrom;
                const fill = isA || isB ? "#60a5fa" : isSorted ? "#22c55e" : "#94a3b8";
                return (
                  <rect key={i} x={x + 1} y={y} width={Math.max(1, barW - 2)} height={h} fill={fill} rx={2} />
                );
              })}
            </svg>
          </div>

          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-semibold mb-2">Code</h2>
            <CodePane lines={codeLines} current={currentLine} />
          </div>
        </div>

        {/* State peek */}
        <div className="bg-white rounded-2xl shadow p-4">
          <h2 className="font-semibold mb-2">State</h2>
          <div className="text-sm font-mono break-all">
            [{data.map((v, i) => (
              <span key={i} className={i === idxA || i === idxB ? "text-blue-600" : ""}>
                {v}
                {i < data.length - 1 ? ", " : ""}
              </span>
            ))}]
          </div>
        </div>

        <div className="text-xs text-gray-500">
          Files to add:
          <code className="mx-1">src/core/types.ts</code> and
          <code className="mx-1">src/core/alg/bubble.ts</code>. The imports above reference them.
        </div>
      </div>
    </div>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs bg-gray-100 border border-gray-200 rounded-full px-3 py-1">
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
      {label}
    </span>
  );
}

function btnClass(kind: "primary" | "ghost" = "ghost") {
  const base =
    "px-3 py-1.5 rounded-xl text-sm border shadow-sm disabled:opacity-50 disabled:cursor-not-allowed";
  if (kind === "primary")
    return base + " bg-blue-600 text-white border-blue-600 hover:bg-blue-700";
  return base + " bg-white text-gray-800 border-gray-200 hover:bg-gray-50";
}

function CodePane({ lines, current }: { lines: string[]; current: number }) {
  return (
    <pre className="text-sm font-mono leading-6 overflow-auto max-h-[340px]">
      {lines.map((line, i) => {
        const ln = i + 1;
        const isActive = ln === current;
        return (
          <div key={ln} style={{
            background: isActive ? "#eef2ff" : "transparent",
            borderLeft: isActive ? "3px solid #6366f1" : "3px solid transparent",
            paddingLeft: 8,
            borderRadius: 4,
          }}>
            <span style={{ opacity: 0.5, marginRight: 8 }}>{ln.toString().padStart(2, '0')}.</span>
            {line}
          </div>
        );
      })}
    </pre>
  );
}
