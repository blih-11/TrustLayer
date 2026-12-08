/** The Layered Trust mark: three stacked bars, the last in teal. */
export function LogoMark({ size = 28, inverse }: { size?: number; inverse?: boolean }) {
  const ink = inverse ? '#ffffff' : 'var(--tl-color-brand-primary)';
  return (
    <svg width={size} height={size} viewBox="0 0 84 84" aria-hidden>
      <rect x={0} y={0} width={84} height={18} rx={5} fill={ink} />
      <rect x={10.5} y={33} width={63} height={18} rx={5} fill={ink} />
      <rect x={21} y={66} width={42} height={18} rx={5} fill="#2dd4bf" />
    </svg>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2" role="img" aria-label="Trustlayer">
      <LogoMark size={size} />
      <span className="text-lg font-bold tracking-tight text-text-primary">Trustlayer</span>
    </span>
  );
}
