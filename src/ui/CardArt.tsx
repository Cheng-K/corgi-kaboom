import type { CardKind } from '../engine/types'

function BreedHead({ fill, patch }: { fill: string; patch?: string }) {
  return (
    <>
      <path d="M12 20 7 7l12 6Z" fill={fill} />
      <path d="M36 20 41 7 29 13Z" fill={fill} />
      <path
        d="M24 10c9 0 14 6 14 14s-6 14-14 14-14-6-14-14 5-14 14-14Z"
        fill={fill}
      />
      {patch && (
        <path
          d="M11 24c0-8 5-14 13-14-6 4-9 9-9 16 0 4 1 7 3 10-4-2-7-7-7-12Z"
          fill={patch}
          opacity="0.7"
        />
      )}
      <ellipse cx="24" cy="30" rx="7" ry="5" fill="#f5e9dc" />
      <circle cx="27" cy="29" r="1.8" fill="#2a1a12" />
      <circle cx="18" cy="23" r="1.7" fill="#2a1a12" />
      <circle cx="30" cy="23" r="1.7" fill="#2a1a12" />
    </>
  )
}

const BREED_FILL: Partial<Record<CardKind, [string, string?]>> = {
  pembroke: ['#e8913a'],
  cardigan: ['#c98a4b'],
  fluffy: ['#f0c987'],
  sable: ['#8f6a4a'],
  tricolor: ['#d9b382', '#8f6a4a'],
}

function Icon({ kind }: { kind: CardKind }) {
  switch (kind) {
    case 'boom':
      return (
        <>
          <circle cx="23" cy="29" r="12" fill="#2a1a12" />
          <path
            d="M31 19c3-4 6-4 8-8"
            stroke="#f2c14e"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <path d="m39 11 2-5 2 5 4 2-4 2-2 5-2-5-4-2Z" fill="#ffb4a2" />
          <path d="M13 20 9 12l9 3Z" fill="#d98c3f" />
          <path d="M20 20 18 11l7 5Z" fill="#d98c3f" />
          <circle cx="19" cy="27" r="1.8" fill="#f5e9dc" />
          <circle cx="27" cy="27" r="1.8" fill="#f5e9dc" />
        </>
      )
    case 'defuse':
      return (
        <g
          transform="rotate(-30 24 24)"
          fill="#c8e6c9"
          stroke="#4c7a53"
          strokeWidth="1.5"
        >
          <rect x="16" y="20" width="16" height="8" rx="3" />
          <circle cx="15" cy="20" r="5" />
          <circle cx="15" cy="28" r="5" />
          <circle cx="33" cy="20" r="5" />
          <circle cx="33" cy="28" r="5" />
        </g>
      )
    case 'nope':
      return (
        <>
          <circle
            cx="24"
            cy="24"
            r="17"
            fill="none"
            stroke="#c62828"
            strokeWidth="3"
          />
          <circle cx="24" cy="28" r="6" fill="#c62828" />
          <circle cx="16" cy="20" r="3" fill="#c62828" />
          <circle cx="23" cy="16" r="3" fill="#c62828" />
          <circle cx="31" cy="20" r="3" fill="#c62828" />
          <line
            x1="14"
            y1="35"
            x2="34"
            y2="13"
            stroke="#c62828"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )
    case 'attack':
      return (
        <path d="M27 4 12 28h9l-2 16 17-24h-9Z" fill="#f2a541" />
      )
    case 'skip':
      return (
        <>
          <path
            d="M31 6a16 16 0 1 0 10 26A14 14 0 0 1 31 6Z"
            fill="#8ecae6"
          />
          <circle cx="37" cy="11" r="1.8" fill="#f5e9dc" />
          <circle cx="42" cy="18" r="1.2" fill="#f5e9dc" />
        </>
      )
    case 'shuffle':
      return (
        <>
          <path
            d="M8 16h7c8 0 10 16 18 16h6"
            fill="none"
            stroke="#7e57c2"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M8 32h7c8 0 10-16 18-16h6"
            fill="none"
            stroke="#7e57c2"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="m36 12 6 4-6 4Z" fill="#7e57c2" />
          <path d="m36 28 6 4-6 4Z" fill="#7e57c2" />
        </>
      )
    case 'future':
      return (
        <>
          <path
            d="M4 24c6-9 14-13 20-13s14 4 20 13c-6 9-14 13-20 13S10 33 4 24Z"
            fill="#b2dfdb"
            stroke="#2a6f68"
            strokeWidth="1.5"
          />
          <circle cx="24" cy="24" r="6" fill="#2a6f68" />
          <circle cx="22" cy="22" r="2" fill="#f5e9dc" />
        </>
      )
    case 'favor':
      return (
        <path
          d="M24 41C10 31 6 23 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 5-4 13-18 23Z"
          fill="#f06292"
        />
      )
    default: {
      const [fill, patch] = BREED_FILL[kind] ?? ['#e8913a']
      return <BreedHead fill={fill} patch={patch} />
    }
  }
}

export function CardArt({ kind }: { kind: CardKind }) {
  return (
    <svg
      viewBox="0 0 48 48"
      data-kind={kind}
      className="card-art"
      aria-hidden="true"
    >
      <Icon kind={kind} />
    </svg>
  )
}