import { useEffect, useRef } from 'react';
import { ICON_CANVASES } from '../game/registry';

interface ItemIconProps {
  itemId: number;
  size?: number;
}

export function ItemIcon({ itemId, size = 32 }: ItemIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 32, 32);
    ctx.imageSmoothingEnabled = false;
    const src = ICON_CANVASES[itemId];
    if (src) {
      ctx.drawImage(src, 0, 0);
    }
  }, [itemId]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      style={{ width: size, height: size }}
      className="pixelated pointer-events-none"
    />
  );
}
