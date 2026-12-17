import {
  ConnectionState,
  MidiDirection,
  MidiLogEntry,
  MidiPacket,
  SignalBlockState,
  UsbRecordingMode,
} from '../types/mg400';

export type PacketListener = (packet: MidiPacket) => void;
export type ConnectionListener = (state: ConnectionState) => void;

export interface MidiTransport {
  readonly state: ConnectionState;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendRaw(bytes: Uint8Array): Promise<void>;
  sendCc(channel: number, cc: number, value: number): Promise<void>;
  sendProgramChange(channel: number, program: number): Promise<void>;
  sendSysEx(payloadWithFraming: Uint8Array): Promise<void>;
  onPacket(listener: PacketListener): () => void;
  onStateChange(listener: ConnectionListener): () => void;
}

abstract class BaseMidiTransport implements MidiTransport {
  protected _state: ConnectionState = { status: 'disconnected' };
  private packetListeners = new Set<PacketListener>();
  private stateListeners = new Set<ConnectionListener>();

  get state(): ConnectionState {
    return this._state;
  }

  protected setState(next: ConnectionState) {
    this._state = next;
    this.stateListeners.forEach((cb) => cb(next));
  }

  protected emitPacket(bytes: Uint8Array, direction: MidiDirection) {
    const pkt: MidiPacket = {
      bytes: new Uint8Array(bytes),
      timestampMs: Date.now(),
      direction,
    };
    this.packetListeners.forEach((cb) => cb(pkt));
  }

  onPacket(listener: PacketListener): () => void {
    this.packetListeners.add(listener);
    return () => this.packetListeners.delete(listener);
  }

  onStateChange(listener: ConnectionListener): () => void {
    this.stateListeners.add(listener);
    listener(this._state);
    return () => this.stateListeners.delete(listener);
  }

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract sendRaw(bytes: Uint8Array): Promise<void>;

  async sendCc(channel: number, cc: number, value: number): Promise<void> {
    const status = 0xb0 | (channel & 0x0f);
    await this.sendRaw(new Uint8Array([status, cc & 0x7f, value & 0x7f]));
  }

  async sendProgramChange(channel: number, program: number): Promise<void> {
    const status = 0xc0 | (channel & 0x0f);
    await this.sendRaw(new Uint8Array([status, program & 0x7f]));
  }

  async sendSysEx(payloadWithFraming: Uint8Array): Promise<void> {
    if (
      payloadWithFraming.length < 2 ||
      payloadWithFraming[0] !== 0xf0 ||
      payloadWithFraming[payloadWithFraming.length - 1] !== 0xf7
    ) {
      throw new Error('SysEx frame must start with 0xF0 and end with 0xF7');
    }
    await this.sendRaw(payloadWithFraming);
  }
}

export class WebMidiTransport extends BaseMidiTransport {
  private midiAccess: MIDIAccess | null = null;
  private outputPort: MIDIOutput | null = null;
  private inputPort: MIDIInput | null = null;

  async connect(): Promise<void> {
    if (!('requestMIDIAccess' in navigator)) {
      const msg = 'Web MIDI API tidak didukung di browser ini. Gunakan Chrome/Android atau Mock Device.';
      this.setState({ status: 'error', message: msg });
      throw new Error(msg);
    }

    this.setState({ status: 'connecting', deviceName: 'Memindai USB MIDI...' });

    let sysexEnabled = true;
    try {
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: true });
    } catch {
      sysexEnabled = false;
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    }

    const outputs = Array.from(this.midiAccess.outputs.values());
    const inputs = Array.from(this.midiAccess.inputs.values());

    const preferredOut =
      outputs.find((o) => /nux|mg-400|mg400/i.test(o.name ?? '')) ?? outputs[0] ?? null;
    const preferredIn =
      inputs.find((i) => /nux|mg-400|mg400/i.test(i.name ?? '')) ?? inputs[0] ?? null;

    if (!preferredOut) {
      const msg = 'Tidak ada perangkat USB MIDI terdeteksi. Hubungkan MG-400 via USB OTG atau aktifkan Mock Mode.';
      this.setState({ status: 'error', message: msg });
      throw new Error(msg);
    }

    this.outputPort = preferredOut;
    this.inputPort = preferredIn;

    if (this.inputPort) {
      this.inputPort.onmidimessage = (evt: MIDIMessageEvent) => {
        if (evt.data) {
          this.emitPacket(evt.data, 'RX');
        }
      };
    }

    this.midiAccess.onstatechange = () => {
      if (this.outputPort && this.outputPort.state === 'disconnected') {
        this.disconnect();
      }
    };

    this.setState({
      status: 'connected',
      deviceName: preferredOut.name || 'NUX MG-400 USB MIDI',
      transportType: 'web-midi',
      sysexEnabled,
    });
  }

  async disconnect(): Promise<void> {
    if (this.inputPort) {
      this.inputPort.onmidimessage = null;
    }
    this.inputPort = null;
    this.outputPort = null;
    this.setState({ status: 'disconnected' });
  }

  async sendRaw(bytes: Uint8Array): Promise<void> {
    if (!this.outputPort) {
      throw new Error('Port MIDI belum terhubung');
    }
    this.outputPort.send(bytes);
    this.emitPacket(bytes, 'TX');
  }
}

