import React, { useEffect, useMemo, useRef } from 'react';
import type { CameraStream, RoiPoint } from '../types/roomsync';

export interface CameraFeedCanvasProps {
  camera: CameraStream & {
    sourceUrl?: string;
    loopVideo?: boolean;
  };
  roiPolygon?: RoiPoint[];
  roiEnabled?: boolean;
  forceRoi?: boolean;
  width?: number;
  height?: number;
  liveFrameSrc?: string | null;
  registerVideoElement?: (camId: string, el: HTMLVideoElement | null) => void;
  className?: string;
}

export const CameraFeedCanvas: React.FC<CameraFeedCanvasProps> = ({
  camera,
  roiPolygon,
  roiEnabled,
  forceRoi = false,
  width = 960,
  height = 540,
  liveFrameSrc = null,
  registerVideoElement,
  className = '',
}) => {
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const rawSource = useMemo(() => {
    return (camera.sourceUrl || camera.rtspUrl || '').trim();
  }, [camera.sourceUrl, camera.rtspUrl]);

  const isVideoSource = useMemo(() => {
    const lower = rawSource.toLowerCase();
    return (
      lower.endsWith('.mp4') ||
      lower.endsWith('.webm') ||
      lower.endsWith('.ogg') ||
      lower.startsWith('blob:') ||
      lower.startsWith('/static/video/') ||
      lower.includes('/static/video/')
    );
  }, [rawSource]);

  const activePolygon = useMemo(() => {
    if (Array.isArray(roiPolygon)) return roiPolygon;
    return Array.isArray(camera.roiPolygon) ? camera.roiPolygon : [];
  }, [roiPolygon, camera.roiPolygon]);

  const showRoiOverlay = useMemo(() => {
    if (forceRoi) return activePolygon.length >= 2;
    const enabled = typeof roiEnabled === 'boolean' ? roiEnabled : Boolean(camera.roiEnabled);
    return enabled && activePolygon.length >= 2;
  }, [forceRoi, roiEnabled, camera.roiEnabled, activePolygon.length]);

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!showRoiOverlay || activePolygon.length < 2) return;

    const w = canvas.width;
    const h = canvas.height;

    if (activePolygon.length >= 3) {
      ctx.save();
      ctx.beginPath();
      activePolygon.forEach((pt, idx) => {
        const px = pt.x * w;
        const py = pt.y * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.restore();
    }

    activePolygon.forEach((pt, idx) => {
      const px = pt.x * w;
      const py = pt.y * h;

      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(String(idx + 1), px + 8, py - 5);
    });
  }, [activePolygon, showRoiOverlay, width, height]);

  return (
    <div
      className={`relative w-full h-full bg-slate-950 overflow-hidden select-none ${className}`}
    >
      {liveFrameSrc ? (
        <img
          src={liveFrameSrc}
          alt={`Live stream ${camera.id}`}
          className="w-full h-full object-contain block pointer-events-none"
        />
      ) : isVideoSource ? (
        <video
          ref={(el) => registerVideoElement?.(camera.id, el)}
          key={rawSource}
          src={rawSource}
          autoPlay
          muted
          loop={camera.loopVideo ?? true}
          playsInline
          crossOrigin="anonymous"
          className="w-full h-full object-cover block"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center px-3 text-center text-xs text-slate-400 font-mono-tabular">
          {rawSource || 'Chưa có nguồn video/stream'}
        </div>
      )}

      <canvas
        ref={overlayCanvasRef}
        width={width}
        height={height}
        className="absolute inset-0 w-full h-full pointer-events-none block"
      />
    </div>
  );
};