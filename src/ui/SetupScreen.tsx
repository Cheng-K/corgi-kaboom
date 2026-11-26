import { useState } from 'react'
import { useGameStore } from '../store/game-store'

export default function SetupScreen() {
  const start = useGameStore((s) => s.start)
  const [bots, setBots] = useState(2)

  return (
    <main className="shell">
      <img src="/favicon.svg" alt="Corgi Kaboom logo" />
      <h1>Corgi Kaboom!</h1>
      <p>An Exploding Kittens–style card game starring corgis.</p>
      <div className="choices" role="group" aria-label="Table size">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            aria-pressed={bots === n}
            onClick={() => setBots(n)}
          >
            {n} {n === 1 ? 'bot' : 'bots'}
          </button>
        ))}
      </div>
      <button className="start" onClick={() => start(bots)}>
        Start game
      </button>
    </main>
  )
}