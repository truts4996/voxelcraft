import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal } from './components/InventoryModal';
import { PauseMenu } from './components/PauseMenu';
import { Sound } from './game/sound';
import { HudStats, InventorySlot, Recipe } from './game/types';
import { VoxelEngine } from './game/VoxelEngine';

const INITIAL_STATS: HudStats = {
  fps: 0,
  visibleChunks: 0,
  loadedChunks: 0,
  posX: 8.5,
  posY: 50,
  posZ: 8.5,
  biome: 'Planície',
  targetName: 'Nenhum',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VoxelEngine | null>(null);
  const labelTimerRef = useRef<number | null>(null);

  const [stats, setStats] = useState<HudStats>(INITIAL_STATS);
  const [breakProgress, setBreakProgress] = useState<number | null>(null);
  const [inventory, setInventory] = useState<Array<InventorySlot | null>>(
    Array.from({ length: 36 }, () => null)
  );
  const [craftGrid, setCraftGrid] = useState<Array<InventorySlot | null>>(
    Array.from({ length: 9 }, () => null)
  );
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [itemLabel, setItemLabel] = useState('');
  const [itemLabelVisible, setItemLabelVisible] = useState(false);

  const [isPaused, setIsPaused] = useState(true);
  const [invOpen, setInvOpen] = useState(false);
  const [creativeMode, setCreativeMode] = useState(false);
  const [renderDistance, setRenderDistance] = useState(6);
  const [mouseSensitivity, setMouseSensitivity] = useState(1.0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [webglError, setWebglError] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      const engine = new VoxelEngine(canvas, {
        onHudUpdate: setStats,
        onBreakProgress: setBreakProgress,
        onInventoryChange: (inv, slot) => {
          setInventory(inv);
          setSelectedSlot(slot);
        },
        onCraftGridChange: setCraftGrid,
        onItemLabel: (label) => {
          setItemLabel(label);
          setItemLabelVisible(true);
          if (labelTimerRef.current) window.clearTimeout(labelTimerRef.current);
          labelTimerRef.current = window.setTimeout(() => {
            setItemLabelVisible(false);
          }, 2000);
        },
        onPauseChange: setIsPaused,
        onInvOpenChange: setInvOpen,
        onModeChange: setCreativeMode,
        onContextError: setWebglError,
      });
      engineRef.current = engine;

      return () => {
        if (labelTimerRef.current) window.clearTimeout(labelTimerRef.current);
        engine.destroy();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL2 não suportado neste navegador.');
    }
  }, []);

  const handleUpdateGrids = useCallback(
    (nextInv: Array<InventorySlot | null>, nextCraft: Array<InventorySlot | null>) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.inventory = nextInv;
      engine.craftGrid = nextCraft;
      engine.notifyInventoryUpdated();
    },
    []
  );

  const handleReturnHeld = useCallback((slot: InventorySlot) => {
    engineRef.current?.addToInventory(slot.id, slot.count);
  }, []);

  const handleQuickCraft = useCallback((recipe: Recipe) => {
    engineRef.current?.craftQuickRecipe(recipe);
  }, []);

  const handleTakeCreative = useCallback((id: number) => {
    engineRef.current?.takeCreativeItem(id);
  }, []);

  const countItemInInv = useCallback((id: number) => {
    return engineRef.current?.countItemInInv(id) ?? 0;
  }, []);

  const matchedRecipe = engineRef.current?.matchCraftGrid() ?? null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <canvas ref={canvasRef} className="block w-screen h-screen" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6">
          <div className="bg-[#23252c] border-2 border-[#555966] rounded-lg p-6 max-w-md text-center">
            <h2 className="text-lg font-bold text-red-400 mb-2">WebGL2 Indisponível</h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      <HudOverlay
        stats={stats}
        creativeMode={creativeMode}
        breakProgress={breakProgress}
        inventory={inventory}
        selectedSlot={selectedSlot}
        itemLabel={itemLabel}
        itemLabelVisible={itemLabelVisible}
      />

      <PauseMenu
        open={isPaused && !invOpen}
        creativeMode={creativeMode}
        renderDistance={renderDistance}
        mouseSensitivity={mouseSensitivity}
        soundEnabled={soundEnabled}
        onPlay={() => engineRef.current?.requestPlay()}
        onToggleMode={() => engineRef.current?.toggleCreativeMode()}
        onRenderDistanceChange={(dist) => {
          setRenderDistance(dist);
          engineRef.current?.setRenderDistance(dist);
        }}
        onSensitivityChange={(sens) => {
          setMouseSensitivity(sens);
          engineRef.current?.setMouseSensitivity(sens);
        }}
        onToggleSound={() => {
          const next = !Sound.enabled;
          setSoundEnabled(next);
          engineRef.current?.setSoundEnabled(next);
        }}
      />

      <InventoryModal
        open={invOpen}
        creativeMode={creativeMode}
        inventory={inventory}
        craftGrid={craftGrid}
        matchedRecipe={matchedRecipe}
        countItemInInv={countItemInInv}
        onUpdateGrids={handleUpdateGrids}
        onReturnHeld={handleReturnHeld}
        onQuickCraft={handleQuickCraft}
        onTakeCreative={handleTakeCreative}
        onClose={() => engineRef.current?.toggleInventory()}
      />
    </div>
  );
}
