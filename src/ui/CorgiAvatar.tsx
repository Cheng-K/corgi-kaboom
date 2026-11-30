const FUR = ['#d98c3f', '#c9a06a', '#8f6a4a', '#b87333']

export function CorgiAvatar({ variant }: { variant: number }) {
  const index = variant % FUR.length
  const fur = FUR[index]

  return (
    <svg
      viewBox="0 0 64 64"
      data-variant={variant}
      className="corgi-avatar"
      aria-hidden="true"
    >
      <path d="M14 26 8 8l16 8Z" fill={fur} />
      <path d="M50 26 56 8 40 16Z" fill={fur} />
      <ellipse cx="32" cy="36" rx="20" ry="18" fill={fur} />
      <ellipse cx="32" cy="44" rx="11" ry="7" fill="#f5e9dc" />
      <ellipse cx="32" cy="41" rx="2.6" ry="2" fill="#2a1a12" />
      <path
        d="M28 45c1.4 2 6.6 2 8 0"
        stroke="#2a1a12"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="24" cy="34" r="2.4" fill="#2a1a12" />
      <circle cx="40" cy="34" r="2.4" fill="#2a1a12" />
      <circle cx="24.8" cy="33.2" r="0.8" fill="#f5e9dc" />
      <circle cx="40.8" cy="33.2" r="0.8" fill="#f5e9dc" />

      {index === 1 && (
        <g stroke="#2a1a12" strokeWidth="1.7" fill="none">
          <circle cx="24" cy="34" r="6" />
          <circle cx="40" cy="34" r="6" />
          <path d="M30 34h4" />
        </g>
      )}
      {index === 2 && (
        <path d="M20 53l12 7 12-7-4-6H24Z" fill="#2f6b4f" />
      )}
      {index === 3 && (
        <circle cx="24" cy="34" r="7" fill="#6b4a33" opacity="0.85" />
      )}
    </svg>
  )
}