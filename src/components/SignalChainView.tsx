import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Power,
  Save,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react';
import { ConnectionState, IrCabinetFile, Mg400Preset, SignalBlockState } from '../types/mg400';
import { BlockEditorSheet } from './BlockEditorSheet';
import { LiveFootswitchView } from './LiveFootswitchView';

interface SignalChainViewProps {
  preset: Mg400Preset;
  allPresets: Mg400Preset[];
  irFiles: IrCabinetFile[];
  connectionState: ConnectionState;
  onSelectPresetSlot: (slotIndex: number) => void;
  onSaveCurrentPreset: () => void;
  onToggleBlock: (index: number) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onSelectModel: (blockIndex: number, modelIndex: number) => void;
  onChangeParameter: (blockIndex: number, paramId: string, value: number) => void;
  onResetBlock: (blockIndex: number) => void;
  onOpenMonitor: () => void;
  onConnectMock: () => void;
  onSendInquiry: () => void;
  onExpressionChange: (value: number) => void;
  onTapTempoDelay: (bpm: number, delayCcValue: number) => void;
}

export const SignalChainView: React.FC<SignalChainViewProps> = ({
  preset,
  allPresets,
  irFiles,
  connectionState,
  onSelectPresetSlot,
  onSaveCurrentPreset,
  onToggleBlock,
  onMoveBlock,
  onSelectModel,
  onChangeParameter,
  onResetBlock,
  onOpenMonitor,
  onConnectMock,
  onSendInquiry,
  onExpressionChange,
  onTapTempoDelay,
}) => {
  const [pedalboardMode, setPedalboardMode] = useState<'edit' | 'live'>('edit');
  const [selectedBlockIndex, setSelectedBlockIndex] = useState<number>(3); // Default highlight AMP
  const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);

  const activeBlock: SignalBlockState | undefined = preset.blocks[selectedBlockIndex];
  const assignedIr = irFiles.find((ir) => ir.id === preset.irFileId);

  return (
    <div className="space-y-6 pb-28">
      {/* Patch Header & Hardware Toolbar */}
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>{pedalboardMode === 'live' ? 'Live Footswitch Mode' : 'Signal Chain Editor'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Slot {preset.slotCode}</span>
            <span aria-hidden="true">·</span>
            <span>
              {connectionState.status === 'connected'
                ? `Terhubung: ${connectionState.deviceName}`
                : connectionState.status === 'connecting'
                  ? `Menghubungkan ${connectionState.deviceName}`
                  : 'Mode Offline (Gunakan Mock atau Hubungkan USB)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">{preset.name}</h1>
            {assignedIr && (
              <span className="text-xs font-mono text-amber-300">IR: {assignedIr.name}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mode Toggle: Edit Chain vs Live Footswitch */}
          <div className="flex items-center gap-1 p-1 bg-[#0C0E12] border border-[#283040] rounded-lg">
            <button
              type="button"
              onClick={() => setPedalboardMode('edit')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                pedalboardMode === 'edit'
                  ? 'bg-[#1F2735] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Edit Chain
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSheetOpen(false);
                setPedalboardMode('live');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                pedalboardMode === 'live'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live Footswitch
            </button>
          </div>

          <select
            aria-label="Pilih Slot Preset"
            value={preset.slotIndex}
            onChange={(e) => onSelectPresetSlot(Number(e.target.value))}
            className="bg-[#0C0E12] border border-[#283040] rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
          >
            {allPresets.map((p) => (
              <option key={p.slotIndex} value={p.slotIndex}>
                {p.slotCode} — {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSaveCurrentPreset}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Patch
          </button>

          {connectionState.status !== 'connected' ? (
            <button
              type="button"
              onClick={onConnectMock}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi Mock MG-400
            </button>
          ) : (
            <button
              type="button"
              onClick={onSendInquiry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sync Inquiry
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMonitor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-sky-300 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Terminal className="w-3.5 h-3.5" />
            SysEx / MIDI Monitor
          </button>
        </div>
      </div>

      {pedalboardMode === 'live' ? (
        <LiveFootswitchView
          preset={preset}
          allPresets={allPresets}
          connectionState={connectionState}
          onSelectPresetSlot={onSelectPresetSlot}
          onToggleBlock={onToggleBlock}
          onExpressionChange={onExpressionChange}
          onTapTempoDelay={onTapTempoDelay}
        />
      ) : (
        <>

      {/* Interactive 10-Block Pedalboard Chain */}
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200">
            Urutan Blok Signal Chain (Klik blok untuk membuka kontrol parameter)
          </h2>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {preset.blocks.filter((b) => b.enabled).length} / {preset.blocks.length} blok aktif
          </span>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-3">
          {preset.blocks.map((block, index) => {
            const isSelected = index === selectedBlockIndex;
            const modelName = block.availableModels[block.selectedModelIndex] ?? '-';

            return (
              <React.Fragment key={block.type}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedBlockIndex(index);
                    setIsSheetOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBlockIndex(index);
                      setIsSheetOpen(true);
                    }
                  }}
                  className={`w-[126px] shrink-0 rounded-xl border p-3 flex flex-col justify-between transition-all duration-150 cursor-pointer select-none ${
                    isSelected
                      ? 'bg-[#1B212E] border-amber-400/80'
                      : 'bg-[#0F131A] border-[#242B38] hover:border-[#364053]'
                  }`}
                >
                  {/* Top LED + Power Bypass */}
                  <div className="flex items-center justify-between">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: block.enabled ? block.accentColor : '#334155',
                        boxShadow: block.enabled ? `0 0 8px ${block.accentColor}` : 'none',
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`Bypass ${block.shortLabel}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleBlock(index);
                      }}
                      className={`p-1.5 rounded-md transition-colors ${
                        block.enabled
                          ? 'text-slate-200 hover:bg-white/10'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Stomp Label & Model */}
                  <div className="my-4 text-center">
                    <div
                      className={`font-display text-lg font-bold tracking-wide ${
                        block.enabled ? 'text-white' : 'text-slate-500'
                      }`}
                    >
                      {block.shortLabel}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400 truncate" title={modelName}>
                      {modelName}
                    </div>
                  </div>

                  {/* Reorder Arrows */}
                  <div className="flex items-center justify-between pt-2 border-t border-[#1F2532]">
                    <button
                      type="button"
                      disabled={index === 0}
                      aria-label={`Geser ${block.shortLabel} ke kiri`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveBlock(index, index - 1);
                        if (selectedBlockIndex === index) setSelectedBlockIndex(index - 1);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-25 disabled:pointer-events-none"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <SlidersHorizontal className="w-3 h-3 text-slate-500" />
                    <button
                      type="button"
                      disabled={index === preset.blocks.length - 1}
                      aria-label={`Geser ${block.shortLabel} ke kanan`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveBlock(index, index + 1);
                        if (selectedBlockIndex === index) setSelectedBlockIndex(index + 1);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-25 disabled:pointer-events-none"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {index < preset.blocks.length - 1 && (
                  <div className="flex items-center text-slate-600 shrink-0" aria-hidden="true">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Quick Inline Parameter Overview for Selected Block */}
      {activeBlock && (
        <div className="bg-[#141820] border border-[#232936] rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {activeBlock.displayName} — {activeBlock.availableModels[activeBlock.selectedModelIndex]}
              </h3>
              <p className="text-xs text-slate-400">
                Parameter aktif dikirim otomatis via MIDI CC / SysEx saat digeser.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsSheetOpen(true)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-white hover:bg-[#232A38] transition-colors whitespace-nowrap shrink-0"
            >
              Buka Knob & Model Editor
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {activeBlock.parameters.map((param) => (
              <div
                key={param.id}
                className="bg-[#0C0E12] border border-[#222836] rounded-lg p-3 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{param.label}</span>
                  <span className="font-mono text-[10px] text-slate-500">CC#{param.midiCc}</span>
                </div>
                <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
                  {param.value}
                </div>
                <input
                  type="range"
                  min={param.min}
                  max={param.max}
                  value={param.value}
                  aria-label={param.label}
                  onChange={(e) => onChangeParameter(selectedBlockIndex, param.id, Number(e.target.value))}
                  className="mt-2 w-full accent-amber-400 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {isSheetOpen && activeBlock && (
        <BlockEditorSheet
          block={activeBlock}
          onClose={() => setIsSheetOpen(false)}
          onToggleEnabled={() => onToggleBlock(selectedBlockIndex)}
          onSelectModel={(mIdx) => onSelectModel(selectedBlockIndex, mIdx)}
          onChangeParameter={(pid, v) => onChangeParameter(selectedBlockIndex, pid, v)}
          onResetDefault={() => onResetBlock(selectedBlockIndex)}
        />
      )}
        </>
      )}
    </div>
  );
};
