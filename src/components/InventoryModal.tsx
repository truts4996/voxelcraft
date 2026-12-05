import React, { useEffect, useState } from 'react';
import { ITEMS_DEF, RECIPES } from '../game/registry';
import { Sound } from '../game/sound';
import { BLOCK, InventorySlot, Recipe } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface InventoryModalProps {
  open: boolean;
  creativeMode: boolean;
  inventory: Array<InventorySlot | null>;
  craftGrid: Array<InventorySlot | null>;
  matchedRecipe: Recipe | null;
  countItemInInv: (id: number) => number;
  onUpdateGrids: (
    nextInv: Array<InventorySlot | null>,
    nextCraft: Array<InventorySlot | null>
  ) => void;
  onReturnHeld: (slot: InventorySlot) => void;
  onQuickCraft: (recipe: Recipe) => void;
  onTakeCreative: (id: number) => void;
  onClose: () => void;
}

export function InventoryModal({
  open,
  creativeMode,
  inventory,
  craftGrid,
  matchedRecipe,
  countItemInInv,
  onUpdateGrids,
  onReturnHeld,
  onQuickCraft,
  onTakeCreative,
  onClose,
}: InventoryModalProps) {
  const [heldCursor, setHeldCursor] = useState<InventorySlot | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: -100, y: -100 });

  useEffect(() => {
    if (!open) {
      if (heldCursor) {
        onReturnHeld(heldCursor);
        setHeldCursor(null);
      }
      return;
    }

    const onMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [open, heldCursor, onReturnHeld]);

  if (!open) return null;

  const handleSlotMouseDown = (
    target: 'inv' | 'craft',
    idx: number,
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    setCursorPos({ x: e.clientX, y: e.clientY });

    const nextInv = inventory.map((s) => (s ? { ...s } : null));
    const nextCraft = craftGrid.map((s) => (s ? { ...s } : null));
    const arr = target === 'inv' ? nextInv : nextCraft;
    const cur = arr[idx];
    const right = e.button === 2;
    let nextHeld = heldCursor ? { ...heldCursor } : null;

    if (!nextHeld) {
      if (!cur) return;
      if (right && cur.count > 1) {
        const half = Math.ceil(cur.count / 2);
        nextHeld = { id: cur.id, count: half };
        cur.count -= half;
      } else {
        nextHeld = cur;
        arr[idx] = null;
      }
    } else {
      if (!cur) {
        if (right) {
          arr[idx] = { id: nextHeld.id, count: 1 };
          nextHeld.count--;
          if (nextHeld.count <= 0) nextHeld = null;
        } else {
          arr[idx] = nextHeld;
          nextHeld = null;
        }
      } else if (cur.id === nextHeld.id && (ITEMS_DEF[cur.id]?.maxStack || 64) > 1) {
        const maxS = ITEMS_DEF[cur.id]?.maxStack || 64;
        const add = right ? 1 : Math.min(nextHeld.count, maxS - cur.count);
        if (cur.count + add <= maxS) {
          cur.count += add;
          nextHeld.count -= add;
          if (nextHeld.count <= 0) nextHeld = null;
        }
      } else {
        arr[idx] = nextHeld;
        nextHeld = cur;
      }
    }

    setHeldCursor(nextHeld);
    onUpdateGrids(nextInv, nextCraft);
  };

  const handleResultMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setCursorPos({ x: e.clientX, y: e.clientY });
    if (!matchedRecipe) return;
    const maxS = ITEMS_DEF[matchedRecipe.out]?.maxStack || 64;
    if (
      heldCursor &&
      (heldCursor.id !== matchedRecipe.out || heldCursor.count + matchedRecipe.count > maxS)
    ) {
      return;
    }

    const nextCraft = craftGrid.map((s) => {
      if (!s) return null;
      const rem = s.count - 1;
      return rem > 0 ? { id: s.id, count: rem } : null;
    });

    if (!heldCursor) {
      setHeldCursor({ id: matchedRecipe.out, count: matchedRecipe.count });
    } else {
      setHeldCursor({ id: heldCursor.id, count: heldCursor.count + matchedRecipe.count });
    }
    Sound.craft();
    onUpdateGrids(inventory, nextCraft);
  };

  const renderSlot = (
    slot: InventorySlot | null,
    key: number,
    target: 'inv' | 'craft',
    idx: number
  ) => {
    const isBlock = slot ? ITEMS_DEF[slot.id]?.block : false;
    return (
      <div
        key={key}
        onMouseDown={(e) => handleSlotMouseDown(target, idx, e)}
        onContextMenu={(e) => e.preventDefault()}
        className="w-[46px] h-[46px] bg-[#17181d] border-2 border-[#3c404b] hover:border-slate-400 hover:bg-[#2c303a] rounded relative flex items-center justify-center cursor-pointer"
      >
        {slot && <ItemIcon itemId={slot.id} size={32} />}
        {slot && slot.count > 1 && (
          <span
            className="absolute bottom-[1px] right-[3px] text-[11px] font-bold text-white pointer-events-none"
            style={{ textShadow: '1px 1px 0 #000, -1px -1px 0 #000' }}
          >
            {creativeMode && isBlock ? '∞' : slot.count}
          </span>
        )}
      </div>
    );
  };

  const creativeCatalog = Object.entries(ITEMS_DEF)
    .map(([idStr, def]) => ({ id: Number(idStr), def }))
    .filter(({ id }) => id !== BLOCK.WATER && id !== BLOCK.BEDROCK);

  return (
    <>
      <div className="fixed inset-0 bg-black/68 backdrop-blur-[3px] flex items-center justify-center z-30">
        <div className="bg-[#23252c] border-2 border-[#555966] rounded-[10px] px-6 py-5 shadow-[0_12px_40px_rgba(0,0,0,0.8)] max-w-[95vw]">
          <div className="flex justify-between items-center mb-3">
            <h2 className="m-0 text-lg font-bold text-blue-300">
              Inventário &amp; Fabricação (Crafting)
            </h2>
            <button
              onClick={onClose}
              className="bg-[#3f4451] hover:bg-[#525866] text-white font-semibold py-1.5 px-3 rounded-md text-xs cursor-pointer transition-colors"
            >
              Fechar [E]
            </button>
          </div>

          <div className="flex gap-5 items-start flex-wrap">
            <div>
              <div className="text-[13px] font-bold text-slate-300 mb-2 uppercase tracking-wide">
                Grade de Fabricação (3x3)
              </div>
              <div className="flex items-center gap-3 mb-3.5">
                <div className="grid grid-cols-3 gap-1">
                  {Array.from({ length: 9 }).map((_, i) =>
                    renderSlot(craftGrid[i], i, 'craft', i)
                  )}
                </div>
                <div className="text-[22px] text-slate-400">➔</div>
                <div
                  onMouseDown={handleResultMouseDown}
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-[46px] h-[46px] bg-[#262216] border-2 border-yellow-500 hover:bg-[#332e1e] rounded relative flex items-center justify-center cursor-pointer"
                >
                  {matchedRecipe && <ItemIcon itemId={matchedRecipe.out} size={32} />}
                  {matchedRecipe && matchedRecipe.count > 1 && (
                    <span
                      className="absolute bottom-[1px] right-[3px] text-[11px] font-bold text-white pointer-events-none"
                      style={{ textShadow: '1px 1px 0 #000, -1px -1px 0 #000' }}
                    >
                      {matchedRecipe.count}
                    </span>
                  )}
                </div>
                {creativeMode && (
                  <div className="text-[11px] text-slate-400 max-w-[130px]">
                    Modo Criativo: clique nas receitas ou pegue qualquer bloco!
                  </div>
                )}
              </div>

              <div className="text-[13px] font-bold text-slate-300 mb-2 uppercase tracking-wide">
                Mochila
              </div>
              <div className="grid grid-cols-9 gap-1 mb-2.5">
                {Array.from({ length: 27 }).map((_, i) =>
                  renderSlot(inventory[i + 9], i + 9, 'inv', i + 9)
                )}
              </div>

              <div className="text-[13px] font-bold text-slate-300 mb-2 uppercase tracking-wide">
                Barra Rápida
              </div>
              <div className="grid grid-cols-9 gap-1">
                {Array.from({ length: 9 }).map((_, i) => renderSlot(inventory[i], i, 'inv', i))}
              </div>
            </div>

            <div>
              <div className="text-[13px] font-bold text-slate-300 mb-2 uppercase tracking-wide">
                {creativeMode ? 'Catálogo Criativo (Clique)' : 'Receitas Rápidas (Clique)'}
              </div>
              <div className="w-[250px] max-h-[360px] overflow-y-auto bg-[#181a20] border border-[#3c404b] rounded-md p-2">
                {creativeMode
                  ? creativeCatalog.map(({ id, def }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onTakeCreative(id)}
                        className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-[5px] cursor-pointer mb-1 text-xs border border-green-500/45 bg-green-500/8 hover:bg-green-500/18 transition-colors"
                      >
                        <ItemIcon itemId={id} size={24} />
                        <div className="flex-1 min-w-0">
                          <div className="truncate">{def.name}</div>
                          <div className="text-[10px] text-slate-400">Clique para pegar</div>
                        </div>
                      </button>
                    ))
                  : RECIPES.map((rec, idx) => {
                      const can = rec.req.every(([id, q]) => countItemInInv(id) >= q);
                      const reqStr = rec.req
                        .map(([id, q]) => `${q}x ${ITEMS_DEF[id].name.split(' ')[0]}`)
                        .join(', ');
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => can && onQuickCraft(rec)}
                          className={`w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-[5px] cursor-pointer mb-1 text-xs border transition-colors ${
                            can
                              ? 'border-green-500/45 bg-green-500/8 hover:bg-green-500/18'
                              : 'border-transparent bg-white/3 hover:bg-white/9 hover:border-slate-600'
                          }`}
                        >
                          <ItemIcon itemId={rec.out} size={24} />
                          <div className="flex-1 min-w-0">
                            <div className="truncate">
                              <b>{rec.count}x</b> {ITEMS_DEF[rec.out].name}
                            </div>
                            <div className="text-[10px] text-slate-400">{reqStr}</div>
                          </div>
                        </button>
                      );
                    })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {heldCursor && (
        <div
          className="fixed pointer-events-none z-100 -translate-x-1/2 -translate-y-1/2"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <ItemIcon itemId={heldCursor.id} size={36} />
          {heldCursor.count > 1 && (
            <span
              className="absolute -bottom-0.5 -right-0.5 text-xs font-bold text-white"
              style={{ textShadow: '1px 1px 0 #000' }}
            >
              {heldCursor.count}
            </span>
          )}
        </div>
      )}
    </>
  );
}
