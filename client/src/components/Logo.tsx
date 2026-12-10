type Props = {
  /** "light" for white/light backgrounds, "dark" for dark backgrounds */
  variant?: 'light' | 'dark'
  /** Show the "InTheLoop" wordmark next to the mark */
  wordmark?: boolean
  /** Height of the loop mark in pixels */
  size?: number
}

export function LogoMark({ variant = 'light', size = 28 }: Pick<Props, 'variant' | 'size'>) {
  return (
    <svg
      width={(size * 619) / 580}
      height={size}
      viewBox="62 158 619 580"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M105 695C380 695 560 590 560 408C560 290 492 201 403 201C315 201 261 275 261 383C261 560 390 695 638 695"
        stroke={variant === 'dark' ? '#ffffff' : 'var(--brand-accent)'}
        strokeWidth="84"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function Logo({ variant = 'light', wordmark = true, size = 28 }: Props) {
  return (
    <span className={`logo logo-${variant}`}>
      <LogoMark variant={variant} size={size} />
      {wordmark && (
        <span className="logo-wordmark" style={{ fontSize: size * 0.75 }}>
          InThe<span className="logo-accent">Loop</span>
        </span>
      )}
    </span>
  )
}
