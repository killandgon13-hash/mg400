import React, { useRef, useState } from 'react';
import {
  Download,
  Music,
  Pause,
  Play,
  Repeat,
  Square,
  Upload,
} from 'lucide-react';
import { StemMixerPlaybackState } from '../audio/stemMixerEngine';
import { generatePracticeStemSession, separateAudioFileIntoStems } from '../audio/stemSplitterEngine';
import { triggerFileDownload } from '../audio/wavUtils';
import { StemChannelMix, StemRole, StemTrackData } from '../types/mg400';

interface AudioSplitterViewProps {
  stems: StemTrackData[];
  channels: StemChannelMix[];
  playback: StemMixerPlaybackState;
  sourceFileName: string | null;
  onStemsReady: (fileName: string, stems: StemTrackData[]) => void;
  onChangeVolume: (role: StemRole, volume: number) => void;
  onToggleMute: (role: StemRole) => void;
  onToggleSolo: (role: StemRole) => void;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onSeek: (sec: number) => void;
  onChangeTempo: (tempo: number) => void;
  onChangePitch: (semitones: number) => void;
  onUpdateAbLoop: (enabled: boolean, startSec: number, endSec: number) => void;
  onExportMix: (singleRole?: StemRole) => Blob | null;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const AudioSplitterView: React.FC<AudioSplitterViewProps> = ({
  stems,
  channels,
  playback,
  sourceFileName,
  onStemsReady,
  onChangeVolume,
  onToggleMute,
  onToggleSolo,
  onPlay,
  onPause,
  onStop,
  onSeek,
  onChangeTempo,
  onChangePitch,
  onUpdateAbLoop,
  onExportMix,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isSplitting, setIsSplitting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsSplitting(true);
    setProgressPct(0);
    setProgressStage('Memulai pemisahan...');
    try {
      const result = await separateAudioFileIntoStems(file, (pct, stage) => {
        setProgressPct(pct);
        setProgressStage(stage);
      });
      onStemsReady(file.name, result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses file audio');
    } finally {
      setIsSplitting(false);
      e.target.value = '';
    }
  };

  const handleLoadPracticeDemo = async () => {
    setErrorMsg(null);
    setIsSplitting(true);
    setProgressPct(0);
    try {
      const result = await generatePracticeStemSession((pct, stage) => {
        setProgressPct(pct);
        setProgressStage(stage);
      });
      onStemsReady('E-Minor Rock Groove (Demo 4-Stem)', result);
    } finally {
      setIsSplitting(false);
    }
  };

  const handleExportBackingMix = () => {
    const blob = onExportMix();
    if (!blob) return;
    triggerFileDownload(blob, `mg400_custom_mix_${Date.now()}.wav`);
  };

  const handleExportSingleStem = (role: StemRole) => {
    const blob = onExportMix(role);
    if (!blob) return;
    triggerFileDownload(blob, `mg400_stem_${role.toLowerCase()}_${Date.now()}.wav`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Importer */}
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Offline Audio Stem Splitter</h1>
          <p className="text-xs text-slate-400 mt-1">
            Pisahkan MP3/WAV lokal menjadi 4 stem (Vokal, Gitar, Bass, Drum) · Mixer Mute/Solo · Tempo/Pitch · A-B Loop
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={isSplitting}
            onClick={handleLoadPracticeDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Music className="w-3.5 h-3.5" />
            Muat Track Latihan 4-Stem
          </button>
          <button
            type="button"
            disabled={isSplitting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Import MP3 / WAV Lokal
          </button>
        </div>
      </div>

      {/* Asynchronous Progress Bar */}
      {isSplitting && (
        <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-200 font-medium">{progressStage}</span>
            <span className="font-mono text-amber-400 tabular-nums">{progressPct}%</span>
          </div>
          <div className="w-full h-2 bg-[#0C0E12] rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-500/40 rounded-lg px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {stems.length === 0 && !isSplitting ? (
        <div className="bg-[#141820] border border-[#232936] rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-300 font-medium">
            Belum ada lagu dimuat ke Stem Splitter.
          </p>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Import file MP3/WAV dari perangkat Anda atau klik &quot;Muat Track Latihan 4-Stem&quot; untuk mencoba mixer Vokal, Gitar, Bass, Drum beserta kontrol tempo & A-B loop.
          </p>
        </div>
      ) : (
        stems.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Transport, Tempo/Pitch, & A-B Loop */}
            <div className="lg:col-span-5 bg-[#141820] border border-[#232936] rounded-xl p-5 space-y-5">
              <div>
                <div className="text-xs text-slate-400">Track Aktif</div>
                <div className="text-sm font-semibold text-white truncate mt-0.5">{sourceFileName}</div>
              </div>

              {/* Seek Bar */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, playback.durationSec)}
                  step={0.05}
                  value={playback.positionSec}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Posisi playback"
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between font-mono text-xs text-slate-400 tabular-nums">
                  <span>{formatSec(playback.positionSec)}</span>
                  <span>{formatSec(playback.durationSec)}</span>
                </div>
              </div>

              {/* Play / Pause / Stop */}
              <div className="flex items-center gap-2.5">
                {playback.isPlaying ? (
                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPlay}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Play Mix
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>

                <button
                  type="button"
                  onClick={handleExportBackingMix}
                  className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B202B] border border-[#2C3545] text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Mix WAV
                </button>
              </div>

              {/* Tempo & Pitch */}
              <div className="pt-4 border-t border-[#222836] grid grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Tempo</span>
                    <span className="font-mono text-white tabular-nums">{playback.tempo.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.05}
                    value={playback.tempo}
                    onChange={(e) => onChangeTempo(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Pitch Shift</span>
                    <span className="font-mono text-white tabular-nums">
                      {playback.pitchSemitones > 0 ? `+${playback.pitchSemitones}` : playback.pitchSemitones} st
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-6}
                    max={6}
                    step={1}
                    value={playback.pitchSemitones}
                    onChange={(e) => onChangePitch(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>

              {/* A-B Loop Controls */}
              <div className="pt-4 border-t border-[#222836] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">A-B Loop Latihan</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAbLoop(!playback.loopEnabled, playback.loopStartSec, playback.loopEndSec)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-lg border ${
                      playback.loopEnabled
                        ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                        : 'bg-[#1B202B] border-[#2C3545] text-slate-400'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    {playback.loopEnabled ? 'Loop Aktif' : 'Loop Nonaktif'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAbLoop(playback.loopEnabled, playback.positionSec, playback.loopEndSec)
                    }
                    className="px-2.5 py-1.5 rounded bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white font-mono tabular-nums"
                  >
                    Set A ({formatSec(playback.loopStartSec)})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAbLoop(true, playback.loopStartSec, Math.max(playback.loopStartSec + 0.5, playback.positionSec))
                    }
                    className="px-2.5 py-1.5 rounded bg-[#1B202B] border border-[#2C3545] text-slate-200 hover:text-white font-mono tabular-nums"
                  >
                    Set B ({formatSec(playback.loopEndSec)})
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Stem Mini Mixer */}
            <div className="lg:col-span-7 bg-[#141820] border border-[#232936] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Mixer Mini 4-Stem</h2>
                <span className="text-xs text-slate-400">
                  Mute (M) gitar asli untuk menghasilkan Backing Track latihan
                </span>
              </div>

              <div className="divide-y divide-[#202634]">
                {channels.map((ch) => (
                  <div key={ch.role} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="w-32 shrink-0">
                      <div className="text-sm font-semibold text-white">{ch.label}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        Vol {Math.round(ch.volume * 100)}%
                      </div>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.02}
                      value={ch.volume}
                      aria-label={`Volume ${ch.label}`}
                      onChange={(e) => onChangeVolume(ch.role, Number(e.target.value))}
                      className="flex-1 min-w-[140px] accent-amber-400"
                    />

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleMute(ch.role)}
                        className={`w-8 h-8 rounded-lg font-mono text-xs font-bold border transition-colors ${
                          ch.isMuted
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                            : 'bg-[#1B202B] border-[#2C3545] text-slate-300 hover:text-white'
                        }`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSolo(ch.role)}
                        className={`w-8 h-8 rounded-lg font-mono text-xs font-bold border transition-colors ${
                          ch.isSolo
                            ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                            : 'bg-[#1B202B] border-[#2C3545] text-slate-300 hover:text-white'
                        }`}
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSingleStem(ch.role)}
                        title={`Export stem ${ch.label} ke WAV`}
                        className="p-2 rounded-lg bg-[#1B202B] border border-[#2C3545] text-slate-300 hover:text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};
