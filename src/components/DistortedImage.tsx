'use client';

import { useEffect, useRef } from 'react';
import type { GameRound } from '@/data/characters';
import { CHARACTER_DATA_URIS } from '@/data/characterImages';

interface DistortedImageProps {
  characterId: string;
  src: string;
  alt: string;
  distortion: GameRound['distortion'];
  revealed: boolean;
}

export const DISTORTION_LABELS: Record<GameRound['distortion'], string> = {
  pixelate: 'PIXELADO RETRO',
  blur: 'DIFUMINADO INTENSO',
  swirl: 'REMOLINO ARCADE',
  zoom: 'ZOOM EXTREMO',
};

export default function DistortedImage({
  characterId,
  src,
  alt,
  distortion,
  revealed,
}: DistortedImageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 360;
    canvas.width = size;
    canvas.height = size;

    const img = new Image();
    img.src = CHARACTER_DATA_URIS[characterId] ?? src;

    img.onload = () => {
      ctx.clearRect(0, 0, size, size);

      // Center-crop source rectangle so rectangular portraits never stretch
      const sSide = Math.min(img.width, img.height);
      const cropX = (img.width - sSide) / 2;
      const cropY = (img.height - sSide) / 3; // slightly favor upper-center for faces

      if (revealed) {
        ctx.filter = 'none';
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, cropX, cropY, sSide, sSide, 0, 0, size, size);
        return;
      }

      if (distortion === 'pixelate') {
        const pixelSize = 15;
        const off = document.createElement('canvas');
        off.width = pixelSize;
        off.height = pixelSize;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.drawImage(img, cropX, cropY, sSide, sSide, 0, 0, pixelSize, pixelSize);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(off, 0, 0, pixelSize, pixelSize, 0, 0, size, size);
        }
      } else if (distortion === 'blur') {
        ctx.filter = 'blur(16px) contrast(1.15)';
        ctx.drawImage(img, cropX, cropY, sSide, sSide, -16, -16, size + 32, size + 32);
        ctx.filter = 'none';
      } else if (distortion === 'zoom') {
        const zoomSide = sSide * 0.42;
        const zx = cropX + (sSide - zoomSide) / 2;
        const zy = cropY + (sSide - zoomSide) / 2.2;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, zx, zy, zoomSide, zoomSide, 0, 0, size, size);
      } else if (distortion === 'swirl') {
        ctx.drawImage(img, cropX, cropY, sSide, sSide, 0, 0, size, size);
        const srcData = ctx.getImageData(0, 0, size, size);
        const dstData = ctx.createImageData(size, size);
        const cx = size / 2;
        const cy = size / 2;
        const radius = size * 0.52;
        const angleStrength = 4.2;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            let sx = x;
            let sy = y;
            if (dist < radius) {
              const percent = (radius - dist) / radius;
              const theta = percent * percent * angleStrength;
              const sin = Math.sin(theta);
              const cos = Math.cos(theta);
              sx = Math.round(cx + dx * cos - dy * sin);
              sy = Math.round(cy + dx * sin + dy * cos);
            }
            sx = Math.max(0, Math.min(size - 1, sx));
            sy = Math.max(0, Math.min(size - 1, sy));

            const dstIdx = (y * size + x) * 4;
            const srcIdx = (sy * size + sx) * 4;
            dstData.data[dstIdx] = srcData.data[srcIdx];
            dstData.data[dstIdx + 1] = srcData.data[srcIdx + 1];
            dstData.data[dstIdx + 2] = srcData.data[srcIdx + 2];
            dstData.data[dstIdx + 3] = srcData.data[srcIdx + 3];
          }
        }
        ctx.putImageData(dstData, 0, 0);
      }
    };
  }, [characterId, src, distortion, revealed]);

  return (
    <div className="relative mx-auto w-full max-w-[270px] sm:max-w-[300px] aspect-square rounded-xl overflow-hidden border-4 border-[#f1f50f] bg-[#111] shadow-[0_0_24px_rgba(241,245,15,0.22)]">
      <canvas
        ref={canvasRef}
        aria-label={revealed ? alt : 'Personaje distorsionado'}
        className="w-full h-full block transition-transform duration-300"
      />
      {!revealed && (
        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-black/85 border border-[#f1f50f] font-arcade text-[9px] text-[#f1f50f] tracking-wider">
          {DISTORTION_LABELS[distortion]}
        </div>
      )}
    </div>
  );
}
