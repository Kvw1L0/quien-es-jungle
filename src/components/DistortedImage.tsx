'use client';

import { useEffect, useMemo, useRef } from 'react';
import { CHARACTER_DATA_URIS } from '@/data/characterImages';
import { SECONDS_PER_ROUND } from '@/data/characters';

interface DistortedImageProps {
  characterId: string;
  src: string;
  alt: string;
  timeLeft: number;
  revealed: boolean;
}

const GRID_SIZE = 4; // 4x4 = 16 tiles
const TOTAL_TILES = GRID_SIZE * GRID_SIZE;

function buildTileOrder(seedStr: string): number[] {
  const indices = Array.from({ length: TOTAL_TILES }, (_, i) => i);
  // Deterministic shuffle per characterId so tile order stays stable during the round
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

export default function DistortedImage({
  characterId,
  src,
  alt,
  timeLeft,
  revealed,
}: DistortedImageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const tileOrder = useMemo(() => buildTileOrder(characterId), [characterId]);

  // Calculate how many tiles should be revealed based on elapsed time.
  // Starts with 2 tiles at t=15s and reaches all 16 tiles by t=2s so players can recognize the face before time ends.
  const revealedTileCount = useMemo(() => {
    if (revealed) return TOTAL_TILES;
    const elapsed = SECONDS_PER_ROUND - timeLeft;
    const revealDuration = Math.max(1, SECONDS_PER_ROUND - 2);
    const progress = Math.min(1, Math.max(0, elapsed / revealDuration));
    return Math.min(TOTAL_TILES, Math.max(2, Math.round(2 + progress * (TOTAL_TILES - 2))));
  }, [timeLeft, revealed]);

  useEffect(() => {
    const img = new Image();
    img.src = CHARACTER_DATA_URIS[characterId] ?? src;
    img.onload = () => {
      imgRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;
      drawTiles(canvas, img, tileOrder, revealedTileCount, revealed);
    };
  }, [characterId, src, tileOrder, revealedTileCount, revealed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !img.complete) return;
    drawTiles(canvas, img, tileOrder, revealedTileCount, revealed);
  }, [tileOrder, revealedTileCount, revealed]);

  return (
    <div className="relative mx-auto w-full max-w-[270px] sm:max-w-[300px] aspect-square rounded-xl overflow-hidden border-4 border-[#f1f50f] bg-[#0a0a0a] shadow-[0_0_24px_rgba(241,245,15,0.2)]">
      <canvas
        ref={canvasRef}
        aria-label={revealed ? alt : 'Personaje por revelar'}
        className="w-full h-full block"
      />
    </div>
  );
}

function drawTiles(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  tileOrder: number[],
  revealedCount: number,
  fullyRevealed: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = 360;
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }

  ctx.clearRect(0, 0, size, size);

  // Center-crop source rectangle so rectangular portraits never stretch
  const sSide = Math.min(img.width, img.height);
  const cropX = (img.width - sSide) / 2;
  const cropY = (img.height - sSide) / 3;

  // Draw sharp image underneath
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, cropX, cropY, sSide, sSide, 0, 0, size, size);

  if (fullyRevealed) return;

  const visibleSet = new Set(tileOrder.slice(0, revealedCount));
  const tileSize = size / GRID_SIZE;

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const idx = row * GRID_SIZE + col;
      if (!visibleSet.has(idx)) {
        const x = col * tileSize;
        const y = row * tileSize;
        ctx.fillStyle = '#0d0e11';
        ctx.fillRect(x, y, tileSize, tileSize);
        ctx.strokeStyle = '#1f2024';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      }
    }
  }
}
