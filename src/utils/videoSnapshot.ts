export function captureVideoFrameDataUrl(
  videoEl: HTMLVideoElement | null,
  labelText?: string,
): string | undefined {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
    return undefined;
  }

  const canvas = document.createElement('canvas');
  canvas.width = videoEl.videoWidth;
  canvas.height = videoEl.videoHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  // Vẽ đúng frame đang phát của thẻ <video>
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

  // Vẽ nhãn thời gian & sự kiện lên góc trái trên của ảnh chụp thật
  if (labelText) {
    ctx.save();
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textWidth = ctx.measureText(labelText).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(14, 14, textWidth + 20, 32);
    ctx.fillStyle = '#f87171';
    ctx.fillText(labelText, 24, 36);
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.85);
}