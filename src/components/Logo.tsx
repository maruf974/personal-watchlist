export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g transform="rotate(-6 32 32)">
        <rect x="6" y="6" width="52" height="54" rx="3" fill="#ffe500" />
        <path d="M18 13h28a2 2 0 0 1 2 2v38L32 43 16 53V15a2 2 0 0 1 2-2z" fill="#5a3a1e" />
        <path d="M27 22l12 7.5-12 7.5z" fill="#fff" />
      </g>
      <path d="M54 6l1.8 4 4.2.6-3 3 .8 4.2-3.8-2-3.8 2 .8-4.2-3-3 4.2-.6z" fill="#fff" stroke="#5a3a1e" strokeWidth="1" />
    </svg>
  );
}
