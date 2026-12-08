"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Pointer-driven signature capture (mouse, touch, pen). Emits a PNG data URL
 * after each stroke, or null when cleared. The canvas is sized for the
 * device pixel ratio so strokes stay crisp on high-density screens.
 */
export function SignaturePad({
  onChange,
  labelledBy,
}: {
  onChange: (dataUrl: string | null) => void;
  labelledBy: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);
  // Keep the latest callback without re-initialising (and clearing) the canvas.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const setup = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#102d46";
    setEmpty(true);
    onChangeRef.current(null);
  }, []);

  useEffect(() => {
    setup();
    // Resizing clears the canvas, so re-initialise (and ask for a new signature).
    let width = canvasRef.current?.getBoundingClientRect().width ?? 0;
    const onResize = () => {
      const w = canvasRef.current?.getBoundingClientRect().width ?? 0;
      if (Math.abs(w - width) > 1) {
        width = w;
        setup();
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [setup]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    const ctx = e.currentTarget.getContext("2d");
    if (ctx && last.current) {
      ctx.beginPath();
      ctx.arc(last.current.x, last.current.y, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = "#102d46";
      ctx.fill();
    }
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    last.current = null;
    setEmpty(false);
    onChangeRef.current(canvasRef.current?.toDataURL("image/png") ?? null);
  };

  return (
    <div>
      <div className="relative border border-line-strong bg-white">
        <canvas
          ref={canvasRef}
          role="img"
          aria-labelledby={labelledBy}
          className="block h-44 w-full cursor-crosshair touch-none sm:h-52"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-line-strong" />
        {empty && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-muted">
            Sign here with your finger, pen or mouse
          </span>
        )}
      </div>
      <div className="mt-2 flex justify-end">
        <button type="button" onClick={setup} className="text-link text-sm" disabled={empty}>
          Clear signature
        </button>
      </div>
    </div>
  );
}
