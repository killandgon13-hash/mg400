import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { triggerFileDownload } from '../audio/wavUtils';

const PROTOCOL_MAPPING_TEXT = `# NUX MG-400 MIDI & SysEx Protocol Mapping

- Vendor ID (VID): 0x1FC9 (NXP / NUX)
- USB Class: USB Audio Class (Stereo 48kHz) + USB MIDI Streaming (Class 1, Subclass 3)
- MIDI Channel Default: Channel 1 (0xB0 / 0xC0 pada channel index 0)

## Global & USB Routing CC
- CC#60 : Patch Select (0 - 71) [VERIFY]
- CC#64 : Patch Level (0 - 99) [VERIFY]
- CC#67 : USB Audio Routing (0=Wet Stereo, 1=Dry Out, 2=Reamp) [VERIFY]
- CC#68 : USB Record Level (0 - 24) [VERIFY]
- CC#69 : USB Playback Level (0 - 24) [VERIFY]

## Signal Block CC Mapping
- WAH (0x00)   : Model CC#61 | CC#62 Position (0-99)
- CMP (0x01)   : Model CC#01 | CC#11 Level, CC#12 Sustain
- EFX (0x02)   : Model CC#02 | CC#17 Level, CC#18 Drive, CC#20 Tone
- AMP (0x03)   : Model CC#03 | CC#23 Gain, CC#24 Pres, CC#25 Level, CC#26 Bass, CC#27 Mid, CC#28 Treble
- IR (0x04)    : Model CC#09 | CC#10 Mic Type, CC#59 Mic Pos
- EQ (0x05)    : Model CC#04 | CC#29..CC#34 Band Gains
- MOD (0x06)   : Model CC#06 | CC#41 Rate, CC#42 Depth, CC#43 Mix
- DLY (0x07)   : Model CC#07 | CC#47 Time, CC#48 Feedback, CC#49 Mix
- RVB (0x08)   : Model CC#08 | CC#53 Mix, CC#54 Decay, CC#55 Tone
- MASTER (0x09): Model CC#65 | CC#64 Patch Level, CC#68 USB Rec Level

## SysEx Frame Template
F0 00 11 22 66 [CMD] [SUB_CMD] [DATA...] F7
- Inquiry      : F0 00 11 22 66 00 00 00 00 F7
- Block Toggle : F0 00 11 22 66 10 [BLOCK_ID] [01|00] F7
- Patch Dump   : F0 00 11 22 66 20 00 F7
- Reorder Chain: F0 00 11 22 66 30 [B0..B9] F7`;

const ANDROID_ARCHITECTURE_SNIPPET = `app/
├── build.gradle.kts (minSdk = 26, Compose BOM, Hilt, Room, ONNX Runtime 1.32.0, Oboe 1.11.2)
├── CMakeLists.txt
└── src/main/
    ├── AndroidManifest.xml (USB_HOST, MIDI, RECORD_AUDIO, READ_MEDIA_AUDIO)
    ├── cpp/OboeAudioEngine.cpp (Low-latency USB Audio Duplex Capture)
    └── java/com/mg400/companion/
        ├── core/midi/ (MidiTransport, UsbMidiTransport, MockMidiTransport)
        ├── data/midi/ (Mg400ProtocolCodec)
        ├── data/local/ (Room Mg400Database, PresetDao, IrDao, RecordingTakeDao)
        ├── data/splitter/ (OnnxStemSplitterEngine, WsolaTimeStretcher, StemMixerPlayer)
        ├── data/recorder/ (UsbAudioRecorderEngine, WavFileUtils, MediaCodecAacExporter)
        └── feature/ (SignalChainScreen, RotaryKnob, MidiMonitorSheet, AudioSplitterScreen)`;

export const AndroidReferenceView: React.FC = () => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#141820] border border-[#232936] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Dokumentasi Protokol & Referensi Proyek Android</h1>
          <p className="text-xs text-slate-400 mt-1">
            File <span className="font-mono text-slate-200">PROTOCOL_MAPPING.md</span> tersedia di root proyek dan siap diunduh untuk tim Android Kotlin + Jetpack Compose.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            triggerFileDownload(
              new Blob([PROTOCOL_MAPPING_TEXT], { type: 'text/markdown;charset=utf-8' }),
              'PROTOCOL_MAPPING.md'
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh PROTOCOL_MAPPING.md
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#141820] border border-[#232936] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#222836] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">PROTOCOL_MAPPING.md</h2>
            <button
              type="button"
              onClick={() => handleCopy('protocol', PROTOCOL_MAPPING_TEXT)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
            >
              {copiedKey === 'protocol' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'protocol' ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {PROTOCOL_MAPPING_TEXT}
          </pre>
        </div>

        <div className="bg-[#141820] border border-[#232936] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#222836] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Struktur Clean Architecture Android (minSdk 26)</h2>
            <button
              type="button"
              onClick={() => handleCopy('arch', ANDROID_ARCHITECTURE_SNIPPET)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
            >
              {copiedKey === 'arch' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'arch' ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {ANDROID_ARCHITECTURE_SNIPPET}
          </pre>
        </div>
      </div>
    </div>
  );
};
