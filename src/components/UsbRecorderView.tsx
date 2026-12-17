import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Mic,
  Play,
  RefreshCw,
  Scissors,
  Square,
  Trash2,
} from 'lucide-react';
import { AudioInputDeviceOption, UsbRecorderEngine } from '../audio/usbRecorderEngine';
import { encodeStereoWav, triggerFileDownload } from '../audio/wavUtils';
import { AudioMeterSnapshot, RecordingTake, UsbRecordingMode } from '../types/mg400';

interface UsbRecorderViewProps {
  takes: RecordingTake[];
  hasStemsLoaded: boolean;
  onSetUsbRoutingMode: (mode: UsbRecordingMode) => void;
  onStartOverdubBacking: () => void;
  onStopOverdubBacking: () => void;
  onAddTake: (take: RecordingTake) => void;
  onRenameTake: (id: string, title: string) => void;
  onUpdateTakeTrim: (id: string, startMs: number, endMs: number) => void;
  onDeleteTake: (id: string) => void;
}

export const UsbRecorderView: React.FC<UsbRecorderViewProps> = ({
  takes,
  hasStemsLoaded,
  onSetUsbRoutingMode,
  onStartOverdubBacking,
  onStopOverdubBacking,
  onAddTake,
  onRenameTake,
  onUpdateTakeTrim,
  onDeleteTake,
}) => {
  const recorderRef = useRef(new UsbRecorderEngine());
  const [devices, setDevices] = useState<AudioInputDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [mode, setMode] = useState<UsbRecordingMode>('WET_STEREO');
  const [sampleRate, setSampleRate] = useState<44100 | 48000>(48000);
  const [bitDepth, setBitDepth] = useState<16 | 24>(24);
  const [latencyOffsetMs, setLatencyOffsetMs] = useState<number>(18);
  const [overdubEnabled, setOverdubEnabled] = useState<boolean>(false);

  const [isRecording, setIsRecording] = useState(false);
  const [meter, setMeter] = useState<AudioMeterSnapshot>({ peakDbfs: -96, rmsDbfs: -96, isClipping: false });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [trimTakeId, setTrimTakeId] = useState<string | null>(null);

  const refreshDevices = async () => {
    const list = await recorderRef.current.listAudioInputs();
    setDevices(list);
    const usb = list.find((d) => d.isUsbCandidate);
    if (usb) setSelectedDeviceId(usb.deviceId);
    else if (list[0]) setSelectedDeviceId(list[0].deviceId);
  };

  useEffect(() => {
    void refreshDevices();
  }, []);

  const handleStart = async () => {
    setErrorMsg(null);
    try {
      onSetUsbRoutingMode(mode);
      await recorderRef.current.startRecording({
        deviceId: selectedDeviceId || undefined,
        sampleRate,
        latencyOffsetMs: overdubEnabled ? latencyOffsetMs : 0,
        onMeter: setMeter,
      });
      await refreshDevices();
      if (overdubEnabled && hasStemsLoaded) {
        onStartOverdubBacking();
      }
      setIsRecording(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Izin mikrofon/USB audio diperlukan untuk merekam.'
      );
    }
  };

  const handleStop = async () => {
    if (overdubEnabled) {
      onStopOverdubBacking();
    }
    const takeTitle = `MG400 Take ${takes.length + 1} (${mode === 'WET_STEREO' ? 'Wet' : 'Dry/Wet'})`;
    const take = await recorderRef.current.stopRecording(takeTitle, mode, bitDepth);
    setIsRecording(false);
    setMeter({ peakDbfs: -96, rmsDbfs: -96, isClipping: false });
    if (take) {
      onAddTake(take);
    }
  };

  const handleExportTakeWav = (take: RecordingTake, targetBitDepth: 16 | 24) => {
    const startFrame = Math.floor((take.trimStartMs / 1000) * take.sampleRate);
    const endFrame = Math.min(
      take.pcmLeft.length,
      Math.floor((take.trimEndMs / 1000) * take.sampleRate)
    );
    const slicedL = take.pcmLeft.slice(startFrame, Math.max(startFrame + 1, endFrame));
    const slicedR = take.pcmRight.slice(startFrame, Math.max(startFrame + 1, endFrame));
    const blob = encodeStereoWav(slicedL, slicedR, take.sampleRate, targetBitDepth);
    const safeName = take.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
    triggerFileDownload(blob, `${safeName}_${take.sampleRate}Hz_${targetBitDepth}bit.wav`);
  };

  const meterPercent = Math.max(0, Math.min(100, ((meter.peakDbfs + 60) / 60) * 100));
  const rmsPercent = Math.max(0, Math.min(100, ((meter.rmsDbfs + 60) / 60) * 100));

  return (
    <div className="space-y-6">
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">USB Audio Recorder & Take Manager</h1>
          <p className="text-xs text-slate-400 mt-1">
            Tangkap audio stereo dari MG-400 USB Audio Interface · Overdub Backing Track · Kompensasi Latensi · Export WAV 16/24-bit
          </p>
        </div>
        <button
          type="button"
          onClick={refreshDevices}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Pindai USB Audio
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-lg px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recorder Control Panel & Live dBFS Meter */}
        <div className="lg:col-span-5 bg-[#141820] border border-[#232936] rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <div>
              <label htmlFor="usb-audio-input" className="block text-xs text-slate-400 mb-1">
                Perangkat Input Audio (USB OTG / Interface)
              </label>
              <select
                id="usb-audio-input"
                value={selectedDeviceId}
                disabled={isRecording}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="w-full bg-[#0C0E12] border border-[#283040] rounded-lg px-3 py-2 text-xs text-white"
              >
                {devices.length === 0 && <option value="">Default Audio Input</option>}
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.isUsbCandidate ? `[USB] ${d.label}` : d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Mode Routing MG-400</label>
                <select
                  value={mode}
                  disabled={isRecording}
                  onChange={(e) => setMode(e.target.value as UsbRecordingMode)}
                  className="w-full bg-[#0C0E12] border border-[#283040] rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="WET_STEREO">Wet Stereo (Normal)</option>
                  <option value="DRY_WET">Dry / Reamp (CC#67=1)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Format WAV</label>
                <div className="flex gap-1.5">
                  <select
                    value={sampleRate}
                    disabled={isRecording}
                    onChange={(e) => setSampleRate(Number(e.target.value) as 44100 | 48000)}
                    className="w-1/2 bg-[#0C0E12] border border-[#283040] rounded-lg px-2 py-2 text-xs text-white font-mono"
                  >
                    <option value={48000}>48kHz</option>
                    <option value={44100}>44.1k</option>
                  </select>
                  <select
                    value={bitDepth}
                    disabled={isRecording}
                    onChange={(e) => setBitDepth(Number(e.target.value) as 16 | 24)}
                    className="w-1/2 bg-[#0C0E12] border border-[#283040] rounded-lg px-2 py-2 text-xs text-white font-mono"
                  >
                    <option value={24}>24-bit</option>
                    <option value={16}>16-bit</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Overdub & Latency Offset Calibration */}
            <div className="pt-3 border-t border-[#222836] space-y-2.5">
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>Overdub sambil putar Stem Splitter</span>
                <input
                  type="checkbox"
                  checked={overdubEnabled}
                  disabled={isRecording || !hasStemsLoaded}
                  onChange={(e) => setOverdubEnabled(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>
              {!hasStemsLoaded && (
                <p className="text-[11px] text-slate-500">
                  Muat lagu atau demo 4-stem di tab Stem Splitter untuk mengaktifkan mode overdub.
                </p>
              )}

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Kompensasi Latensi Overdub</span>
                  <span className="font-mono text-white tabular-nums">{latencyOffsetMs} ms</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  disabled={isRecording}
                  value={latencyOffsetMs}
                  onChange={(e) => setLatencyOffsetMs(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Live dBFS Peak / RMS Level Meter */}
          <div className="bg-[#0C0E12] border border-[#222836] rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Input Level Meter</span>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-slate-300">RMS {meter.rmsDbfs.toFixed(1)} dBFS</span>
                <span className={meter.isClipping ? 'text-rose-400 font-bold' : 'text-amber-300'}>
                  {meter.isClipping ? 'CLIP' : `PEAK ${meter.peakDbfs.toFixed(1)} dBFS`}
                </span>
              </div>
            </div>
            <div className="relative h-3 bg-[#1A1F29] rounded overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-emerald-500/40 transition-all duration-75"
                style={{ width: `${rmsPercent}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                  meter.isClipping ? 'bg-rose-500' : 'bg-emerald-400'
                }`}
                style={{ width: `${meterPercent}%` }}
              />
            </div>
          </div>

          {/* Record / Stop Button */}
          <div>
            {!isRecording ? (
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Mic className="w-4 h-4" />
                Mulai Rekam USB Audio
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStop}
                className="w-full py-3 rounded-lg bg-[#1B202B] border border-rose-500 text-rose-300 hover:bg-rose-950/40 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Square className="w-4 h-4" />
                Stop & Simpan Take
              </button>
            )}
          </div>
        </div>

        {/* Take Manager */}
        <div className="lg:col-span-7 bg-[#141820] border border-[#232936] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#222836] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Take Manager (Playback, Trim, Export)</h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums">{takes.length} rekaman</span>
          </div>

          {takes.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Belum ada rekaman tersimpan. Pilih perangkat USB Audio MG-400 lalu tekan &quot;Mulai Rekam USB Audio&quot;.
            </div>
          ) : (
            <div className="divide-y divide-[#1E2430]">
              {takes.map((take) => {
                const isEditing = editingId === take.id;
                const isTrimming = trimTakeId === take.id;
                const trimmedDurationSec = ((take.trimEndMs - take.trimStartMs) / 1000).toFixed(1);

                return (
                  <div key={take.id} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              className="bg-[#0C0E12] border border-amber-400 rounded px-2.5 py-1 text-xs text-white w-full max-w-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (renameValue.trim()) onRenameTake(take.id, renameValue.trim());
                                setEditingId(null);
                              }}
                              className="p-1.5 rounded bg-emerald-500/20 text-emerald-300"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-sm font-semibold text-white truncate">{take.title}</div>
                            <div className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                              {trimmedDurationSec}s · {(take.sampleRate / 1000).toFixed(1)} kHz · {take.bitDepth}-bit ·{' '}
                              {take.mode === 'WET_STEREO' ? 'Wet Stereo' : 'Dry/Wet'}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(take.id);
                            setRenameValue(take.title);
                          }}
                          aria-label="Rename take"
                          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B202B]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrimTakeId(isTrimming ? null : take.id)}
                          aria-label="Trim take"
                          className={`p-2 rounded-lg ${
                            isTrimming ? 'text-amber-300 bg-[#1B202B]' : 'text-slate-400 hover:text-white hover:bg-[#1B202B]'
                          }`}
                        >
                          <Scissors className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportTakeWav(take, 16)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white font-mono"
                        >
                          <Download className="w-3 h-3" />
                          16b WAV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportTakeWav(take, 24)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#1B202B] border border-[#2C3545] text-amber-300 hover:text-amber-200 font-mono"
                        >
                          <Download className="w-3 h-3" />
                          24b WAV
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTake(take.id)}
                          aria-label="Hapus take"
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <audio controls src={take.wavBlobUrl} className="w-full h-9" />

                    {isTrimming && (
                      <div className="bg-[#0C0E12] border border-[#222836] rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <div className="flex justify-between text-xs text-slate-400 mb-1 font-mono tabular-nums">
                            <span>Trim Awal</span>
                            <span>{(take.trimStartMs / 1000).toFixed(2)}s</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0, take.trimEndMs - 200)}
                            step={50}
                            value={take.trimStartMs}
                            onChange={(e) => onUpdateTakeTrim(take.id, Number(e.target.value), take.trimEndMs)}
                            className="w-full accent-amber-400"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs text-slate-400 mb-1 font-mono tabular-nums">
                            <span>Trim Akhir</span>
                            <span>{(take.trimEndMs / 1000).toFixed(2)}s</span>
                          </div>
                          <input
                            type="range"
                            min={Math.min(take.durationMs, take.trimStartMs + 200)}
                            max={take.durationMs}
                            step={50}
                            value={take.trimEndMs}
                            onChange={(e) => onUpdateTakeTrim(take.id, take.trimStartMs, Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
