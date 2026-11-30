import './App.css'
import GameScreen from './GameScreen'
import SetupScreen from './SetupScreen'
import { useGameStore } from '../store/game-store'

export default function App() {
  const inGame = useGameStore((s) => s.state !== null)
  return inGame ? <GameScreen /> : <SetupScreen />
}