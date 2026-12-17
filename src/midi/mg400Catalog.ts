import { Mg400Preset, SignalBlockState, SignalBlockType } from '../types/mg400';

export function formatSlotCode(slotIndex: number): string {
  const clamped = Math.max(0, Math.min(71, slotIndex));
  const bank = Math.floor(clamped / 4) + 1;
  const letter = ['A', 'B', 'C', 'D'][clamped % 4];
  return `${String(bank).padStart(2, '0')}${letter}`;
}

export function createDefaultBlocks(): SignalBlockState[] {
  return [
    {
      type: 'WAH',
      displayName: 'Wah / Filter',
      shortLabel: 'WAH',
      accentColor: '#EAB308',
      blockIdByte: 0x00,
      modelCc: 61,
      enabled: false,
      selectedModelIndex: 0,
      availableModels: ['Clyde Wah', 'Cry Wah', 'V847 Wah'],
      parameters: [
        { id: 'wah_pos', label: 'Position', value: 50, defaultValue: 50, min: 0, max: 99, midiCc: 62 },
      ],
    },
    {
      type: 'CMP',
      displayName: 'Compressor',
      shortLabel: 'CMP',
      accentColor: '#06B6D4',
      blockIdByte: 0x01,
      modelCc: 1,
      enabled: true,
      selectedModelIndex: 0,
      availableModels: ['Rose Comp', 'K Comp', 'Studio Comp'],
      parameters: [
        { id: 'cmp_sustain', label: 'Sustain', value: 45, defaultValue: 45, min: 0, max: 99, midiCc: 12 },
        { id: 'cmp_level', label: 'Level', value: 62, defaultValue: 62, min: 0, max: 99, midiCc: 11 },
      ],
    },
    {
      type: 'EFX',
      displayName: 'Drive / EFX',
      shortLabel: 'EFX',
      accentColor: '#22C55E',
      blockIdByte: 0x02,
      modelCc: 2,
      enabled: true,
      selectedModelIndex: 3,
      availableModels: ['Dist+', 'RC Boost', 'AC Boost', 'TS Screamer', 'Morning Drive', 'Crunch', 'Katana Boost'],
      parameters: [
        { id: 'efx_drive', label: 'Drive', value: 38, defaultValue: 38, min: 0, max: 99, midiCc: 18 },
        { id: 'efx_tone', label: 'Tone', value: 58, defaultValue: 58, min: 0, max: 99, midiCc: 20 },
        { id: 'efx_level', label: 'Level', value: 68, defaultValue: 68, min: 0, max: 99, midiCc: 17 },
      ],
    },
    {
      type: 'AMP',
      displayName: 'Amp Model',
      shortLabel: 'AMP',
      accentColor: '#EF4444',
      blockIdByte: 0x03,
      modelCc: 3,
      enabled: true,
      selectedModelIndex: 4,
      availableModels: ['Jazz Clean', 'Deluxe Rvb', 'Twin Rvb', 'AC30 Top', 'Plexi 100', 'JCM800', 'Rectifier', '5150 III'],
      parameters: [
        { id: 'amp_gain', label: 'Gain', value: 60, defaultValue: 60, min: 0, max: 99, midiCc: 23 },
        { id: 'amp_master', label: 'Level', value: 72, defaultValue: 72, min: 0, max: 99, midiCc: 25 },
        { id: 'amp_bass', label: 'Bass', value: 52, defaultValue: 52, min: 0, max: 99, midiCc: 26 },
        { id: 'amp_mid', label: 'Mid', value: 58, defaultValue: 58, min: 0, max: 99, midiCc: 27 },
        { id: 'amp_treble', label: 'Treble', value: 64, defaultValue: 64, min: 0, max: 99, midiCc: 28 },
        { id: 'amp_pres', label: 'Presence', value: 54, defaultValue: 54, min: 0, max: 99, midiCc: 24 },
      ],
    },
    {
      type: 'IR',
      displayName: 'Cab / IR Loader',
      shortLabel: 'IR',
      accentColor: '#F59E0B',
      blockIdByte: 0x04,
      modelCc: 9,
      enabled: true,
      selectedModelIndex: 2,
      availableModels: ['1x12 Twin', '2x12 AC30', '4x12 Greenback', '4x12 V30', 'User IR Slot 1'],
      parameters: [
        { id: 'ir_mic', label: 'Mic Type', value: 1, defaultValue: 1, min: 0, max: 4, midiCc: 10 },
        { id: 'ir_pos', label: 'Mic Pos', value: 1, defaultValue: 1, min: 0, max: 2, midiCc: 59 },
        { id: 'ir_lowcut', label: 'Low Cut', value: 25, defaultValue: 25, min: 0, max: 99, midiCc: 70 },
      ],
    },
    {
      type: 'EQ',
      displayName: 'Graphic EQ',
      shortLabel: 'EQ',
      accentColor: '#3B82F6',
      blockIdByte: 0x05,
      modelCc: 4,
      enabled: false,
      selectedModelIndex: 0,
      availableModels: ['6-Band EQ', 'Para EQ'],
      parameters: [
        { id: 'eq_100', label: '100 Hz', value: 50, defaultValue: 50, min: 0, max: 99, midiCc: 29 },
        { id: 'eq_500', label: '500 Hz', value: 50, defaultValue: 50, min: 0, max: 99, midiCc: 31 },
        { id: 'eq_2k6', label: '2.6 kHz', value: 50, defaultValue: 50, min: 0, max: 99, midiCc: 33 },
        { id: 'eq_6k4', label: '6.4 kHz', value: 50, defaultValue: 50, min: 0, max: 99, midiCc: 34 },
      ],
    },
    {
      type: 'MOD',
      displayName: 'Modulation',
      shortLabel: 'MOD',
      accentColor: '#A855F7',
      blockIdByte: 0x06,
      modelCc: 6,
      enabled: false,
      selectedModelIndex: 1,
      availableModels: ['CE-1 Chorus', 'Stereo Chorus', 'Flanger', 'Phase 90', 'U-Vibe', 'Tremolo'],
      parameters: [
        { id: 'mod_rate', label: 'Rate', value: 42, defaultValue: 42, min: 0, max: 99, midiCc: 41 },
        { id: 'mod_depth', label: 'Depth', value: 55, defaultValue: 55, min: 0, max: 99, midiCc: 42 },
        { id: 'mod_mix', label: 'Mix', value: 48, defaultValue: 48, min: 0, max: 99, midiCc: 43 },
      ],
    },
    {
      type: 'DLY',
      displayName: 'Delay',
      shortLabel: 'DLY',
      accentColor: '#14B8A6',
      blockIdByte: 0x07,
      modelCc: 7,
      enabled: true,
      selectedModelIndex: 2,
      availableModels: ['Analog Delay', 'Digital Delay', 'Tape Echo', 'Pan Delay'],
      parameters: [
        { id: 'dly_time', label: 'Time', value: 46, defaultValue: 46, min: 0, max: 99, midiCc: 47 },
        { id: 'dly_fb', label: 'Feedback', value: 36, defaultValue: 36, min: 0, max: 99, midiCc: 48 },
        { id: 'dly_mix', label: 'Mix', value: 28, defaultValue: 28, min: 0, max: 99, midiCc: 49 },
      ],
    },
    {
      type: 'RVB',
      displayName: 'Reverb',
      shortLabel: 'RVB',
      accentColor: '#6366F1',
      blockIdByte: 0x08,
      modelCc: 8,
      enabled: true,
      selectedModelIndex: 1,
      availableModels: ['Room', 'Hall', 'Plate', 'Spring', 'Shimmer'],
      parameters: [
        { id: 'rvb_decay', label: 'Decay', value: 44, defaultValue: 44, min: 0, max: 99, midiCc: 54 },
        { id: 'rvb_tone', label: 'Tone', value: 56, defaultValue: 56, min: 0, max: 99, midiCc: 55 },
        { id: 'rvb_mix', label: 'Mix', value: 26, defaultValue: 26, min: 0, max: 99, midiCc: 53 },
      ],
    },
    {
      type: 'MASTER',
      displayName: 'Patch / Master',
      shortLabel: 'VOL',
      accentColor: '#94A3B8',
      blockIdByte: 0x09,
      modelCc: 65,
      enabled: true,
      selectedModelIndex: 0,
      availableModels: ['Studio Direct', 'Combo Front', 'Stack Rear'],
      parameters: [
        { id: 'patch_level', label: 'Patch Vol', value: 75, defaultValue: 75, min: 0, max: 99, midiCc: 64 },
        { id: 'usb_rec_lvl', label: 'USB Rec', value: 12, defaultValue: 12, min: 0, max: 24, midiCc: 68 },
      ],
    },
  ];
}

