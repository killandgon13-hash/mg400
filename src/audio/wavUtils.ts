export interface WavHeaderInfo {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  numFrames: number;
  isValidRiff: boolean;
}

export function parseWavHeader(buffer: ArrayBuffer): WavHeaderInfo {
  const view = new DataView(buffer);
  if (buffer.byteLength < 44) {
    return { sampleRate: 0, channels: 0, bitDepth: 0, numFrames: 0, isValidRiff: false };
  }
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    return { sampleRate: 0, channels: 0, bitDepth: 0, numFrames: 0, isValidRiff: false };
  }

  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitDepth = view.getUint16(34, true);

  // Locate 'data' chunk robustly
  let offset = 12;
  let dataSize = 0;
  while (offset + 8 <= buffer.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (id === 'data') {
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  const bytesPerFrame = channels * (bitDepth / 8);
  const numFrames = bytesPerFrame > 0 ? Math.floor(dataSize / bytesPerFrame) : 0;

  return {
    sampleRate,
    channels,
    bitDepth,
    numFrames,
    isValidRiff: true,
  };
}

export function encodeStereoWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  bitDepth: 16 | 24 = 16
): Blob {
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = bitDepth / 8;
  const blockAlign = 2 * bytesPerSample;
  const dataByteLength = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 2, true); // Stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  if (bitDepth === 24) {
    for (let i = 0; i < numFrames; i++) {
      const l = Math.max(-1, Math.min(1, left[i]));
      const r = Math.max(-1, Math.min(1, right[i]));
      const li = Math.round(l * 8388607);
      const ri = Math.round(r * 8388607);
      view.setUint8(offset, li & 0xff);
      view.setUint8(offset + 1, (li >> 8) & 0xff);
      view.setUint8(offset + 2, (li >> 16) & 0xff);
      view.setUint8(offset + 3, ri & 0xff);
      view.setUint8(offset + 4, (ri >> 8) & 0xff);
      view.setUint8(offset + 5, (ri >> 16) & 0xff);
      offset += 6;
    }
  } else {
    for (let i = 0; i < numFrames; i++) {
      const l = Math.max(-1, Math.min(1, left[i]));
      const r = Math.max(-1, Math.min(1, right[i]));
      view.setInt16(offset, Math.round(l * 32767), true);
      view.setInt16(offset + 2, Math.round(r * 32767), true);
      offset += 4;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
