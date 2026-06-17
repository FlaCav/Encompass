interface RingProps {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  top?: string;
  main: string;
  sub?: string;
}

/** A circular progress ring with centered text (CalAI/Lifesum style). */
export function Ring({ value, max, size = 112, stroke = 11, color = 'var(--accent)', top, main, sub }: RingProps) {
  const pct = max > 0 ? Math.max(0, Math.min(value / max, 1)) : 0;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  const center = size / 2;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={center} cy={center} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <circle
          cx={center}
          cy={center}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="ring-center">
        {top && <div className="ring-top">{top}</div>}
        <div className="ring-main">{main}</div>
        {sub && <div className="ring-sub">{sub}</div>}
      </div>
    </div>
  );
}
