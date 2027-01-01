import { useEffect, useRef, useState } from "react";

const TOTAL_FRAMES = 135;

const frameSrc = (index: number) =>
  `/frames/frame_${String(Math.min(TOTAL_FRAMES, Math.max(1, index))).padStart(4, "0")}.webp`;

export function ScrollVideoCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<(HTMLImageElement | null)[]>(new Array(TOTAL_FRAMES).fill(null));
  const targetFrameRef = useRef(0);
  const currentFrameRef = useRef(0);
  const lastDrawnRef = useRef(-1);
  const [progress, setProgress] = useState(0);
  const [loadedPct, setLoadedPct] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lastDrawnRef.current = -1;
    };

    const drawFrame = (idx: number) => {
      // Find exact frame or closest loaded frame behind it so canvas never flashes blank
      let img = imagesRef.current[idx];
      if (!img?.complete || !img.naturalWidth) {
        for (let back = idx - 1; back >= 0; back--) {
          const cand = imagesRef.current[back];
          if (cand?.complete && cand.naturalWidth) {
            img = cand;
            break;
          }
        }
      }
      if (!img?.complete || !img.naturalWidth) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(vw / iw, vh / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (vw - dw) / 2;
      const dy = (vh - dh) / 2;

      ctx.drawImage(img, dx, dy, dw, dh);
      lastDrawnRef.current = idx;
    };

    const updateScrollTarget = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const frac = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      targetFrameRef.current = frac * (TOTAL_FRAMES - 1);
      setProgress(frac);
    };

    resize();
    updateScrollTarget();

    // Load frame 0 first for instant paint, then progressively load remaining frames
    let loadedCount = 0;
    let cancelled = false;
    const loadOne = (i: number) => {
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(i + 1);
      img.onload = () => {
        if (cancelled) return;
        imagesRef.current[i] = img;
        loadedCount += 1;
        if (loadedCount === 1 || loadedCount % 15 === 0 || loadedCount === TOTAL_FRAMES) {
          setLoadedPct(Math.round((loadedCount / TOTAL_FRAMES) * 100));
        }
        if (i === 0) drawFrame(0);
      };
    };

    loadOne(0);
    for (let i = 1; i < TOTAL_FRAMES; i++) {
      loadOne(i);
    }

    let rafId = 0;
    const tick = () => {
      currentFrameRef.current += (targetFrameRef.current - currentFrameRef.current) * 0.14;
      const rounded = Math.round(currentFrameRef.current);
      if (rounded !== lastDrawnRef.current) {
        drawFrame(rounded);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    window.addEventListener("resize", resize);
    window.addEventListener("scroll", updateScrollTarget, { passive: true });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateScrollTarget);
    };
  }, []);

  return (
    <>
      {/* Fixed silent WebP scroll-scrubbed canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full bg-[#05080f]"
      />

      {/* Minimal neutral charcoal scrim so video stays natural & text pops */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 22% 45%, rgba(29,78,216,0.08) 0%, rgba(5,8,15,0.48) 55%, rgba(5,8,15,0.72) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-48"
        style={{
          background: "linear-gradient(180deg, rgba(5,8,15,0) 0%, rgba(5,8,15,0.92) 100%)",
        }}
      />

      {/* Hairline scroll progress bar */}
      <div className="pointer-events-none fixed left-0 top-0 z-50 h-[2px] w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-blue-500 via-sky-300 to-white transition-[width] duration-75"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      {/* Tiny unobtrusive frame preload badge until ready */}
      {loadedPct < 100 && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-40 rounded-full border border-white/15 bg-[#05080f]/75 px-3 py-1 text-[10px] font-medium text-slate-300 backdrop-blur-md">
          Loading ocean frames {loadedPct}%
        </div>
      )}
    </>
  );
}
