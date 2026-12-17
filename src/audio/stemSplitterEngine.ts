import { StemTrackData } from '../types/mg400';

export interface SplitProgressCallback {
  (percent: number, stage: string): void;
}

/**
 * Offline Audio Stem Separator using Web Audio decoding + Mid/Side & multiband DSP filtering.
 * Separates an audio buffer into 4 stems (Vocals, Guitar, Bass, Drums/Backing) asynchronously.
 */
export async function separateAudioFileIntoStems(
  file: File,
  onProgress: SplitProgressCallback
): Promise<StemTrackData[]> {
  onProgress(8, 'Membaca file audio lokal...');
  const arrayBuffer = await file.arrayBuffer();

  const ctx = new AudioContext();
  try {
    onProgress(22, 'Dekode PCM stereo...');
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const sampleRate = decoded.sampleRate;
    const length = decoded.length;
    const leftIn = decoded.getChannelData(0);
    const rightIn = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : leftIn;

    return await runDspSeparation(leftIn, rightIn, sampleRate, length, onProgress);
  } finally {
    await ctx.close();
  }
}

/**
 * Generates an interactive 16-second practice backing track (rock groove in E minor)
 * so users can immediately test the 4-stem mixer, A-B loop, and overdub recorder without uploading a file.
 */
export async function generatePracticeStemSession(
  onProgress: SplitProgressCallback
): Promise<StemTrackData[]> {
  const sampleRate = 44100;
  const durationSec = 16;
  const length = sampleRate * durationSec;

  onProgress(15, 'Menyiapkan stem latihan 4-track...');
  const vocalsL = new Float32Array(length);
  const vocalsR = new Float32Array(length);
  const guitarL = new Float32Array(length);
  const guitarR = new Float32Array(length);
  const bassL = new Float32Array(length);
  const bassR = new Float32Array(length);
  const drumsL = new Float32Array(length);
  const drumsR = new Float32Array(length);

  const bpm = 110;
  const beatSamples = Math.floor((60 / bpm) * sampleRate);
  const eighthSamples = Math.floor(beatSamples / 2);

  // Bass & Rhythm progression: E2 -> G2 -> A2 -> B2
  const bassFreqs = [82.41, 98.0, 110.0, 123.47];
  const gtrFreqs = [164.81, 196.0, 220.0, 246.94];

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(i / (beatSamples * 4)) % 4;
    const posInBeat = i % beatSamples;
    const posInEighth = i % eighthSamples;

    // 1. Drums (Kick on 1/3, Snare on 2/4, HiHat on 8ths)
    const beatNum = Math.floor(i / beatSamples) % 4;
    let drumSample = 0;
    if ((beatNum === 0 || beatNum === 2) && posInBeat < sampleRate * 0.14) {
      const kt = posInBeat / sampleRate;
      const pitchEnv = 120 * Math.exp(-kt * 28) + 48;
      drumSample += Math.sin(2 * Math.PI * pitchEnv * kt) * Math.exp(-kt * 14) * 0.72;
    }
    if ((beatNum === 1 || beatNum === 3) && posInBeat < sampleRate * 0.16) {
      const st = posInBeat / sampleRate;
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      const white = (noise - Math.floor(noise)) * 2 - 1;
      drumSample += (white * 0.65 + Math.sin(2 * Math.PI * 185 * st) * 0.35) * Math.exp(-st * 18) * 0.52;
    }
    if (posInEighth < sampleRate * 0.045) {
      const ht = posInEighth / sampleRate;
      const noise = Math.sin((i + 97) * 78.233) * 43758.5453;
      const white = (noise - Math.floor(noise)) * 2 - 1;
      drumSample += white * Math.exp(-ht * 55) * 0.18;
    }
    drumsL[i] = drumSample;
    drumsR[i] = drumSample * 0.96;

    // 2. Bass (picked root 8th notes)
    const bf = bassFreqs[barIdx];
    const bt = posInEighth / sampleRate;
    const bassEnv = Math.exp(-bt * 4.5);
    const bassTone = (Math.sin(2 * Math.PI * bf * t) * 0.75 + Math.sin(4 * Math.PI * bf * t) * 0.25) * bassEnv * 0.55;
    bassL[i] = bassTone;
    bassR[i] = bassTone;

    // 3. Lead/Rhythm Guitar (stereo doubled crunch power chord)
    const gf = gtrFreqs[barIdx];
    const gt = posInBeat / sampleRate;
    const gEnv = Math.exp(-gt * 3.0);
    const rawGtr = Math.sin(2 * Math.PI * gf * t) + 0.6 * Math.sin(2 * Math.PI * (gf * 1.5) * t);
    const clippedGtr = Math.tanh(rawGtr * 2.4) * gEnv * 0.32;
    guitarL[i] = clippedGtr;
    guitarR[i] = Math.tanh((Math.sin(2 * Math.PI * gf * (t + 0.004)) + 0.6 * Math.sin(2 * Math.PI * (gf * 1.5) * (t + 0.004))) * 2.4) * gEnv * 0.32;

    // 4. Vocal guide melody (smooth synth-vocal formant)
    const melodyNotes = [329.63, 392.0, 440.0, 493.88];
    const vf = melodyNotes[barIdx];
    const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t);
    const vEnv = 0.5 - 0.5 * Math.cos(2 * Math.PI * (posInBeat / beatSamples));
    const vox = Math.sin(2 * Math.PI * vf * vib * t) * 0.26 * (0.4 + 0.6 * vEnv);
    vocalsL[i] = vox;
    vocalsR[i] = vox;
  }

  onProgress(100, 'Selesai');
  return [
    { role: 'VOCALS', label: 'Vokal', sampleRate, durationSec, left: vocalsL, right: vocalsR },
    { role: 'GUITAR', label: 'Gitar', sampleRate, durationSec, left: guitarL, right: guitarR },
    { role: 'BASS', label: 'Bass', sampleRate, durationSec, left: bassL, right: bassR },
    { role: 'DRUMS', label: 'Drum / Backing', sampleRate, durationSec, left: drumsL, right: drumsR },
  ];
}

