import { AudioMeterSnapshot, RecordingTake, UsbRecordingMode } from '../types/mg400';
import { encodeStereoWav } from './wavUtils';

export interface AudioInputDeviceOption {
  deviceId: string;
  label: string;
  isUsbCandidate: boolean;
}

export class UsbRecorderEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private processor: ScriptProcessorNode | null = null;

  private chunksL: Float32Array[] = [];
  private chunksR: Float32Array[] = [];
  private isRecordingFlag = false;
  private meterRafId: number | null = null;
  private clipHoldCounter = 0;
  private sampleRate = 48000;
  private latencyOffsetMs = 18;

  async listAudioInputs(): Promise<AudioInputDeviceOption[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => {
        const label = d.label || `Audio Input ${idx + 1}`;
        const isUsbCandidate = /usb|nux|mg-400|mg400|audio interface/i.test(label);
        return { deviceId: d.deviceId, label, isUsbCandidate };
      });
  }

  async startRecording(options: {
    deviceId?: string;
    sampleRate: 44100 | 48000;
    latencyOffsetMs: number;
    onMeter: (m: AudioMeterSnapshot) => void;
  }): Promise<void> {
    if (this.isRecordingFlag) return;

    this.sampleRate = options.sampleRate;
    this.latencyOffsetMs = Math.max(0, options.latencyOffsetMs);
    this.chunksL = [];
    this.chunksR = [];
    this.clipHoldCounter = 0;

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 2,
      sampleRate: options.sampleRate,
      ...(options.deviceId ? { deviceId: { exact: options.deviceId } } : {}),
    };

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
    this.ctx = new AudioContext({ sampleRate: options.sampleRate });
    this.sampleRate = this.ctx.sampleRate;

    this.sourceNode = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;

    // ScriptProcessor captures raw stereo PCM reliably across Chrome/Android WebView without external worklet URLs
    this.processor = this.ctx.createScriptProcessor(2048, 2, 2);
    const muteGain = this.ctx.createGain();
    muteGain.gain.value = 0; // Prevent acoustic feedback loop during capture

    this.processor.onaudioprocess = (ev) => {
      if (!this.isRecordingFlag) return;
      const inL = ev.inputBuffer.getChannelData(0);
      const inR = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : inL;
      this.chunksL.push(new Float32Array(inL));
      this.chunksR.push(new Float32Array(inR));
    };

    this.sourceNode.connect(this.analyser);
    this.sourceNode.connect(this.processor);
    this.processor.connect(muteGain);
    muteGain.connect(this.ctx.destination);

    this.isRecordingFlag = true;
    this.startMeterLoop(options.onMeter);
  }

  private startMeterLoop(onMeter: (m: AudioMeterSnapshot) => void) {
    const buf = new Float32Array(2048);
    const tick = () => {
      if (!this.isRecordingFlag || !this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let peak = 0;
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        const a = Math.abs(buf[i]);
        if (a > peak) peak = a;
        sumSq += buf[i] * buf[i];
      }
      const rms = Math.sqrt(sumSq / buf.length);
      const peakDbfs = peak > 1e-6 ? Math.max(-96, Math.min(0, 20 * Math.log10(peak))) : -96;
      const rmsDbfs = rms > 1e-6 ? Math.max(-96, Math.min(0, 20 * Math.log10(rms))) : -96;
      if (peak >= 0.96) {
        this.clipHoldCounter = 24;
      } else if (this.clipHoldCounter > 0) {
        this.clipHoldCounter--;
      }

      onMeter({
        peakDbfs,
        rmsDbfs,
        isClipping: this.clipHoldCounter > 0,
      });
      this.meterRafId = requestAnimationFrame(tick);
    };
    this.meterRafId = requestAnimationFrame(tick);
  }

  async stopRecording(
    title: string,
    mode: UsbRecordingMode,
    bitDepth: 16 | 24
  ): Promise<RecordingTake | null> {
    if (!this.isRecordingFlag) return null;
    this.isRecordingFlag = false;

    if (this.meterRafId !== null) {
      cancelAnimationFrame(this.meterRafId);
      this.meterRafId = null;
    }

    this.processor?.disconnect();
    this.sourceNode?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.ctx && this.ctx.state !== 'closed') {
      await this.ctx.close();
    }
    this.processor = null;
    this.sourceNode = null;
    this.analyser = null;
    this.stream = null;
    this.ctx = null;

    const totalLen = this.chunksL.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return null;

    const mergedL = new Float32Array(totalLen);
    const mergedR = new Float32Array(totalLen);
    let offset = 0;
    for (let i = 0; i < this.chunksL.length; i++) {
      mergedL.set(this.chunksL[i], offset);
      mergedR.set(this.chunksR[i], offset);
      offset += this.chunksL[i].length;
    }

    // Apply latency compensation offset by trimming initial N ms frames
    const skipFrames = Math.min(
      Math.max(0, Math.floor((this.latencyOffsetMs / 1000) * this.sampleRate)),
      Math.max(0, totalLen - 256)
    );
    const compensatedL = mergedL.slice(skipFrames);
    const compensatedR = mergedR.slice(skipFrames);
    const durationMs = Math.round((compensatedL.length / this.sampleRate) * 1000);

    const wavBlob = encodeStereoWav(compensatedL, compensatedR, this.sampleRate, bitDepth);
    const wavBlobUrl = URL.createObjectURL(wavBlob);

    return {
      id: `take-${Date.now()}`,
      title,
      mode,
      sampleRate: this.sampleRate,
      bitDepth,
      durationMs,
      createdAtMs: Date.now(),
      wavBlobUrl,
      trimStartMs: 0,
      trimEndMs: durationMs,
      pcmLeft: compensatedL,
      pcmRight: compensatedR,
    };
  }
}
