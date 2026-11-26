import type { CardKind } from './types'

export const CARD_NAMES: Record<CardKind, string> = {
  boom: 'Boom Corgi',
  defuse: 'Treat',
  nope: 'Bork!',
  attack: 'Zoomies',
  skip: 'Nap',
  shuffle: 'Shake',
  future: 'Sniff',
  favor: 'Puppy Eyes',
  pembroke: 'Pembroke',
  cardigan: 'Cardigan',
  fluffy: 'Fluffy',
  sable: 'Sable',
  tricolor: 'Tricolor',
}

export const CARD_TEXT: Record<CardKind, string> = {
  boom: 'You explode unless you play a Treat.',
  defuse: 'Save yourself, then hide the Boom Corgi in the deck.',
  nope: 'Cancel the last action. Can be chained.',
  attack: 'End your turn. The next player takes two turns.',
  skip: 'End your turn without drawing.',
  shuffle: 'Shuffle the draw pile.',
  future: 'Peek at the top three cards.',
  favor: 'Force another player to give you a card.',
  pembroke: 'Breed card. Pair, triple or rainbow to steal a card.',
  cardigan: 'Breed card. Pair, triple or rainbow to steal a card.',
  fluffy: 'Breed card. Pair, triple or rainbow to steal a card.',
  sable: 'Breed card. Pair, triple or rainbow to steal a card.',
  tricolor: 'Breed card. Pair, triple or rainbow to steal a card.',
}

export const cardName = (kind: CardKind) => CARD_NAMES[kind]