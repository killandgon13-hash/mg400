import React from 'react';
import { Power, RotateCcw, X } from 'lucide-react';
import { SignalBlockState } from '../types/mg400';
import { RotaryKnob } from './RotaryKnob';

interface BlockEditorSheetProps {
  block: SignalBlockState;
  onClose: () => void;
  onToggleEnabled: () => void;
  onSelectModel: (modelIndex: number) => void;
  onChangeParameter: (paramId: string, value: number) => void;
  onResetDefault: () => void;
}

export const BlockEditorSheet: React.FC<BlockEditorSheetProps> = ({
  block,
  onClose,
  onToggleEnabled,
  onSelectModel,
  onChangeParameter,
  onResetDefault,
}) => {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-4xl bg-[#141820] border-t border-x border-[#283040] rounded-t-2xl shadow-2xl px-6 py-5 transition-transform duration-200">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#222836]">
          <div className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: block.enabled ? block.accentColor : '#334155',
                boxShadow: block.enabled ? `0 0 10px ${block.accentColor}` : 'none',
              }}
            />
            <div>
              <h3 className="text-base font-semibold text-white">{block.displayName}</h3>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                Block ID 0x{block.blockIdByte.toString(16).toUpperCase().padStart(2, '0')} · Model CC#{block.modelCc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleEnabled}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                block.enabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#1B202B] border-[#2B3343] text-slate-400 hover:text-white'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {block.enabled ? 'Aktif' : 'Bypass'}
            </button>

            <button
              type="button"
              onClick={onResetDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2B3343] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup editor blok"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4">
            <label htmlFor="block-model-select" className="block text-xs font-medium text-slate-400 mb-1.5">
              Model Amp / Efek
            </label>
            <select
              id="block-model-select"
              value={block.selectedModelIndex}
              onChange={(e) => onSelectModel(Number(e.target.value))}
              className="w-full bg-[#0C0E12] border border-[#283040] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              {block.availableModels.map((modelName, idx) => (
                <option key={modelName} value={idx}>
                  {modelName}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500">
              Drag knob ke atas/bawah atau gunakan tombol panah keyboard. Double-click knob untuk reset nilai.
            </p>
          </div>

          <div className="md:col-span-8 flex flex-wrap items-center justify-start md:justify-end gap-6">
            {block.parameters.map((param) => (
              <RotaryKnob
                key={param.id}
                label={param.label}
                value={param.value}
                min={param.min}
                max={param.max}
                defaultValue={param.defaultValue}
                accentColor={block.accentColor}
                midiCc={param.midiCc}
                onChange={(val) => onChangeParameter(param.id, val)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
