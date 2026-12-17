import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StemMixerEngine, StemMixerPlaybackState } from './audio/stemMixerEngine';
import { AndroidReferenceView } from './components/AndroidReferenceView';
import { AudioSplitterView } from './components/AudioSplitterView';
import { MidiMonitorDrawer } from './components/MidiMonitorDrawer';
import { PresetIrManagerView } from './components/PresetIrManagerView';
import { SignalChainView } from './components/SignalChainView';
import { UsbRecorderView } from './components/UsbRecorderView';
import {
  createFactoryPresets,
  formatSlotCode,
  getBlockOrderByteArray,
  resetBlockToDefault,
} from './midi/mg400Catalog';
import {
  Mg400ProtocolCodec,
  MidiTransport,
  MockMidiTransport,
  packetToLogEntry,
  WebMidiTransport,
} from './midi/midiTransport';
import {
  ConnectionState,
  IrCabinetFile,
  Mg400Preset,
  MidiLogEntry,
  RecordingTake,
  StemChannelMix,
  StemRole,
  StemTrackData,
  UsbRecordingMode,
} from './types/mg400';

type WorkspaceTab = 'pedalboard' | 'presets' | 'splitter' | 'recorder' | 'docs';

const STORAGE_PRESETS_KEY = 'mg400_quicktone_presets_v1';
const STORAGE_IRS_KEY = 'mg400_quicktone_irs_v1';

function loadInitialPresets(): Mg400Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Mg400Preset[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to factory presets
  }
  return createFactoryPresets();
}

