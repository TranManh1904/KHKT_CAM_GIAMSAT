import type { CameraStream } from '../types/roomsync';

export interface DrawOptions {
  editorMode?: boolean;
  forceRoi?: boolean;
}

export function drawSceneToCanvas(
  canvas: HTMLCanvasElement,
  cam: CameraStream,
  tickSeconds: number,
  options: DrawOptions = {},
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Background classroom floor
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0b1324');
  grad.addColorStop(1, '#111c33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (cam.status === 'restarting') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`RECONNECTING STREAM: ${cam.id}...`, w / 2, h / 2);
    ctx.textAlign = 'left';
    return;
  }

  // Subtle overhead aisle perspective lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += Math.round(w / 8)) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // 3x5 classroom desk grid & animated student silhouettes
  const seed = cam.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const cols = 5;
  const rows = 3;
  const padX = w * 0.14;
  const padY = h * 0.28;
  const cellW = (w - padX * 2) / cols;
  const cellH = (h - padY - h * 0.12) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = padX + c * cellW + cellW * 0.12;
      const dy = padY + r * cellH + cellH * 0.22;
      const dw = cellW * 0.76;
      const dh = cellH * 0.44;

      // Desk surface
      ctx.fillStyle = 'rgba(51, 65, 85, 0.72)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeRect(dx, dy, dw, dh);

      // Exam sheet
      ctx.fillStyle = 'rgba(241, 245, 249, 0.75)';
      ctx.fillRect(dx + dw * 0.28, dy + dh * 0.2, dw * 0.44, dh * 0.56);

      // Student head & shoulders with subtle natural motion
      const idx = r * cols + c;
      const isTargetFlag = cam.warningLevel >= 2 && idx === 7;
      const swayX =
        Math.sin(tickSeconds * (isTargetFlag ? 3.5 : 1.1) + idx + seed) *
        (isTargetFlag ? 6 : 1.8);
      const cx = dx + dw * 0.5 + swayX;
      const cy = dy + dh + cellH * 0.16;

      ctx.fillStyle = isTargetFlag
        ? 'rgba(248, 113, 113, 0.92)'
        : 'rgba(148, 163, 184, 0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, Math.max(5, w * 0.015), 0, Math.PI * 2);
      ctx.fill();

      // AI Behavior Tracking Box
      if (cam.aiEnabled) {
        const boxW = dw * 0.92;
        const boxH = dh + cellH * 0.36;
        const bx = dx + dw * 0.04;
        const by = dy - 4;

        if (cam.warningLevel === 3 && idx === 7) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.2;
        } else if (cam.warningLevel >= 1 && idx === 7) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.8;
        } else {
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.72)';
          ctx.lineWidth = 1.1;
        }
        ctx.strokeRect(bx, by, boxW, boxH);

        if (cam.warningLevel >= 1 && idx === 7) {
          ctx.fillStyle = cam.warningLevel === 3 ? '#ef4444' : '#f59e0b';
          ctx.fillRect(bx, by - 14, 72, 14);
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(cam.warningLevel === 3 ? 'ALERT L3' : 'GAZE WARN', bx + 4, by - 4);
        }
      }
    }
  }

  // ROI Polygon Overlay
  if ((cam.roiEnabled || options.forceRoi) && cam.roiPolygon.length >= 2) {
    ctx.save();
    ctx.beginPath();
    cam.roiPolygon.forEach((pt, idx) => {
      const px = pt.x * w;
      const py = pt.y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    if (cam.roiPolygon.length >= 3) ctx.closePath();

    ctx.fillStyle = options.editorMode
      ? 'rgba(56, 189, 248, 0.18)'
      : 'rgba(56, 189, 248, 0.08)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = options.editorMode ? 2.4 : 1.7;
    ctx.setLineDash([7, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (options.editorMode) {
      cam.roiPolygon.forEach((pt, idx) => {
        const px = pt.x * w;
        const py = pt.y * h;
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(String(idx + 1), px + 10, py - 8);
      });
    }
    ctx.restore();
  }

  // HUD Overlay: Timestamp + Camera ID + Live indicator
  ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
  ctx.fillRect(10, 10, 195, 24);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(22, 22, 4, 0, Math.PI * 2);
  ctx.fill();

  const timeStr = new Date().toTimeString().slice(0, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText(`${cam.id} · ${timeStr}`, 32, 26);

  // AI / ROI mini badge on top-right
  ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
  ctx.fillRect(w - 134, 10, 124, 24);
  ctx.fillStyle = cam.aiEnabled ? '#34d399' : '#94a3b8';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.fillText(
    `AI:${cam.aiEnabled ? 'ON' : 'OFF'} ROI:${cam.roiEnabled ? 'ON' : 'OFF'}`,
    w - 126,
    26,
  );
}

export function captureCameraSnapshot(cam: CameraStream): string {
  if (typeof document === 'undefined') return '';
  const offscreen = document.createElement('canvas');
  offscreen.width = 640;
  offscreen.height = 360;
  drawSceneToCanvas(offscreen, cam, performance.now() / 1000, {});
  return offscreen.toDataURL('image/png');
}