export function createFactoryPresets(): Mg400Preset[] {
  const plexi = createDefaultBlocks();
  const clean = createDefaultBlocks().map((b) => {
    if (b.type === 'EFX') return { ...b, enabled: false };
    if (b.type === 'AMP') {
      return {
        ...b,
        selectedModelIndex: 0,
        parameters: b.parameters.map((p) =>
          p.id === 'amp_gain' ? { ...p, value: 28 } : p
        ),
      };
    }
    if (b.type === 'MOD') return { ...b, enabled: true };
    return b;
  });

  const highGain = createDefaultBlocks().map((b) => {
    if (b.type === 'EFX') {
      return {
        ...b,
        selectedModelIndex: 3,
        parameters: b.parameters.map((p) =>
          p.id === 'efx_drive' ? { ...p, value: 15 } : p.id === 'efx_level' ? { ...p, value: 85 } : p
        ),
      };
    }
    if (b.type === 'AMP') {
      return {
        ...b,
        selectedModelIndex: 6,
        parameters: b.parameters.map((p) =>
          p.id === 'amp_gain' ? { ...p, value: 76 } : p.id === 'amp_mid' ? { ...p, value: 44 } : p
        ),
      };
    }
    if (b.type === 'IR') return { ...b, selectedModelIndex: 3 };
    return b;
  });

  return [
    {
      slotIndex: 0,
      slotCode: formatSlotCode(0),
      name: 'Plexi British Crunch',
      blocks: plexi,
      updatedAtMs: Date.now(),
    },
    {
      slotIndex: 1,
      slotCode: formatSlotCode(1),
      name: 'JC-120 Stereo Chorus',
      blocks: clean,
      updatedAtMs: Date.now() - 60_000,
    },
    {
      slotIndex: 2,
      slotCode: formatSlotCode(2),
      name: 'Modern Recto Lead',
      blocks: highGain,
      updatedAtMs: Date.now() - 120_000,
    },
  ];
}

export function resetBlockToDefault(block: SignalBlockState): SignalBlockState {
  const fresh = createDefaultBlocks().find((b) => b.type === block.type);
  if (!fresh) return block;
  return {
    ...fresh,
    parameters: block.parameters.map((p) => ({ ...p, value: p.defaultValue })),
  };
}

export function getBlockOrderByteArray(blocks: SignalBlockState[]): number[] {
  const map: Record<SignalBlockType, number> = {
    WAH: 0x00,
    CMP: 0x01,
    EFX: 0x02,
    AMP: 0x03,
    IR: 0x04,
    EQ: 0x05,
    MOD: 0x06,
    DLY: 0x07,
    RVB: 0x08,
    MASTER: 0x09,
  };
  return blocks.map((b) => map[b.type]);
}