export class MockMidiTransport extends BaseMidiTransport {
  async connect(): Promise<void> {
    this.setState({ status: 'connecting', deviceName: 'Mock NUX MG-400' });
    await new Promise((r) => setTimeout(r, 220));
    this.setState({
      status: 'connected',
      deviceName: 'Mock NUX MG-400 (VID 0x1FC9)',
      transportType: 'mock',
      sysexEnabled: true,
    });
    // Emit simulated QuickTone handshake reply
    this.emitPacket(
      new Uint8Array([0xf0, 0x00, 0x11, 0x22, 0x66, 0x01, 0x02, 0x04, 0xf7]),
      'RX'
    );
  }

  async disconnect(): Promise<void> {
    this.setState({ status: 'disconnected' });
  }

  async sendRaw(bytes: Uint8Array): Promise<void> {
    if (this._state.status !== 'connected') {
      return;
    }
    this.emitPacket(bytes, 'TX');

    // Simulate SysEx ACK response from MG-400 DSP
    if (bytes[0] === 0xf0) {
      window.setTimeout(() => {
        if (this._state.status === 'connected') {
          this.emitPacket(
            new Uint8Array([0xf0, 0x00, 0x11, 0x22, 0x7f, bytes[5] ?? 0x00, 0x00, 0xf7]),
            'RX'
          );
        }
      }, 18);
    }
  }
}

export class Mg400ProtocolCodec {
  private readonly channel = 0;

  constructor(private readonly getTransport: () => MidiTransport) {}

  async sendInquiry(): Promise<void> {
    await this.getTransport().sendSysEx(
      new Uint8Array([0xf0, 0x00, 0x11, 0x22, 0x66, 0x00, 0x00, 0x00, 0x00, 0xf7])
    );
  }

  async selectPatch(slotIndex: number): Promise<void> {
    await this.getTransport().sendCc(this.channel, 60, Math.max(0, Math.min(71, slotIndex)));
  }

  async setBlockEnabled(block: SignalBlockState, enabled: boolean): Promise<void> {
    await this.getTransport().sendSysEx(
      new Uint8Array([0xf0, 0x00, 0x11, 0x22, 0x66, 0x10, block.blockIdByte, enabled ? 0x01 : 0x00, 0xf7])
    );
  }

  async setBlockModel(block: SignalBlockState, modelIndex: number): Promise<void> {
    await this.getTransport().sendCc(this.channel, block.modelCc, modelIndex);
  }

  async setParameter(midiCc: number, value: number): Promise<void> {
    await this.getTransport().sendCc(this.channel, midiCc, value);
  }

  async reorderBlocks(orderBytes: number[]): Promise<void> {
    await this.getTransport().sendSysEx(
      new Uint8Array([0xf0, 0x00, 0x11, 0x22, 0x66, 0x30, ...orderBytes, 0xf7])
    );
  }

  async setUsbRoutingMode(mode: UsbRecordingMode): Promise<void> {
    await this.getTransport().sendCc(this.channel, 67, mode === 'WET_STEREO' ? 0 : 1);
  }

  async setExpressionPedal(value: number): Promise<void> {
    await this.getTransport().sendCc(this.channel, 127, Math.max(0, Math.min(127, value)));
  }

  async setTapTempoDelay(delayCcValue: number): Promise<void> {
    await this.getTransport().sendCc(this.channel, 47, Math.max(0, Math.min(99, delayCcValue)));
  }
}

export function packetToLogEntry(pkt: MidiPacket): MidiLogEntry {
  const bytes = pkt.bytes;
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');

  const status = bytes[0] ?? 0;
  let summary = 'Raw MIDI';
  if (status === 0xf0) {
    const cmd = bytes[5];
    const cmdLabel =
      cmd === 0x00
        ? 'Device Inquiry'
        : cmd === 0x01
          ? 'Inquiry Reply'
          : cmd === 0x10
            ? 'Block Bypass'
            : cmd === 0x30
              ? 'Chain Reorder'
              : cmd === 0x7f
                ? 'SysEx ACK'
                : 'SysEx Frame';
    summary = `${cmdLabel} (${bytes.length}B)`;
  } else if ((status & 0xf0) === 0xb0 && bytes.length >= 3) {
    summary = `CC#${bytes[1] & 0x7f} = ${bytes[2] & 0x7f}`;
  } else if ((status & 0xf0) === 0xc0 && bytes.length >= 2) {
    summary = `Program Change #${bytes[1] & 0x7f}`;
  }

  const d = new Date(pkt.timestampMs);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  const timestampLabel = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}`;

  return {
    id: `${pkt.timestampMs}-${Math.random().toString(36).slice(2, 7)}`,
    timestampLabel,
    direction: pkt.direction,
    hex,
    summary,
  };
}
