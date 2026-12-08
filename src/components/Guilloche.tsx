// Fine-line rosette like the security print on rupee notes and stamp paper. Deterministic, built once.
function band(radius: number, wave: number, lobes: number, phase: number): string {
  const n = 480;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = radius + wave * Math.cos(lobes * t + phase);
    d += `${i ? 'L' : 'M'}${(400 + r * Math.cos(t)).toFixed(1)} ${(400 + r * Math.sin(t)).toFixed(1)}`;
  }
  return d + 'Z';
}

// Three woven bands: each is six phase-shifted wavy rings, which is what makes the guilloche weave.
const BANDS = [
  { radius: 120, wave: 26, lobes: 18 },
  { radius: 220, wave: 34, lobes: 30 },
  { radius: 330, wave: 30, lobes: 42 },
].flatMap(({ radius, wave, lobes }) =>
  Array.from({ length: 6 }, (_, i) => band(radius, wave, lobes, (i * Math.PI) / 6)),
);

export function Guilloche({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 800 800" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="0.9">
        {BANDS.map((d, i) => <path key={i} d={d} opacity={i % 6 === 0 ? 0.9 : 0.55} />)}
        <circle cx="400" cy="400" r="70" strokeWidth="1.4" opacity="0.7" />
        <circle cx="400" cy="400" r="392" opacity="0.5" />
      </g>
    </svg>
  );
}
