import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  accentColor: string;
  midiCc: number;
  onChange: (next: number) => void;
  size?: number;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  accentColor,
  midiCc,
  onChange,
  size = 72,
}) => {
  const dragStartRef = useRef<{ y: number; startVal: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const range = Math.max(1, max - min);
  const fraction = Math.max(0, Math.min(1, (value - min) / range));

  const startAngleDeg = 135;
  const sweepDeg = 270;
  const activeAngleDeg = startAngleDeg + fraction * sweepDeg;

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 7;

  const polarToCartesian = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number, r: number) => {
    const start = polarToCartesian(startDeg, r);
    const end = polarToCartesian(endDeg, r);
    const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  };

  const notchStart = polarToCartesian(activeAngleDeg, radius * 0.3);
  const notchEnd = polarToCartesian(activeAngleDeg, radius - 5);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, startVal: value };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStartRef.current) return;
    const dy = dragStartRef.current.y - e.clientY;
    const delta = Math.round((dy / 160) * range);
    const next = Math.max(min, Math.min(max, dragStartRef.current.startVal + delta));
    if (next !== value) {
      onChange(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  return (
    <div
      className="flex flex-col items-center select-none"
      title="Drag vertikal untuk ubah nilai, double-click untuk reset"
    >
      <svg
        width={size}
        height={size}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(max, value + 1));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(min, value - 1));
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        className={`cursor-ns-resize touch-none outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-full transition-transform duration-150 ${
          isDragging ? 'scale-105' : ''
        }`}
      >
        <path
          d={describeArc(startAngleDeg, startAngleDeg + sweepDeg, radius)}
          fill="none"
          stroke="#252C38"
          strokeWidth={5}
          strokeLinecap="round"
        />
        {fraction > 0 && (
          <path
            d={describeArc(startAngleDeg, activeAngleDeg, radius)}
            fill="none"
            stroke={accentColor}
            strokeWidth={5}
            strokeLinecap="round"
          />
        )}
        <circle cx={cx} cy={cy} r={radius - 6} fill="#181C24" stroke="#2D3544" strokeWidth={1.25} />
        <line
          x1={notchStart.x}
          y1={notchStart.y}
          x2={notchEnd.x}
          y2={notchEnd.y}
          stroke="#F8FAFC"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      </svg>

      <div className="mt-1.5 text-center">
        <div className="font-mono text-sm font-semibold text-white tabular-nums">{value}</div>
        <div className="text-xs font-medium text-slate-300">{label}</div>
        <div className="font-mono text-[10px] text-slate-500 tabular-nums">CC#{midiCc}</div>
      </div>
    </div>
  );
};
