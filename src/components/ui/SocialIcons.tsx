interface IconProps {
  size?: number;
}

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
} as const;

/** Foto səhifəsi (Instagram keçidi üçün). */
export function CameraIcon({ size = 22 }: IconProps) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </svg>
  );
}

/** Yazışma (WhatsApp keçidi üçün). */
export function ChatIcon({ size = 22 }: IconProps) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M9 10.2h6M9 13.2h3.8" />
    </svg>
  );
}