function loadInitialIrs(): IrCabinetFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_IRS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as IrCabinetFile[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('pedalboard');

  // MIDI Transports (Switchable between real Web MIDI USB OTG & Mock Simulator)
  const webTransportRef = useRef(new WebMidiTransport());
  const mockTransportRef = useRef(new MockMidiTransport());
  const activeTransportRef = useRef<MidiTransport>(webTransportRef.current);
  const codecRef = useRef(new Mg400ProtocolCodec(() => activeTransportRef.current));

  const [connectionState, setConnectionState] = useState<ConnectionState>({ status: 'disconnected' });
  const [midiLogs, setMidiLogs] = useState<MidiLogEntry[]>([]);
  const [isMonitorOpen, setIsMonitorOpen] = useState(false);

  // Presets & IRs
  const [presets, setPresets] = useState<Mg400Preset[]>(loadInitialPresets);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(() => presets[0]?.slotIndex ?? 0);
  const [irFiles, setIrFiles] = useState<IrCabinetFile[]>(loadInitialIrs);

  // Stem Splitter & Practice Mixer
  const mixerRef = useRef(new StemMixerEngine());
  const [stems, setStems] = useState<StemTrackData[]>([]);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [stemChannels, setStemChannels] = useState<StemChannelMix[]>([]);
  const [mixerPlayback, setMixerPlayback] = useState<StemMixerPlaybackState>({
    isPlaying: false,
    positionSec: 0,
    durationSec: 0,
    tempo: 1.0,
    pitchSemitones: 0,
    loopEnabled: false,
    loopStartSec: 0,
    loopEndSec: 0,
  });

  // USB Audio Recorder Takes
  const [takes, setTakes] = useState<RecordingTake[]>([]);

  // Persist presets & IR metadata locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(presets));
    } catch {
      // ignore storage quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_IRS_KEY, JSON.stringify(irFiles));
    } catch {
      // ignore
    }
  }, [irFiles]);

  // Subscribe to both MIDI transports' packet streams & mixer updates
  useEffect(() => {
    const appendPacket = (pkt: Parameters<typeof packetToLogEntry>[0]) => {
      const entry = packetToLogEntry(pkt);
      setMidiLogs((prev) => [entry, ...prev].slice(0, 400));
    };
    const unsubWebPkt = webTransportRef.current.onPacket(appendPacket);
    const unsubMockPkt = mockTransportRef.current.onPacket(appendPacket);
    const unsubWebState = webTransportRef.current.onStateChange((s) => {
      if (activeTransportRef.current === webTransportRef.current) setConnectionState(s);
    });
    const unsubMockState = mockTransportRef.current.onStateChange((s) => {
      if (activeTransportRef.current === mockTransportRef.current) setConnectionState(s);
    });

    mixerRef.current.subscribe(setMixerPlayback);

    return () => {
      unsubWebPkt();
      unsubMockPkt();
      unsubWebState();
      unsubMockState();
      mixerRef.current.stop();
    };
  }, []);

  const currentPreset = useMemo(
    () => presets.find((p) => p.slotIndex === activeSlotIndex) ?? presets[0],
    [presets, activeSlotIndex]
  );

  const handleConnectUsb = async () => {
    await mockTransportRef.current.disconnect();
    activeTransportRef.current = webTransportRef.current;
    try {
      await webTransportRef.current.connect();
      await codecRef.current.sendInquiry();
    } catch {
      // ConnectionState error already emitted
    }
  };

  const handleConnectMock = async () => {
    await webTransportRef.current.disconnect();
    activeTransportRef.current = mockTransportRef.current;
    await mockTransportRef.current.connect();
    await codecRef.current.sendInquiry();
  };

  const handleDisconnect = async () => {
    await activeTransportRef.current.disconnect();
    setConnectionState({ status: 'disconnected' });
  };

  const updateCurrentPreset = useCallback(
    (updater: (p: Mg400Preset) => Mg400Preset) => {
      setPresets((prev) =>
        prev.map((p) => (p.slotIndex === currentPreset.slotIndex ? updater({ ...p, updatedAtMs: Date.now() }) : p))
      );
    },
    [currentPreset.slotIndex]
  );

  const handleSelectPresetSlot = (slotIndex: number) => {
    setActiveSlotIndex(slotIndex);
    void codecRef.current.selectPatch(slotIndex).catch(() => {});
  };

  const handleToggleBlock = (blockIndex: number) => {
    const target = currentPreset.blocks[blockIndex];
    if (!target) return;
    const nextEnabled = !target.enabled;
    updateCurrentPreset((p) => ({
      ...p,
      blocks: p.blocks.map((b, idx) => (idx === blockIndex ? { ...b, enabled: nextEnabled } : b)),
    }));
    void codecRef.current.setBlockEnabled(target, nextEnabled).catch(() => {});
  };

  const handleMoveBlock = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= currentPreset.blocks.length) return;
    const nextBlocks = [...currentPreset.blocks];
    const [moved] = nextBlocks.splice(fromIndex, 1);
    nextBlocks.splice(toIndex, 0, moved);
    updateCurrentPreset((p) => ({ ...p, blocks: nextBlocks }));
    void codecRef.current.reorderBlocks(getBlockOrderByteArray(nextBlocks)).catch(() => {});
  };

  const handleSelectModel = (blockIndex: number, modelIndex: number) => {
    const target = currentPreset.blocks[blockIndex];
    if (!target) return;
    updateCurrentPreset((p) => ({
      ...p,
      blocks: p.blocks.map((b, idx) =>
        idx === blockIndex ? { ...b, selectedModelIndex: modelIndex } : b
      ),
    }));
    void codecRef.current.setBlockModel(target, modelIndex).catch(() => {});
  };

  const handleChangeParameter = (blockIndex: number, paramId: string, value: number) => {
    const target = currentPreset.blocks[blockIndex];
    const param = target?.parameters.find((x) => x.id === paramId);
    if (!target || !param) return;
    updateCurrentPreset((p) => ({
      ...p,
      blocks: p.blocks.map((b, idx) =>
        idx === blockIndex
          ? {
              ...b,
              parameters: b.parameters.map((x) => (x.id === paramId ? { ...x, value } : x)),
            }
          : b
      ),
    }));
    void codecRef.current.setParameter(param.midiCc, value).catch(() => {});
  };

  const handleResetBlock = (blockIndex: number) => {
    const target = currentPreset.blocks[blockIndex];
    if (!target) return;
    const reset = resetBlockToDefault(target);
    updateCurrentPreset((p) => ({
      ...p,
      blocks: p.blocks.map((b, idx) => (idx === blockIndex ? reset : b)),
    }));
    reset.parameters.forEach((param) => {
      void codecRef.current.setParameter(param.midiCc, param.value).catch(() => {});
    });
  };

  const handleSendRawHex = async (hexString: string) => {
    const tokens = hexString
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (tokens.length === 0) throw new Error('Masukkan minimal 1 byte HEX.');
    const bytes = new Uint8Array(
      tokens.map((t) => {
        const parsed = parseInt(t, 16);
        if (Number.isNaN(parsed) || parsed < 0 || parsed > 255) {
          throw new Error(`Byte HEX tidak valid: "${t}"`);
        }
        return parsed;
      })
    );
    await activeTransportRef.current.sendRaw(bytes);
  };

  // Stem Splitter handlers
  const handleStemsReady = (fileName: string, loadedStems: StemTrackData[]) => {
    const initChannels: StemChannelMix[] = loadedStems.map((s) => ({
      role: s.role,
      label: s.label,
      volume: 1.0,
      isMuted: false,
      isSolo: false,
    }));
    setSourceFileName(fileName);
    setStems(loadedStems);
    setStemChannels(initChannels);
    mixerRef.current.loadStems(loadedStems, initChannels);
  };

  const updateMixerChannels = (next: StemChannelMix[]) => {
    setStemChannels(next);
    mixerRef.current.updateChannels(next);
  };

  return (
    <div className="min-h-screen bg-[#0C0E12] text-[#E6E9EF] flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="border-b border-[#1E2430] bg-[#0F1218]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#pedalboard"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('pedalboard');
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            MG-400 QuickTone
          </a>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                ['pedalboard', 'Pedalboard'],
                ['presets', 'Presets & IR'],
                ['splitter', 'Stem Splitter'],
                ['recorder', 'USB Recorder'],
                ['docs', 'Android & Docs'],
              ] as [WorkspaceTab, string][]
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabId
                    ? 'text-white border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {connectionState.status === 'connected' ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B202B] border border-emerald-500/40 text-emerald-300 hover:bg-[#232A38] transition-colors whitespace-nowrap shrink-0"
              >
                Putus USB
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectUsb}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                Hubungkan USB OTG
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-6">
        {activeTab === 'pedalboard' && (
          <SignalChainView
            preset={currentPreset}
            allPresets={presets}
            irFiles={irFiles}
            connectionState={connectionState}
            onSelectPresetSlot={handleSelectPresetSlot}
            onSaveCurrentPreset={() =>
              updateCurrentPreset((p) => ({ ...p, updatedAtMs: Date.now() }))
            }
            onToggleBlock={handleToggleBlock}
            onMoveBlock={handleMoveBlock}
            onSelectModel={handleSelectModel}
            onChangeParameter={handleChangeParameter}
            onResetBlock={handleResetBlock}
            onOpenMonitor={() => setIsMonitorOpen(true)}
            onConnectMock={handleConnectMock}
            onSendInquiry={() => void codecRef.current.sendInquiry().catch(() => {})}
            onExpressionChange={(val) => void codecRef.current.setExpressionPedal(val).catch(() => {})}
            onTapTempoDelay={(_bpm, delayCcVal) => {
              const dlyIdx = currentPreset.blocks.findIndex((b) => b.type === 'DLY');
              if (dlyIdx >= 0) {
                handleChangeParameter(dlyIdx, 'dly_time', delayCcVal);
              } else {
                void codecRef.current.setTapTempoDelay(delayCcVal).catch(() => {});
              }
            }}
          />
        )}

        {activeTab === 'presets' && (
          <PresetIrManagerView
            presets={presets}
            activeSlotIndex={currentPreset.slotIndex}
            irFiles={irFiles}
            onLoadPreset={(slotIdx) => {
              handleSelectPresetSlot(slotIdx);
              setActiveTab('pedalboard');
            }}
            onRenamePreset={(slotIdx, newName) => {
              setPresets((prev) =>
                prev.map((p) => (p.slotIndex === slotIdx ? { ...p, name: newName, updatedAtMs: Date.now() } : p))
              );
            }}
            onCopyPreset={(source, targetSlot, newName) => {
              const copied: Mg400Preset = {
                ...source,
                slotIndex: targetSlot,
                slotCode: formatSlotCode(targetSlot),
                name: newName,
                updatedAtMs: Date.now(),
              };
              setPresets((prev) => {
                const filtered = prev.filter((p) => p.slotIndex !== targetSlot);
                return [...filtered, copied].sort((a, b) => a.slotIndex - b.slotIndex);
              });
            }}
            onImportPresetsBackup={(imported) => {
              setPresets(imported.sort((a, b) => a.slotIndex - b.slotIndex));
              if (imported[0]) setActiveSlotIndex(imported[0].slotIndex);
            }}
            onAddIrFile={(ir) => setIrFiles((prev) => [ir, ...prev])}
            onDeleteIrFile={(id) => setIrFiles((prev) => prev.filter((x) => x.id !== id))}
            onAssignIrToCurrentPreset={(irId) =>
              updateCurrentPreset((p) => ({ ...p, irFileId: irId }))
            }
          />
        )}

        {activeTab === 'splitter' && (
          <AudioSplitterView
            stems={stems}
            channels={stemChannels}
            playback={mixerPlayback}
            sourceFileName={sourceFileName}
            onStemsReady={handleStemsReady}
            onChangeVolume={(role, vol) =>
              updateMixerChannels(stemChannels.map((c) => (c.role === role ? { ...c, volume: vol } : c)))
            }
            onToggleMute={(role) =>
              updateMixerChannels(
                stemChannels.map((c) => (c.role === role ? { ...c, isMuted: !c.isMuted } : c))
              )
            }
            onToggleSolo={(role) =>
              updateMixerChannels(
                stemChannels.map((c) => (c.role === role ? { ...c, isSolo: !c.isSolo } : c))
              )
            }
            onPlay={() => mixerRef.current.play()}
            onPause={() => mixerRef.current.pause()}
            onStop={() => mixerRef.current.stop()}
            onSeek={(sec) => mixerRef.current.seek(sec)}
            onChangeTempo={(t) => mixerRef.current.setTempo(t)}
            onChangePitch={(st) => mixerRef.current.setPitchSemitones(st)}
            onUpdateAbLoop={(en, a, b) => mixerRef.current.setAbLoop(en, a, b)}
            onExportMix={(singleRole) => mixerRef.current.exportCustomMixWav(stemChannels, singleRole)}
          />
        )}

        {activeTab === 'recorder' && (
          <UsbRecorderView
            takes={takes}
            hasStemsLoaded={stems.length > 0}
            onSetUsbRoutingMode={(m: UsbRecordingMode) =>
              void codecRef.current.setUsbRoutingMode(m).catch(() => {})
            }
            onStartOverdubBacking={() => mixerRef.current.play(0)}
            onStopOverdubBacking={() => mixerRef.current.stop()}
            onAddTake={(take) => setTakes((prev) => [take, ...prev])}
            onRenameTake={(id, title) =>
              setTakes((prev) => prev.map((t) => (t.id === id ? { ...t, title } : t)))
            }
            onUpdateTakeTrim={(id, startMs, endMs) =>
              setTakes((prev) =>
                prev.map((t) => (t.id === id ? { ...t, trimStartMs: startMs, trimEndMs: endMs } : t))
              )
            }
            onDeleteTake={(id) =>
              setTakes((prev) => {
                const target = prev.find((t) => t.id === id);
                if (target) URL.revokeObjectURL(target.wavBlobUrl);
                return prev.filter((t) => t.id !== id);
              })
            }
          />
        )}

        {activeTab === 'docs' && <AndroidReferenceView />}
      </main>

      <MidiMonitorDrawer
        isOpen={isMonitorOpen}
        logs={midiLogs}
        onClose={() => setIsMonitorOpen(false)}
        onClear={() => setMidiLogs([])}
        onSendRawHex={handleSendRawHex}
      />
    </div>
  );
}