async function runDspSeparation(
  leftIn: Float32Array,
  rightIn: Float32Array,
  sampleRate: number,
  length: number,
  onProgress: SplitProgressCallback
): Promise<StemTrackData[]> {
  const vocalsL = new Float32Array(length);
  const vocalsR = new Float32Array(length);
  const guitarL = new Float32Array(length);
  const guitarR = new Float32Array(length);
  const bassL = new Float32Array(length);
  const bassR = new Float32Array(length);
  const drumsL = new Float32Array(length);
  const drumsR = new Float32Array(length);

  // Filter coefficients
  const alphaBass = (2 * Math.PI * 190) / sampleRate;
  const alphaVoxLow = (2 * Math.PI * 320) / sampleRate;
  const alphaVoxHigh = (2 * Math.PI * 3600) / sampleRate;
  const alphaDrumHi = (2 * Math.PI * 5200) / sampleRate;

  let lpBass = 0;
  let lpVoxLow = 0;
  let lpVoxHigh = 0;
  let lpDrumHi = 0;
  let prevMid = 0;
  let envFast = 0;
  let envSlow = 0;

  const chunkSize = 65536;
  for (let start = 0; start < length; start += chunkSize) {
    const end = Math.min(length, start + chunkSize);
    for (let i = start; i < end; i++) {
      const l = leftIn[i];
      const r = rightIn[i];
      const mid = 0.5 * (l + r);
      const side = 0.5 * (l - r);

      // Bass (< 190 Hz mono center)
      lpBass += alphaBass * (mid - lpBass);
      bassL[i] = lpBass * 1.15;
      bassR[i] = lpBass * 1.15;

      // Vocal center bandpass (320 Hz - 3600 Hz center-panned)
      lpVoxLow += alphaVoxLow * (mid - lpVoxLow);
      lpVoxHigh += alphaVoxHigh * (mid - lpVoxHigh);
      const voxBand = lpVoxHigh - lpVoxLow;
      const sidePenalty = Math.min(1, Math.abs(side) * 2.2);
      const voxSample = voxBand * (1 - sidePenalty * 0.55);
      vocalsL[i] = voxSample;
      vocalsR[i] = voxSample;

      // Drums: percussive transient + sub punch + high-hat air
      const absMid = Math.abs(mid - prevMid);
      prevMid = mid;
      envFast = envFast * 0.85 + absMid * 0.15;
      envSlow = envSlow * 0.992 + absMid * 0.008;
      const transientGain = envFast > envSlow * 1.35 ? 1.0 : 0.25;
      lpDrumHi += alphaDrumHi * (mid - lpDrumHi);
      const hiHat = mid - lpDrumHi;
      const drumSig = lpBass * 0.35 * transientGain + hiHat * 0.85 + mid * 0.22 * transientGain;
      drumsL[i] = drumSig;
      drumsR[i] = drumSig;

      // Guitar: stereo side energy + upper-mid harmonic residue
      guitarL[i] = (l - vocalsL[i] * 0.6 - bassL[i] * 0.7) * 0.85 + side * 0.65;
      guitarR[i] = (r - vocalsR[i] * 0.6 - bassR[i] * 0.7) * 0.85 - side * 0.65;
    }

    const pct = 25 + Math.round(((end / length) * 70));
    onProgress(pct, `Memisahkan stem (${pct}%)...`);
    // Yield to browser UI thread to keep progress bar & animations silky smooth
    await new Promise((res) => setTimeout(res, 0));
  }

  onProgress(100, 'Pemisahan 4 stem selesai');
  const durationSec = length / sampleRate;
  return [
    { role: 'VOCALS', label: 'Vokal', sampleRate, durationSec, left: vocalsL, right: vocalsR },
    { role: 'GUITAR', label: 'Gitar', sampleRate, durationSec, left: guitarL, right: guitarR },
    { role: 'BASS', label: 'Bass', sampleRate, durationSec, left: bassL, right: bassR },
    { role: 'DRUMS', label: 'Drum / Backing', sampleRate, durationSec, left: drumsL, right: drumsR },
  ];
}
