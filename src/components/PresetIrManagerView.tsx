import React, { useRef, useState } from 'react';
import { Check, Copy, Download, Edit3, FileAudio, Trash2, Upload } from 'lucide-react';
import { IrCabinetFile, Mg400Preset } from '../types/mg400';
import { parseWavHeader, triggerFileDownload } from '../audio/wavUtils';
import { formatSlotCode } from '../midi/mg400Catalog';

interface PresetIrManagerViewProps {
  presets: Mg400Preset[];
  activeSlotIndex: number;
  irFiles: IrCabinetFile[];
  onLoadPreset: (slotIndex: number) => void;
  onRenamePreset: (slotIndex: number, newName: string) => void;
  onCopyPreset: (source: Mg400Preset, targetSlot: number, newName: string) => void;
  onImportPresetsBackup: (imported: Mg400Preset[]) => void;
  onAddIrFile: (ir: IrCabinetFile) => void;
  onDeleteIrFile: (id: string) => void;
  onAssignIrToCurrentPreset: (irId: string) => void;
}

export const PresetIrManagerView: React.FC<PresetIrManagerViewProps> = ({
  presets,
  activeSlotIndex,
  irFiles,
  onLoadPreset,
  onRenamePreset,
  onCopyPreset,
  onImportPresetsBackup,
  onAddIrFile,
  onDeleteIrFile,
  onAssignIrToCurrentPreset,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const irInputRef = useRef<HTMLInputElement | null>(null);

  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');
  const [copySource, setCopySource] = useState<Mg400Preset | null>(null);
  const [copyTargetSlot, setCopyTargetSlot] = useState<number>(3);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activePreset = presets.find((p) => p.slotIndex === activeSlotIndex);

  const handleExportBackup = () => {
    const json = JSON.stringify(presets, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    triggerFileDownload(blob, `mg400_presets_backup_${Date.now()}.json`);
    setStatusMessage(`Berhasil mengekspor ${presets.length} preset ke JSON.`);
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Mg400Preset[];
      if (!Array.isArray(parsed) || parsed.length === 0 || !parsed[0].blocks) {
        throw new Error('Format JSON preset tidak valid.');
      }
      onImportPresetsBackup(parsed);
      setStatusMessage(`Berhasil me-restore ${parsed.length} preset dari ${file.name}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal membaca file backup.');
    }
    e.target.value = '';
  };

  const handleImportIrWav = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const header = parseWavHeader(buf);
      if (!header.isValidRiff) {
        throw new Error('File bukan format RIFF WAV yang valid.');
      }
      const ir: IrCabinetFile = {
        id: `ir-${Date.now()}`,
        name: file.name.replace(/\.wav$/i, ''),
        sampleRate: header.sampleRate,
        channels: header.channels,
        bitDepth: header.bitDepth,
        numFrames: Math.min(header.numFrames, 512),
        isValidMono: header.channels === 1,
        importedAtMs: Date.now(),
      };
      onAddIrFile(ir);
      setStatusMessage(
        header.channels === 1
          ? `IR "${ir.name}" berhasil dimuat (${header.sampleRate} Hz, ${ir.numFrames} samples).`
          : `IR "${ir.name}" dimuat, tetapi terdeteksi ${header.channels} channel (MG-400 membutuhkan Mono WAV).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal memproses file IR.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header & JSON Backup/Restore Controls */}
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Preset Manager & IR Cabinet (.wav)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Tersimpan lokal di browser · Backup & Restore JSON · Validasi Impulse Response Mono 512-sample
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBackupFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore JSON
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-[#171D28] border border-[#2C3548] rounded-lg px-4 py-2.5 text-xs text-slate-200 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Preset Slots Table */}
        <div className="lg:col-span-7 bg-[#141820] border border-[#232936] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#222836] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Daftar Slot Patch MG-400</h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums">{presets.length} patch tersimpan</span>
          </div>

          <div className="divide-y divide-[#1E2430]">
            {presets.map((p) => {
              const isCurrent = p.slotIndex === activeSlotIndex;
              const isEditing = editingSlot === p.slotIndex;

              return (
                <div
                  key={p.slotIndex}
                  className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-[#1A2130]' : 'hover:bg-[#171C26]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono text-xs font-bold text-amber-400 w-9 shrink-0 tabular-nums">
                      {p.slotCode}
                    </span>

                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="bg-[#0C0E12] border border-amber-400 rounded px-2.5 py-1 text-sm text-white w-full max-w-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (renameText.trim()) {
                              onRenamePreset(p.slotIndex, renameText.trim());
                            }
                            setEditingSlot(null);
                          }}
                          className="p-1.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLoadPreset(p.slotIndex)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-sm font-medium text-white truncate">{p.name}</div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {p.blocks.filter((b) => b.enabled).length} blok aktif ·{' '}
                          {new Date(p.updatedAtMs).toLocaleTimeString()}
                        </div>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadPreset(p.slotIndex)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        isCurrent
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-[#1B202B] text-slate-300 hover:text-white'
                      }`}
                    >
                      {isCurrent ? 'Aktif' : 'Muat'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Rename ${p.name}`}
                      onClick={() => {
                        setEditingSlot(p.slotIndex);
                        setRenameText(p.name);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy ${p.name}`}
                      onClick={() => {
                        setCopySource(p);
                        const nextFree = Math.min(71, Math.max(...presets.map((x) => x.slotIndex)) + 1);
                        setCopyTargetSlot(nextFree);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {copySource && (
            <div className="p-4 border-t border-[#222836] bg-[#10131A] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                Salin <span className="font-semibold text-white">{copySource.name}</span> ke slot indeks:
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={copyTargetSlot}
                  onChange={(e) => setCopyTargetSlot(Number(e.target.value))}
                  className="bg-[#0C0E12] border border-[#283040] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                >
                  {Array.from({ length: 72 }, (_, i) => (
                    <option key={i} value={i}>
                      {formatSlotCode(i)} (Slot {i + 1})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    onCopyPreset(copySource, copyTargetSlot, `${copySource.name} Copy`);
                    setCopySource(null);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400"
                >
                  Salin
                </button>
                <button
                  type="button"
                  onClick={() => setCopySource(null)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Cabinet IR (.wav) Manager */}
        <div className="lg:col-span-5 bg-[#141820] border border-[#232936] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#222836] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Manajemen File IR (.wav)</h2>
              <p className="text-xs text-slate-400">Cabinet Impulse Response</p>
            </div>
            <input
              ref={irInputRef}
              type="file"
              accept=".wav,audio/wav"
              onChange={handleImportIrWav}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => irInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1B202B] border border-[#2C3545] text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
            >
              <FileAudio className="w-3.5 h-3.5" />
              Import IR .wav
            </button>
          </div>

          <div className="divide-y divide-[#1E2430] flex-1">
            {irFiles.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada User IR yang diimpor. Klik &quot;Import IR .wav&quot; untuk memvalidasi header WAV & memasangnya ke slot IR patch aktif.
              </div>
            ) : (
              irFiles.map((ir) => {
                const isAssigned = activePreset?.irFileId === ir.id;
                return (
                  <div key={ir.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{ir.name}</div>
                      <div className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                        {(ir.sampleRate / 1000).toFixed(1)} kHz · {ir.bitDepth}-bit ·{' '}
                        {ir.isValidMono ? 'Mono Valid' : `${ir.channels} Ch (Perlu Mono)`} · {ir.numFrames} smp
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAssignIrToCurrentPreset(ir.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                          isAssigned
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#1B202B] text-slate-200 hover:text-white'
                        }`}
                      >
                        {isAssigned ? 'Terpasang' : 'Pakai IR'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteIrFile(ir.id)}
                        aria-label={`Hapus ${ir.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
