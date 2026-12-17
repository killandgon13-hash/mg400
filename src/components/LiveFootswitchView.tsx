import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Radio } from 'lucide-react';
import { ConnectionState, Mg400Preset } from '../types/mg400';
import { formatSlotCode } from '../midi/mg400Catalog';

export type LiveSwitchSubMode = 'stomp' | 'patch';

interface LiveFootswitchViewProps {
  preset: Mg400Preset;
  allPresets: Mg400Preset[];
  connectionState: ConnectionState;
  onSelectPresetSlot: (slotIndex: number) => void;
  onToggleBlock: (blockIndex: number) => void;
  onExpressionChange: (value: number) => void;
  onTapTempoDelay: (bpm: number, delayCcValue: number) => void;
}

const STOMP_TYPES = ['WAH', 'CMP', 'EFX', 'AMP', 'EQ', 'MOD', 'DLY', 'RVB'] as const;

export const LiveFootswitchView: React.FC<LiveFootswitchViewProps> = ({
  preset,
  allPresets,
  connectionState,
  onSelectPresetSlot,
  onToggleBlock,
  onExpressionChange,
  onTapTempoDelay,
}) => {
  const [subMode, setSubMode] = useState<LiveSwitchSubMode>('stomp');
  const [isFullscreenStage, setIsFullscreenStage] = useState(false);
  const [expressionValue, setExpressionValue] = useState<number>(100);
  const [ctrl1Active, setCtrl1Active] = useState<boolean>(false);
  const [ctrl2Active, setCtrl2Active] = useState<boolean>(false);

  // Tap tempo state
  const [bpm, setBpm] = useState<number>(120);
  const [tapPulse, setTapPulse] = useState<boolean>(false);
  const tapTimesRef = useRef<number[]>([]);

  const currentBank = Math.floor(preset.slotIndex / 4); // 0..17 (Bank 01..18)
  const maxBank = Math.max(0, Math.ceil(Math.max(4, ...allPresets.map((p) => p.slotIndex + 1)) / 4) - 1);

  const stompBlocks = useMemo(() => {
    return STOMP_TYPES.map((type) => {
      const idx = preset.blocks.findIndex((b) => b.type === type);
      return idx >= 0 ? { index: idx, block: preset.blocks[idx] } : null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [preset.blocks]);

  const bankSlots = useMemo(() => {
    const base = currentBank * 4;
    return [0, 1, 2, 3].map((offset) => {
      const slotIdx = base + offset;
      const found = allPresets.find((p) => p.slotIndex === slotIdx);
      return {
        slotIdx,
        slotCode: formatSlotCode(slotIdx),
        letter: ['A', 'B', 'C', 'D'][offset],
        preset: found ?? null,
      };
    });
  }, [allPresets, currentBank]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2200);
    recent.push(now);
    tapTimesRef.current = recent.slice(-4);

    setTapPulse(true);
    window.setTimeout(() => setTapPulse(false), 120);

    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      const nextBpm = Math.max(40, Math.min(240, Math.round(60000 / avgMs)));
      setBpm(nextBpm);
      // Map BPM (40..240) inversely to MG-400 Delay Time CC (0..99)
      const msQuarter = 60000 / nextBpm;
      const delayCc = Math.max(0, Math.min(99, Math.round(((msQuarter - 150) / 1350) * 99)));
      onTapTempoDelay(nextBpm, delayCc);
    }
  };

  const handleStepBank = (delta: number) => {
    const nextBank = Math.max(0, Math.min(17, currentBank + delta));
    const targetSlot = nextBank * 4 + (preset.slotIndex % 4);
    const matching = allPresets.find((p) => p.slotIndex === targetSlot) ?? allPresets.find((p) => Math.floor(p.slotIndex / 4) === nextBank);
    if (matching) {
      onSelectPresetSlot(matching.slotIndex);
    }
  };

  const handleCtrlToggle = (which: 1 | 2) => {
    if (which === 1) {
      const next = !ctrl1Active;
      setCtrl1Active(next);
      // CTRL 1 toggles Boost/Drive (EFX) + Delay solo boost feel
      const efxIdx = preset.blocks.findIndex((b) => b.type === 'EFX');
      if (efxIdx >= 0) onToggleBlock(efxIdx);
    } else {
      const next = !ctrl2Active;
      setCtrl2Active(next);
      const modIdx = preset.blocks.findIndex((b) => b.type === 'MOD');
      if (modIdx >= 0) onToggleBlock(modIdx);
    }
  };

  // Keyboard shortcuts for hands-free USB footswitch / keyboard control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        handleTapTempo();
        return;
      }
      if (subMode === 'stomp') {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= stompBlocks.length) {
          e.preventDefault();
          onToggleBlock(stompBlocks[num - 1].index);
        }
      } else {
        const mapKey: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
        const offset = mapKey[e.key.toLowerCase()];
        if (offset !== undefined && bankSlots[offset]?.preset) {
          e.preventDefault();
          onSelectPresetSlot(bankSlots[offset].slotIdx);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStepBank(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStepBank(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const containerClass = isFullscreenStage
    ? 'fixed inset-0 z-50 bg-[#080A0D] p-5 md:p-8 flex flex-col justify-between overflow-y-auto'
    : 'space-y-5';

  return (
    <div className={containerClass}>
      {/* High-Contrast Stage LCD Readout & Mode Switcher */}
      <div className="bg-[#11151D] border border-[#262E3D] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div className="bg-[#080A0E] border border-[#222938] rounded-lg px-4 py-2.5 min-w-[116px]">
            <div className="text-[11px] text-slate-400">Bank / Slot</div>
            <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums leading-tight">
              {preset.slotCode}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Radio className={`w-3.5 h-3.5 ${connectionState.status === 'connected' ? 'text-emerald-400' : 'text-slate-500'}`} />
                {connectionState.status === 'connected' ? connectionState.deviceName : 'Offline / Local'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{bpm} BPM</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">EXP {Math.round((expressionValue / 127) * 100)}%</span>
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
              {preset.name}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sub-mode switcher: Stompbox vs Patch Bank */}
          <div className="flex items-center gap-1 p-1 bg-[#090B0F] border border-[#232A38] rounded-lg">
            <button
              type="button"
              onClick={() => setSubMode('stomp')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subMode === 'stomp'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Stompbox Mode
            </button>
            <button
              type="button"
              onClick={() => setSubMode('patch')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subMode === 'patch'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Patch / Bank Mode
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreenStage((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white whitespace-nowrap shrink-0"
          >
            {isFullscreenStage ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreenStage ? 'Keluar Stage' : 'Full Stage'}
          </button>
        </div>
      </div>

      {/* Main Pedalboard Deck + Expression Rocker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-9 bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-col justify-between gap-5">
          {subMode === 'stomp' ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Tap footswitch untuk bypass / aktifkan efek secara real-time</span>
                <span className="font-mono">Shortcut: tombol 1–8 · Space = Tap Tempo</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {stompBlocks.map(({ index, block }, idx) => {
                  const modelName = block.availableModels[block.selectedModelIndex] ?? '-';
                  return (
                    <button
                      key={block.type}
                      type="button"
                      onClick={() => onToggleBlock(index)}
                      className={`group relative rounded-xl border p-4 min-h-[146px] flex flex-col items-center justify-between transition-transform active:scale-95 ${
                        block.enabled
                          ? 'bg-[#1A202C] border-[#384358]'
                          : 'bg-[#0E1117] border-[#212734] opacity-75 hover:opacity-100'
                      }`}
                    >
                      {/* Top LED + Shortcut Number */}
                      <div className="w-full flex items-center justify-between">
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">FS{idx + 1}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-full transition-all"
                          style={{
                            backgroundColor: block.enabled ? block.accentColor : '#283040',
                            boxShadow: block.enabled ? `0 0 14px ${block.accentColor}` : 'none',
                          }}
                        />
                      </div>

                      {/* Stomp Title & Model */}
                      <div className="text-center my-2">
                        <div className="font-display text-xl font-bold text-white tracking-wide">
                          {block.shortLabel}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[120px]">
                          {modelName}
                        </div>
                      </div>

                      {/* Metallic Hardware Footswitch Cap */}
                      <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#94A3B8] via-[#475569] to-[#1E293B] p-[3px] shadow-md group-hover:brightness-110">
                        <div className="w-full h-full rounded-full bg-gradient-to-b from-[#CBD5E1] to-[#64748B] border border-white/30" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Patch / Bank Switching Deck */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentBank <= 0}
                    onClick={() => handleStepBank(-1)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1B202B] border border-[#2C3545] text-white hover:bg-[#232A38] disabled:opacity-35"
                  >
                    <ChevronDown className="w-4 h-4" />
                    Bank -
                  </button>
                  <span className="font-mono text-sm font-bold text-white px-2 tabular-nums">
                    BANK {String(currentBank + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    disabled={currentBank >= maxBank && allPresets.length <= 4}
                    onClick={() => handleStepBank(1)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1B202B] border border-[#2C3545] text-white hover:bg-[#232A38] disabled:opacity-35"
                  >
                    <ChevronUp className="w-4 h-4" />
                    Bank +
                  </button>
                </div>

                <span className="font-mono text-xs text-slate-400">
                  Shortcut: A / B / C / D · Panah Kiri/Kanan · Space = Tap Tempo
                </span>
              </div>

              {/* 4 Patch Footswitches (A, B, C, D) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {bankSlots.map((slot) => {
                  const isActive = slot.slotIdx === preset.slotIndex;
                  const isAvailable = slot.preset !== null;

                  return (
                    <button
                      key={slot.slotCode}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => onSelectPresetSlot(slot.slotIdx)}
                      className={`group rounded-xl border p-4 min-h-[164px] flex flex-col items-center justify-between transition-transform active:scale-95 ${
                        isActive
                          ? 'bg-[#1D2432] border-amber-400'
                          : isAvailable
                            ? 'bg-[#0E1117] border-[#242B38] hover:border-[#3A455A]'
                            : 'bg-[#0B0D12] border-[#1A1F29] opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                          {slot.slotCode}
                        </span>
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{
                            backgroundColor: isActive ? '#22C55E' : '#283040',
                            boxShadow: isActive ? '0 0 12px #22C55E' : 'none',
                          }}
                        />
                      </div>

                      <div className="text-center my-2">
                        <div className="font-display text-2xl font-bold text-white">
                          {slot.letter}
                        </div>
                        <div className="text-xs text-slate-300 truncate max-w-[130px] mt-1">
                          {slot.preset ? slot.preset.name : 'Kosong'}
                        </div>
                      </div>

                      <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#94A3B8] via-[#475569] to-[#1E293B] p-[3px] shadow-md">
                        <div className="w-full h-full rounded-full bg-gradient-to-b from-[#CBD5E1] to-[#64748B] border border-white/30" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Bottom CTRL 1, CTRL 2, & TAP TEMPO Row */}
          <div className="pt-4 border-t border-[#222836] grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleCtrlToggle(1)}
              className={`rounded-xl border px-4 py-3.5 flex items-center justify-between transition-transform active:scale-95 ${
                ctrl1Active
                  ? 'bg-[#1D2432] border-emerald-400/70'
                  : 'bg-[#0E1117] border-[#242B38] hover:border-[#364053]'
              }`}
            >
              <div className="text-left">
                <div className="text-xs font-bold text-white">CTRL 1</div>
                <div className="text-[11px] text-slate-400">Toggle Drive (EFX)</div>
              </div>
              <span
                className="w-3 h-3 rounded-full"
                style={{
                  backgroundColor: ctrl1Active ? '#22C55E' : '#283040',
                  boxShadow: ctrl1Active ? '0 0 10px #22C55E' : 'none',
                }}
              />
            </button>

            <button
              type="button"
              onClick={() => handleCtrlToggle(2)}
              className={`rounded-xl border px-4 py-3.5 flex items-center justify-between transition-transform active:scale-95 ${
                ctrl2Active
                  ? 'bg-[#1D2432] border-purple-400/70'
                  : 'bg-[#0E1117] border-[#242B38] hover:border-[#364053]'
              }`}
            >
              <div className="text-left">
                <div className="text-xs font-bold text-white">CTRL 2</div>
                <div className="text-[11px] text-slate-400">Toggle Mod (MOD)</div>
              </div>
              <span
                className="w-3 h-3 rounded-full"
                style={{
                  backgroundColor: ctrl2Active ? '#A855F7' : '#283040',
                  boxShadow: ctrl2Active ? '0 0 10px #A855F7' : 'none',
                }}
              />
            </button>

            <button
              type="button"
              onClick={handleTapTempo}
              className={`rounded-xl border px-4 py-3.5 flex items-center justify-between transition-transform active:scale-95 ${
                tapPulse
                  ? 'bg-amber-500/20 border-amber-400'
                  : 'bg-[#0E1117] border-[#242B38] hover:border-amber-400/60'
              }`}
            >
              <div className="text-left">
                <div className="text-xs font-bold text-white">TAP TEMPO</div>
                <div className="font-mono text-[11px] text-amber-300 tabular-nums">{bpm} BPM (CC#47)</div>
              </div>
              <span
                className="w-3 h-3 rounded-full transition-colors"
                style={{
                  backgroundColor: tapPulse ? '#F59E0B' : '#475569',
                  boxShadow: tapPulse ? '0 0 12px #F59E0B' : 'none',
                }}
              />
            </button>
          </div>
        </div>

        {/* Expression Pedal (EXP 1) */}
        <div className="lg:col-span-3 bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-col justify-between items-center">
          <div className="w-full flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white">EXP Pedal</div>
              <div className="font-mono text-[11px] text-slate-400">CC#127 (0–127)</div>
            </div>
            <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">
              {Math.round((expressionValue / 127) * 100)}%
            </div>
          </div>

          <div className="my-4 w-full flex-1 flex flex-col items-center justify-center bg-[#0B0D12] border border-[#202634] rounded-xl p-5">
            <div className="text-[11px] font-mono text-slate-500 mb-3">TOE (127)</div>
            <input
              type="range"
              min={0}
              max={127}
              value={expressionValue}
              aria-label="Expression Pedal"
              onChange={(e) => {
                const v = Number(e.target.value);
                setExpressionValue(v);
                onExpressionChange(v);
              }}
              className="w-full accent-amber-400 cursor-pointer h-3"
            />
            <div className="w-full flex justify-between font-mono text-[11px] text-slate-500 mt-3 tabular-nums">
              <span>HEEL (0)</span>
              <span>VAL {expressionValue}</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2">
            {[
              ['0%', 0],
              ['50%', 64],
              ['100%', 127],
            ].map(([label, val]) => (
              <button
                key={String(label)}
                type="button"
                onClick={() => {
                  const v = Number(val);
                  setExpressionValue(v);
                  onExpressionChange(v);
                }}
                className="py-1.5 text-xs font-mono rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-300 hover:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
