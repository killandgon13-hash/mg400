import { StemChannelMix, StemRole, StemTrackData } from '../types/mg400';
import { encodeStereoWav } from './wavUtils';

export interface StemMixerPlaybackState {
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  tempo: number; // 0.5 .. 1.5
  pitchSemitones: number; // -6 .. +6
  loopEnabled: boolean;
  loopStartSec: number;
  loopEndSec: number;
}

export class StemMixerEngine {
  private ctx: AudioContext | null = null;
  private stems: StemTrackData[] = [];
  private buffers = new Map<StemRole, AudioBuffer>();
  private gainNodes = new Map<StemRole, GainNode>();
  private sources = new Map<StemRole, AudioBufferSourceNode>();
  private channels: StemChannelMix[] = [];

  private playbackState: StemMixerPlaybackState = {
    isPlaying: false,
    positionSec: 0,
    durationSec: 0,
    tempo: 1.0,
    pitchSemitones: 0,
    loopEnabled: false,
    loopStartSec: 0,
    loopEndSec: 0,
  };

  private startWallTime = 0;
  private startOffsetSec = 0;
  private rafId: number | null = null;
  private onStateUpdate: ((s: StemMixerPlaybackState) => void) | null = null;

  subscribe(cb: (s: StemMixerPlaybackState) => void) {
    this.onStateUpdate = cb;
    cb({ ...this.playbackState });
  }

  private notify() {
    this.onStateUpdate?.({ ...this.playbackState });
  }

  loadStems(stems: StemTrackData[], channels: StemChannelMix[]) {
    this.stop();
    this.stems = stems;
    this.channels = channels;
    this.buffers.clear();

    const durationSec = stems.reduce((max, s) => Math.max(max, s.durationSec), 0);
    this.playbackState = {
      ...this.playbackState,
      isPlaying: false,
      positionSec: 0,
      durationSec,
      loopStartSec: 0,
      loopEndSec: durationSec,
    };
    this.notify();
  }

  updateChannels(channels: StemChannelMix[]) {
    this.channels = channels;
    const anySolo = channels.some((c) => c.isSolo);
    channels.forEach((ch) => {
      const node = this.gainNodes.get(ch.role);
      if (node && this.ctx) {
        const audible = anySolo ? ch.isSolo : !ch.isMuted;
        node.gain.setTargetAtTime(audible ? ch.volume : 0, this.ctx.currentTime, 0.015);
      }
    });
  }

  setTempo(tempo: number) {
    const clamped = Math.max(0.5, Math.min(1.5, tempo));
    const currentPos = this.getCurrentPositionSec();
    this.playbackState.tempo = clamped;
    if (this.playbackState.isPlaying) {
      this.play(currentPos);
    } else {
      this.notify();
    }
  }

  setPitchSemitones(semitones: number) {
    const clamped = Math.max(-6, Math.min(6, semitones));
    const currentPos = this.getCurrentPositionSec();
    this.playbackState.pitchSemitones = clamped;
    if (this.playbackState.isPlaying) {
      this.play(currentPos);
    } else {
      this.notify();
    }
  }

  setAbLoop(enabled: boolean, startSec: number, endSec: number) {
    this.playbackState.loopEnabled = enabled;
    this.playbackState.loopStartSec = Math.max(0, startSec);
    this.playbackState.loopEndSec = Math.min(this.playbackState.durationSec, Math.max(startSec + 0.2, endSec));
    if (this.playbackState.isPlaying) {
      const pos = this.getCurrentPositionSec();
      this.play(pos);
    } else {
      this.notify();
    }
  }

  seek(positionSec: number) {
    const clamped = Math.max(0, Math.min(this.playbackState.durationSec, positionSec));
    this.playbackState.positionSec = clamped;
    if (this.playbackState.isPlaying) {
      this.play(clamped);
    } else {
      this.notify();
    }
  }

  private ensureBuffers(ctx: AudioContext) {
    if (this.buffers.size === this.stems.length && this.stems.length > 0) return;
    this.buffers.clear();
    for (const stem of this.stems) {
      const buf = ctx.createBuffer(2, stem.left.length, stem.sampleRate);
      buf.getChannelData(0).set(stem.left);
      buf.getChannelData(1).set(stem.right);
      this.buffers.set(stem.role, buf);
    }
  }

