export type SignalBlockType =
  | 'WAH'
  | 'CMP'
  | 'EFX'
  | 'AMP'
  | 'IR'
  | 'EQ'
  | 'MOD'
  | 'DLY'
  | 'RVB'
  | 'MASTER';

export interface ParameterSpec {
  id: string;
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  midiCc: number;
  unit?: string;
}

export interface SignalBlockState {
  type: SignalBlockType;
  displayName: string;
  shortLabel: string;
  accentColor: string;
  blockIdByte: number;
  modelCc: number;
  enabled: boolean;
  selectedModelIndex: number;
  availableModels: string[];
  parameters: ParameterSpec[];
}

export interface Mg400Preset {
  slotIndex: number;
  slotCode: string; // e.g. 01A .. 18D
  name: string;
  blocks: SignalBlockState[];
  irFileId?: string | null;
  updatedAtMs: number;
}

export interface IrCabinetFile {
  id: string;
  name: string;
  sampleRate: number;
  channels: number;
  bitDepth: number;
  numFrames: number;
  isValidMono: boolean;
  importedAtMs: number;
  base64Wav?: string;
}

export type MidiDirection = 'TX' | 'RX';

export interface MidiPacket {
  bytes: Uint8Array;
  timestampMs: number;
  direction: MidiDirection;
}

export interface MidiLogEntry {
  id: string;
  timestampLabel: string;
  direction: MidiDirection;
  hex: string;
  summary: string;
}

export type ConnectionState =
  | { status: 'disconnected' }
  | { status: 'connecting'; deviceName: string }
  | { status: 'connected'; deviceName: string; transportType: 'web-midi' | 'mock'; sysexEnabled: boolean }
  | { status: 'error'; message: string };

export type StemRole = 'VOCALS' | 'GUITAR' | 'BASS' | 'DRUMS';

export interface StemTrackData {
  role: StemRole;
  label: string;
  sampleRate: number;
  durationSec: number;
  left: Float32Array;
  right: Float32Array;
}

export interface StemChannelMix {
  role: StemRole;
  label: string;
  volume: number; // 0 .. 1.2
  isMuted: boolean;
  isSolo: boolean;
}

export type UsbRecordingMode = 'WET_STEREO' | 'DRY_WET';

export interface AudioMeterSnapshot {
  peakDbfs: number;
  rmsDbfs: number;
  isClipping: boolean;
}

export interface RecordingTake {
  id: string;
  title: string;
  mode: UsbRecordingMode;
  sampleRate: number;
  bitDepth: 16 | 24;
  durationMs: number;
  createdAtMs: number;
  wavBlobUrl: string;
  trimStartMs: number;
  trimEndMs: number;
  pcmLeft: Float32Array;
  pcmRight: Float32Array;
}
