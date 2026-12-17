# NUX MG-400 MIDI & SysEx Protocol Mapping

Dokumen ini menjadi referensi mapping MIDI Control Change (CC) & System Exclusive (SysEx) untuk **MG-400 QuickTone Companion**.
Karena perbedaan minor antar revisi firmware NUX MG-400, gunakan panel **SysEx / MIDI Monitor** bawaan aplikasi (atau packet capture USB dari QuickTone Desktop) untuk memverifikasi kolom bertanda `[VERIFY]`.

---

## 1. Identifikasi Hardware USB
- **Vendor ID (VID):** `0x1FC9` (NXP Semiconductors / Cherub-NUX)
- **Product ID (PID):** Terbaca otomatis saat perangkat terhubung via USB OTG (`[VERIFY]` sesuai firmware)
- **USB Interface Classes:**
  - USB Audio Class 1.0 / 2.0 (Stereo Input / Stereo Output, 48 kHz)
  - USB MIDI Streaming (`Class 1`, `Subclass 3`)
- **MIDI Channel Default:** Channel `1` (`0xB0` / `0xC0` pada channel indeks `0`)

---

## 2. Global & USB Routing Control Change (CC)

| CC# | Fungsi | Range Nilai | Keterangan | Status |
|---|---|---|---|---|
| `CC#60` | Patch Select | `0 - 71` | Memilih slot Patch (`01A` hingga `18D`) | `[VERIFY]` |
| `CC#64` | Patch Level | `0 - 99` | Volume output patch aktif | `[VERIFY]` |
| `CC#67` | USB Audio Routing | `0, 1, 2` | `0`: Normal (Wet Stereo), `1`: Dry Out, `2`: Reamp | `[VERIFY]` |
| `CC#68` | USB Record Level | `0 - 24` | Gain level perekaman USB Audio (`-12 dB .. +12 dB`) | `[VERIFY]` |
| `CC#69` | USB Playback Level | `0 - 24` | Volume playback audio USB dari host ke MG-400 | `[VERIFY]` |
| `CC#127` | Expression Pedal | `0 - 127` | Kontrol pedal ekspresi / Wah real-time | `[VERIFY]` |

---

## 3. Mapping CC per Signal Block

| Blok | Block ID (Hex) | CC Model Select | Parameter & CC# | Range | Status |
|---|---|---|---|---|---|
| **WAH** | `0x00` | `CC#61` `[VERIFY]` | `CC#62`: Position | `0 - 99` | `[VERIFY]` |
| **CMP** | `0x01` | `CC#01` | `CC#11`: Level, `CC#12`: Sustain | `0 - 99` | `[VERIFY]` |
| **EFX** | `0x02` | `CC#02` | `CC#17`: Level, `CC#18`: Drive, `CC#20`: Tone | `0 - 99` | `[VERIFY]` |
| **AMP** | `0x03` | `CC#03` | `CC#23`: Gain, `CC#24`: Presence, `CC#25`: Level, `CC#26`: Bass, `CC#27`: Mid, `CC#28`: Treble | `0 - 99` | `[VERIFY]` |
| **IR/Cab** | `0x04` | `CC#09` | `CC#10`: Mic Type (`0..4`), `CC#59`: Mic Pos (`0..2`) | `0 - 4` / `0 - 99` | `[VERIFY]` |
| **EQ** | `0x05` | `CC#04` | `CC#29`: 100Hz, `CC#31`: 500Hz, `CC#33`: 2.6kHz, `CC#34`: 6.4kHz | `0 - 99` | `[VERIFY]` |
| **MOD** | `0x06` | `CC#06` | `CC#41`: Rate, `CC#42`: Depth, `CC#43`: Mix | `0 - 99` | `[VERIFY]` |
| **DLY** | `0x07` | `CC#07` | `CC#47`: Time, `CC#48`: Feedback, `CC#49`: Mix | `0 - 99` | `[VERIFY]` |
| **RVB** | `0x08` | `CC#08` | `CC#53`: Mix, `CC#54`: Decay, `CC#55`: Tone | `0 - 99` | `[VERIFY]` |
| **MASTER** | `0x09` | `CC#65` `[VERIFY]` | `CC#64`: Patch Level, `CC#68`: USB Rec Level | `0 - 99` / `0 - 24` | `[VERIFY]` |

---

## 4. Template Format SysEx NUX MG-400

```text
F0  00 11 22  66  [CMD]  [SUB_CMD]  [DATA...]  F7
│   └──────┘  │    │        │          │        └─ End of SysEx
│   Mfr ID    │    │        │          └─ Payload parameter / nama patch / IR
│             │    │        └─ Block ID / Patch Index / Offset
│             │    └─ Command (0x00=Inquiry, 0x10=Block Toggle, 0x20=Patch Dump, 0x30=Reorder)
│             └─ Device Family ID (Verify pada unit MG-400 Anda)
└─ Start of SysEx
```

### Contoh Frame SysEx
1. **Device Inquiry / Handshake:**
   `TX: F0 00 11 22 66 00 00 00 00 F7`
2. **Toggle Block On/Off (Contoh: AMP `0x03` ON `0x01`):**
   `TX: F0 00 11 22 66 10 03 01 F7`
3. **Update Signal Chain Block Order (10-byte array):**
   `TX: F0 00 11 22 66 30 [B0 B1 B2 B3 B4 B5 B6 B7 B8 B9] F7`
4. **Request Current Patch Dump:**
   `TX: F0 00 11 22 66 20 00 F7`
