interface PauseMenuProps {
  open: boolean;
  creativeMode: boolean;
  renderDistance: number;
  mouseSensitivity: number;
  soundEnabled: boolean;
  onPlay: () => void;
  onToggleMode: () => void;
  onRenderDistanceChange: (dist: number) => void;
  onSensitivityChange: (sens: number) => void;
  onToggleSound: () => void;
}

export function PauseMenu({
  open,
  creativeMode,
  renderDistance,
  mouseSensitivity,
  soundEnabled,
  onPlay,
  onToggleMode,
  onRenderDistanceChange,
  onSensitivityChange,
  onToggleSound,
}: PauseMenuProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/68 backdrop-blur-[3px] flex items-center justify-center z-30">
      <div className="bg-[#23252c] border-2 border-[#555966] rounded-[10px] px-6 py-5 shadow-[0_12px_40px_rgba(0,0,0,0.8)] w-[460px] max-w-[95vw] text-center">
        <h1
          className="m-0 mb-1.5 text-[28px] font-bold text-[#7ee787] tracking-wide"
          style={{ textShadow: '2px 2px 0 #000' }}
        >
          VOXELCRAFT
        </h1>
        <div className="text-[13px] text-[#aaa] mb-4">
          Engine Voxel WebGL2 • Greedy Meshing + AO + Frustum Culling
        </div>

        <button
          onClick={onPlay}
          className="w-full bg-green-500 hover:bg-green-600 text-green-950 hover:text-white font-semibold text-base py-3 px-4 rounded-md cursor-pointer transition-colors"
        >
          Jogar / Continuar
        </button>

        <div className="text-left text-xs bg-black/30 p-3 rounded-md my-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
          <div>
            <b className="text-blue-300">W A S D</b> Mover
          </div>
          <div>
            <b className="text-blue-300">Espaço</b> Pular / Nadar
          </div>
          <div>
            <b className="text-blue-300">R</b> Correr
          </div>
          <div>
            <b className="text-blue-300">Shift</b> Agachar (não cai da borda)
          </div>
          <div>
            <b className="text-blue-300">Botão Esq.</b> Quebrar bloco
          </div>
          <div>
            <b className="text-blue-300">Botão Dir.</b> Colocar bloco
          </div>
          <div>
            <b className="text-blue-300">1-9 / Scroll</b> Trocar item
          </div>
          <div>
            <b className="text-blue-300">E</b> Inventário e Crafting
          </div>
          <div>
            <b className="text-blue-300">F</b> Voar (no modo Criativo)
          </div>
          <div>
            <b className="text-blue-300">ESC</b> Pausar / Opções
          </div>
        </div>

        <div className="flex items-center justify-between my-2.5 text-[13px] bg-white/4 px-3 py-2 rounded-md">
          <span>Modo de Jogo:</span>
          <button
            onClick={onToggleMode}
            className="bg-[#3f4451] hover:bg-[#525866] text-white font-semibold py-1.5 px-3 rounded-md cursor-pointer transition-colors text-[13px]"
          >
            {creativeMode ? 'Criativo' : 'Sobrevivência'}
          </button>
        </div>

        <div className="flex items-center justify-between my-2.5 text-[13px] bg-white/4 px-3 py-2 rounded-md">
          <span>
            Distância de Visão: <b className="font-mono-tabular">{renderDistance}</b> chunks
          </span>
          <input
            type="range"
            min={3}
            max={10}
            value={renderDistance}
            onChange={(e) => onRenderDistanceChange(Number(e.target.value))}
            className="cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between my-2.5 text-[13px] bg-white/4 px-3 py-2 rounded-md">
          <span>
            Sensibilidade do Mouse: <b className="font-mono-tabular">{mouseSensitivity.toFixed(1)}</b>
          </span>
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.1}
            value={mouseSensitivity}
            onChange={(e) => onSensitivityChange(Number(e.target.value))}
            className="cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between mt-2.5 text-[13px] bg-white/4 px-3 py-2 rounded-md">
          <span>Efeitos Sonoros:</span>
          <button
            onClick={onToggleSound}
            className="bg-[#3f4451] hover:bg-[#525866] text-white font-semibold py-1.5 px-3 rounded-md cursor-pointer transition-colors text-[13px]"
          >
            {soundEnabled ? 'Ligado' : 'Desligado'}
          </button>
        </div>
      </div>
    </div>
  );
}
