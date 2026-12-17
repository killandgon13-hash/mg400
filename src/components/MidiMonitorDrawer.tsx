import React, { useState } from 'react';
import { Download, Send, Trash2, X } from 'lucide-react';
import { MidiLogEntry } from '../types/mg400';
import { triggerFileDownload } from '../audio/wavUtils';

interface MidiMonitorDrawerProps {
  isOpen: boolean;
  logs: MidiLogEntry[];
  onClose: () => void;
  onClear: () => void;
  onSendRawHex: (hexString: string) => Promise<void>;
}

export const MidiMonitorDrawer: React.FC<MidiMonitorDrawerProps> = ({
  isOpen,
  logs,
  onClose,
  onClear,
  onSendRawHex,
}) => {
  const [hexInput, setHexInput] = useState('F0 00 11 22 66 00 00 00 00 F7');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleExport = () => {
    const content = [...logs]
      .reverse()
      .map((l) => `[${l.timestampLabel}] ${l.direction} | ${l.hex} | ${l.summary}`)
      .join('\n');
    const blob = new Blob([content || 'No MIDI logs captured yet.\n'], { type: 'text/plain;charset=utf-8' });
    triggerFileDownload(blob, `mg400_midi_log_${Date.now()}.txt`);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await onSendRawHex(hexInput);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim HEX MIDI');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-[#11141B] border-l border-[#242B38] h-full flex flex-col">
        <div className="px-5 py-4 border-b border-[#222836] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">SysEx / MIDI Monitor</h2>
            <p className="text-xs text-slate-400">
              Log real-time HEX TX/RX untuk reverse engineering parameter NUX MG-400
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Log
            </button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Bersihkan log"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup monitor"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Manual HEX Injector for Reverse Engineering */}
        <form onSubmit={handleSend} className="p-4 border-b border-[#222836] space-y-2 bg-[#141820]">
          <label htmlFor="sysex-hex-input" className="block text-xs font-medium text-slate-300">
            Kirim Frame HEX Manual (SysEx / CC / PC)
          </label>
          <div className="flex gap-2">
            <input
              id="sysex-hex-input"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              placeholder="F0 00 11 22 66 00 00 00 00 F7"
              className="flex-1 bg-[#0C0E12] border border-[#283040] rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Kirim TX
            </button>
          </div>
          {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
        </form>

        {/* Log List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#1C212D] font-mono text-xs">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              Belum ada lalu lintas MIDI. Hubungkan USB OTG atau aktifkan Simulasi Mock, lalu ubah parameter blok.
            </div>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="px-4 py-2.5 flex items-start gap-3 hover:bg-[#161B24]">
                <span className="text-slate-500 shrink-0 tabular-nums">{entry.timestampLabel}</span>
                <span
                  className={`font-bold shrink-0 w-6 ${
                    entry.direction === 'TX' ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {entry.direction}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-slate-200 break-all">{entry.hex}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{entry.summary}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