  play(offsetSec = this.playbackState.positionSec) {
    if (this.stems.length === 0) return;
    this.stopSourcesOnly();

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.ensureBuffers(this.ctx);

    const pitchFactor = Math.pow(2, this.playbackState.pitchSemitones / 12);
    const effectiveRate = this.playbackState.tempo * pitchFactor;
    const anySolo = this.channels.some((c) => c.isSolo);

    this.gainNodes.clear();
    this.sources.clear();

    const safeOffset = Math.max(0, Math.min(this.playbackState.durationSec - 0.05, offsetSec));

    for (const stem of this.stems) {
      const audioBuf = this.buffers.get(stem.role);
      if (!audioBuf) continue;
      const ch = this.channels.find((c) => c.role === stem.role);
      const audible = ch ? (anySolo ? ch.isSolo : !ch.isMuted) : true;
      const vol = audible ? (ch?.volume ?? 1) : 0;

      const gain = this.ctx.createGain();
      gain.gain.value = vol;
      gain.connect(this.ctx.destination);

      const src = this.ctx.createBufferSource();
      src.buffer = audioBuf;
      src.playbackRate.value = effectiveRate;
      if (this.playbackState.loopEnabled && this.playbackState.loopEndSec > this.playbackState.loopStartSec) {
        src.loop = true;
        src.loopStart = this.playbackState.loopStartSec;
        src.loopEnd = this.playbackState.loopEndSec;
      }
      src.connect(gain);
      src.start(0, safeOffset);

      this.gainNodes.set(stem.role, gain);
      this.sources.set(stem.role, src);
    }

    this.startWallTime = this.ctx.currentTime;
    this.startOffsetSec = safeOffset;
    this.playbackState.isPlaying = true;
    this.playbackState.positionSec = safeOffset;
    this.startTicker();
    this.notify();
  }

  pause() {
    if (!this.playbackState.isPlaying) return;
    this.playbackState.positionSec = this.getCurrentPositionSec();
    this.stopSourcesOnly();
    this.playbackState.isPlaying = false;
    this.stopTicker();
    this.notify();
  }

  stop() {
    this.stopSourcesOnly();
    this.stopTicker();
    this.playbackState.isPlaying = false;
    this.playbackState.positionSec = 0;
    this.notify();
  }

  private stopSourcesOnly() {
    this.sources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore already stopped
      }
    });
    this.sources.clear();
  }

  private getCurrentPositionSec(): number {
    if (!this.playbackState.isPlaying || !this.ctx) {
      return this.playbackState.positionSec;
    }
    const pitchFactor = Math.pow(2, this.playbackState.pitchSemitones / 12);
    const rate = this.playbackState.tempo * pitchFactor;
    let pos = this.startOffsetSec + (this.ctx.currentTime - this.startWallTime) * rate;
    if (this.playbackState.loopEnabled && this.playbackState.loopEndSec > this.playbackState.loopStartSec) {
      const span = this.playbackState.loopEndSec - this.playbackState.loopStartSec;
      if (pos >= this.playbackState.loopEndSec) {
        pos = this.playbackState.loopStartSec + ((pos - this.playbackState.loopStartSec) % span);
      }
    } else if (pos >= this.playbackState.durationSec) {
      pos = this.playbackState.durationSec;
    }
    return pos;
  }

  private startTicker() {
    this.stopTicker();
    const tick = () => {
      if (!this.playbackState.isPlaying) return;
      const pos = this.getCurrentPositionSec();
      this.playbackState.positionSec = pos;
      if (!this.playbackState.loopEnabled && pos >= this.playbackState.durationSec) {
        this.stop();
        return;
      }
      this.notify();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopTicker() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  exportCustomMixWav(channels: StemChannelMix[], singleRole?: StemRole): Blob | null {
    if (this.stems.length === 0) return null;
    const sampleRate = this.stems[0].sampleRate;
    const maxLen = this.stems.reduce((m, s) => Math.max(m, s.left.length), 0);
    const mixL = new Float32Array(maxLen);
    const mixR = new Float32Array(maxLen);
    const anySolo = channels.some((c) => c.isSolo);

    for (const stem of this.stems) {
      if (singleRole && stem.role !== singleRole) continue;
      const ch = channels.find((c) => c.role === stem.role);
      const audible = singleRole ? true : ch ? (anySolo ? ch.isSolo : !ch.isMuted) : true;
      const vol = singleRole ? 1.0 : audible ? (ch?.volume ?? 1) : 0;
      if (vol <= 0) continue;

      for (let i = 0; i < stem.left.length; i++) {
        mixL[i] = Math.max(-1, Math.min(1, mixL[i] + stem.left[i] * vol));
        mixR[i] = Math.max(-1, Math.min(1, mixR[i] + stem.right[i] * vol));
      }
    }

    return encodeStereoWav(mixL, mixR, sampleRate, 16);
  }
}
