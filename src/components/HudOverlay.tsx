import { ITEMS_DEF } from '../game/registry';
import { HudStats, InventorySlot } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface HudOverlayProps {
  stats: HudStats;
  creativeMode: boolean;
  breakProgress: number | null;
  inventory: Array<InventorySlot | null>;
  selectedSlot: number;
  itemLabel: string;
  itemLabelVisible: boolean;
}

export function HudOverlay({
  stats,
  creativeMode,
  breakProgress,
  inventory,
  selectedSlot,
  itemLabel,
  itemLabelVisible,
}: HudOverlayProps) {
  return (
    <>
      {/* Crosshair */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[18px] h-[18px] pointer-events-none z-10"
        aria-hidden="true"
      >
        <div className="absolute left-2 top-0 w-0.5 h-[18px] bg-white/85 mix-blend-difference" />
        <div className="absolute left-0 top-2 w-[18px] h-0.5 bg-white/85 mix-blend-difference" />
      </div>

      {/* Break Progress Bar */}
      {breakProgress !== null && (
        <div className="fixed left-1/2 top-[calc(50%+18px)] -translate-x-1/2 w-[44px] h-[5px] bg-black/60 border border-white/40 pointer-events-none z-10">
          <div className="h-full bg-green-400" style={{ width: `${breakProgress}%` }} />
        </div>
      )}

      {/* Top-Left Diagnostics HUD */}
      <div
        className="fixed top-2.5 left-2.5 z-10 pointer-events-none bg-black/45 backdrop-blur-sm px-3 py-2 rounded-md font-mono-tabular text-xs leading-[1.45] border border-white/10"
        style={{ textShadow: '1px 1px 0 #000' }}
      >
        <div>FPS: {stats.fps || '--'}</div>
        <div>
          Chunks: {stats.visibleChunks} visíveis / {stats.loadedChunks} carregados
        </div>
        <div>
          Pos: {stats.posX.toFixed(1)}, {stats.posY.toFixed(1)}, {stats.posZ.toFixed(1)}
        </div>
        <div>Bioma: {stats.biome}</div>
        <div>Alvo: {stats.targetName}</div>
      </div>

      {/* Top-Right Mode Label */}
      <div className="fixed top-2.5 right-2.5 z-10 pointer-events-none bg-black/50 backdrop-blur-sm px-3 py-1.5 rounded-md text-xs font-bold tracking-wide border border-white/15">
        {creativeMode ? 'Criativo (F: Voar)' : 'Sobrevivência'}
      </div>

      {/* Bottom Hotbar */}
      <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 pointer-events-none">
        <div
          className={`text-[13px] font-semibold bg-black/45 px-2.5 py-0.5 rounded transition-opacity duration-200 ${
            itemLabelVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ textShadow: '1px 1px 2px #000' }}
        >
          {itemLabel}
        </div>
        <div className="flex gap-1 bg-[#141419]/82 p-[5px] border-2 border-[#555] rounded-md shadow-[0_4px_16px_rgba(0,0,0,0.6)]">
          {Array.from({ length: 9 }).map((_, i) => {
            const slot = inventory[i];
            const isActive = i === selectedSlot;
            const isBlock = slot ? ITEMS_DEF[slot.id]?.block : false;
            return (
              <div
                key={i}
                className={`w-[46px] h-[46px] rounded relative flex items-center justify-center border-2 transition-transform duration-100 ${
                  isActive
                    ? 'border-white bg-white/22 scale-[1.06]'
                    : 'border-[#3a3a42] bg-white/8'
                }`}
              >
                {slot && <ItemIcon itemId={slot.id} size={32} />}
                {slot && slot.count > 1 && (
                  <span
                    className="absolute bottom-[1px] right-[3px] text-[11px] font-bold text-white"
                    style={{ textShadow: '1px 1px 0 #000, -1px -1px 0 #000' }}
                  >
                    {creativeMode && isBlock ? '∞' : slot.count}
                  </span>
                )}
                <span className="absolute top-[1px] left-[3px] text-[9px] text-white/45">
                  {i + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
