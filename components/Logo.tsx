export default function Logo({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="logo-sheet" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6061B6" />
          <stop offset="1" stopColor="#00105B" />
        </linearGradient>
      </defs>
      <path d="M12 4h17l11 11v25a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="url(#logo-sheet)" />
      <path d="M29 4v7a4 4 0 0 0 4 4h7z" fill="#fff" fillOpacity="0.35" />
      <rect x="14" y="14" width="10" height="2.6" rx="1.3" fill="#fff" fillOpacity="0.9" />
      <rect x="14" y="21" width="20" height="2.6" rx="1.3" fill="#fff" fillOpacity="0.6" />
      <rect x="14" y="27" width="14" height="2.6" rx="1.3" fill="#fff" fillOpacity="0.6" />
      <path d="M15.5 35.5l3.5 3.5 7.5-7.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
