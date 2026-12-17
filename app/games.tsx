'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   ZONA DE JUEGOS — módulo de 6 minijuegos (app/games.tsx)

   Exporta: GamesHub (default), GameId, ShopItem, GamesHubProps.
   El padre (page.tsx) pasa idioma, monedas, tienda y los callbacks onEarn/onBuy.
   ═══════════════════════════════════════════════════════════════════════════ */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react'

export type GameId = 'memoria' | 'reflejos' | 'corazones' | 'mates' | 'estrella' | 'ppt'

export interface ShopItem {
  id: string
  cost: number
  stickerId: string
}

type Lang = 'es' | 'en' | 'pt' | 'fr' | 'it' | 'de'

export interface GamesHubProps {
  lang: Lang
  coins: number
  owned: string[]
  shopItems: ShopItem[]
  onEarn: (game: GameId, score: number) => void
  onBuy: (itemId: string) => Promise<boolean>
}

/* ═══════════════ 1. IDIOMAS ═══════════════ */

interface Dict {
  hubTitle: string
  coins: string
  tabGames: string
  tabShop: string
  play: string
  back: string
  exit: string
  record: string
  score: string
  time: string
  moves: string
  round: string
  shopTitle: string
  shopEmpty: string
  buy: string
  owned: string
  noCoins: string
  veryGood: string
  playAgain: string
  tooSoon: string
  appThinking: string
  win: string
  draw: string
  lose: string
  games: Record<GameId, string>
  instructions: Record<GameId, string>
}

const DICTS: Record<Lang, Dict> = {
  es: {
    hubTitle: 'Zona de juegos',
    coins: 'monedas',
    tabGames: 'Juegos',
    tabShop: 'Tienda',
    play: 'Jugar',
    back: 'Volver',
    exit: 'Volver',
    record: 'Récord',
    score: 'Puntos',
    time: 'Tiempo',
    moves: 'Movimientos',
    round: 'Ronda',
    shopTitle: 'Tienda de stickers',
    shopEmpty: 'La tienda está vacía por ahora',
    buy: 'Comprar',
    owned: 'Comprado',
    noCoins: 'No tienes suficientes monedas',
    veryGood: '¡Muy bien!',
    playAgain: 'Jugar otra vez',
    tooSoon: '¡Muy pronto!',
    appThinking: 'La app está eligiendo…',
    win: '¡Ganaste!',
    draw: 'Empate',
    lose: 'Perdiste',
    games: {
      memoria: 'Memoria',
      reflejos: 'Reflejos',
      corazones: 'Atrapa corazones',
      mates: 'Mates',
      estrella: 'Toca la estrella',
      ppt: 'Piedra, papel o tijera',
    },
    instructions: {
      memoria: 'Encuentra las 8 parejas tocando las cartas.',
      reflejos: 'Toca el círculo apenas se ponga rosa.',
      corazones: 'Arrastra la canasta y atrapa los corazones que caen.',
      mates: 'Resuelve todas las cuentas que puedas en 30 segundos.',
      estrella: 'Toca la estrella antes de que se esconda.',
      ppt: 'Gánale 3 de 5 rondas a la app.',
    },
  },
  en: {
    hubTitle: 'Games corner',
    coins: 'coins',
    tabGames: 'Games',
    tabShop: 'Shop',
    play: 'Play',
    back: 'Back',
    exit: 'Back',
    record: 'Best',
    score: 'Score',
    time: 'Time',
    moves: 'Moves',
    round: 'Round',
    shopTitle: 'Sticker shop',
    shopEmpty: 'The shop is empty for now',
    buy: 'Buy',
    owned: 'Owned',
    noCoins: 'Not enough coins',
    veryGood: 'Well done!',
    playAgain: 'Play again',
    tooSoon: 'Too soon!',
    appThinking: 'The app is choosing…',
    win: 'You win!',
    draw: 'Draw',
    lose: 'You lose',
    games: {
      memoria: 'Memory',
      reflejos: 'Reflexes',
      corazones: 'Catch the hearts',
      mates: 'Quick math',
      estrella: 'Tap the star',
      ppt: 'Rock, paper, scissors',
    },
    instructions: {
      memoria: 'Find all 8 pairs by flipping the cards.',
      reflejos: 'Tap the circle as soon as it turns pink.',
      corazones: 'Drag the basket and catch the falling hearts.',
      mates: 'Solve as many problems as you can in 30 seconds.',
      estrella: 'Tap the star before it hides again.',
      ppt: 'Beat the app in 3 out of 5 rounds.',
    },
  },
  pt: {
    hubTitle: 'Canto de jogos',
    coins: 'moedas',
    tabGames: 'Jogos',
    tabShop: 'Loja',
    play: 'Jogar',
    back: 'Voltar',
    exit: 'Voltar',
    record: 'Recorde',
    score: 'Pontos',
    time: 'Tempo',
    moves: 'Jogadas',
    round: 'Rodada',
    shopTitle: 'Loja de stickers',
    shopEmpty: 'A loja está vazia por enquanto',
    buy: 'Comprar',
    owned: 'Comprado',
    noCoins: 'Você não tem moedas suficientes',
    veryGood: 'Muito bem!',
    playAgain: 'Jogar de novo',
    tooSoon: 'Muito cedo!',
    appThinking: 'O app está escolhendo…',
    win: 'Você ganhou!',
    draw: 'Empate',
    lose: 'Você perdeu',
    games: {
      memoria: 'Memória',
      reflejos: 'Reflexos',
      corazones: 'Pegue os corações',
      mates: 'Contas rápidas',
      estrella: 'Toque na estrela',
      ppt: 'Pedra, papel e tesoura',
    },
    instructions: {
      memoria: 'Encontre os 8 pares virando as cartas.',
      reflejos: 'Toque no círculo assim que ele ficar rosa.',
      corazones: 'Arraste a cesta e pegue os corações que caem.',
      mates: 'Resolva o máximo de contas em 30 segundos.',
      estrella: 'Toque na estrela antes que ela suma.',
      ppt: 'Vença o app em 3 de 5 rodadas.',
    },
  },
  fr: {
    hubTitle: 'Coin des jeux',
    coins: 'pièces',
    tabGames: 'Jeux',
    tabShop: 'Boutique',
    play: 'Jouer',
    back: 'Retour',
    exit: 'Retour',
    record: 'Record',
    score: 'Points',
    time: 'Temps',
    moves: 'Coups',
    round: 'Manche',
    shopTitle: 'Boutique de stickers',
    shopEmpty: 'La boutique est vide pour le moment',
    buy: 'Acheter',
    owned: 'Acheté',
    noCoins: 'Tu n’as pas assez de pièces',
    veryGood: 'Très bien !',
    playAgain: 'Rejouer',
    tooSoon: 'Trop tôt !',
    appThinking: 'L’appli choisit…',
    win: 'Gagné !',
    draw: 'Égalité',
    lose: 'Perdu !',
    games: {
      memoria: 'Mémoire',
      reflejos: 'Réflexes',
      corazones: 'Attrape-cœurs',
      mates: 'Calculs',
      estrella: 'Tape l’étoile',
      ppt: 'Pierre, feuille, ciseaux',
    },
    instructions: {
      memoria: 'Trouve les 8 paires en retournant les cartes.',
      reflejos: 'Touche le cercle dès qu’il devient rose.',
      corazones: 'Déplace le panier et attrape les cœurs qui tombent.',
      mates: 'Résous un maximum de calculs en 30 secondes.',
      estrella: 'Tape l’étoile avant qu’elle ne se cache.',
      ppt: 'Bats l’appli dans 3 manches sur 5.',
    },
  },
  it: {
    hubTitle: 'Angolo dei giochi',
    coins: 'monete',
    tabGames: 'Giochi',
    tabShop: 'Negozio',
    play: 'Gioca',
    back: 'Indietro',
    exit: 'Indietro',
    record: 'Record',
    score: 'Punti',
    time: 'Tempo',
    moves: 'Mosse',
    round: 'Round',
    shopTitle: 'Negozio di sticker',
    shopEmpty: 'Il negozio è vuoto per ora',
    buy: 'Compra',
    owned: 'Comprato',
    noCoins: 'Non hai abbastanza monete',
    veryGood: 'Molto bene!',
    playAgain: 'Gioca ancora',
    tooSoon: 'Troppo presto!',
    appThinking: 'L’app sta scegliendo…',
    win: 'Hai vinto!',
    draw: 'Pareggio',
    lose: 'Hai perso',
    games: {
      memoria: 'Memoria',
      reflejos: 'Riflessi',
      corazones: 'Prendi i cuori',
      mates: 'Conti rapidi',
      estrella: 'Tocca la stella',
      ppt: 'Sasso, carta, forbici',
    },
    instructions: {
      memoria: 'Trova le 8 coppie girando le carte.',
      reflejos: 'Tocca il cerchio appena diventa rosa.',
      corazones: 'Trascina il cesto e prendi i cuori che cadono.',
      mates: 'Risolvi più conti possibili in 30 secondi.',
      estrella: 'Tocca la stella prima che scompaia.',
      ppt: 'Batti l’app in 3 round su 5.',
    },
  },
  de: {
    hubTitle: 'Spieleecke',
    coins: 'Münzen',
    tabGames: 'Spiele',
    tabShop: 'Shop',
    play: 'Spielen',
    back: 'Zurück',
    exit: 'Zurück',
    record: 'Rekord',
    score: 'Punkte',
    time: 'Zeit',
    moves: 'Züge',
    round: 'Runde',
    shopTitle: 'Sticker-Shop',
    shopEmpty: 'Der Shop ist gerade leer',
    buy: 'Kaufen',
    owned: 'Gekauft',
    noCoins: 'Nicht genug Münzen',
    veryGood: 'Sehr gut!',
    playAgain: 'Nochmal spielen',
    tooSoon: 'Zu früh!',
    appThinking: 'Die App wählt…',
    win: 'Gewonnen!',
    draw: 'Unentschieden',
    lose: 'Verloren',
    games: {
      memoria: 'Gedächtnis',
      reflejos: 'Reaktion',
      corazones: 'Herzen fangen',
      mates: 'Blitzrechnen',
      estrella: 'Fang den Stern',
      ppt: 'Schere, Stein, Papier',
    },
    instructions: {
      memoria: 'Finde alle 8 Paare, indem du die Karten umdrehst.',
      reflejos: 'Tippe auf den Kreis, sobald er rosa wird.',
      corazones: 'Ziehe den Korb und fange die fallenden Herzen.',
      mates: 'Löse in 30 Sekunden so viele Aufgaben wie möglich.',
      estrella: 'Tippe auf den Stern, bevor er wieder verschwindet.',
      ppt: 'Schlage die App in 3 von 5 Runden.',
    },
  },
}

/* ═══════════════ 2. CONSTANTES Y AYUDANTES ═══════════════ */

const BEST_KEY = 'libro-games-best'
const GAME_IDS: GameId[] = ['memoria', 'reflejos', 'corazones', 'mates', 'estrella', 'ppt']
const GAME_EMOJI: Record<GameId, string> = {
  memoria: '🎀',
  reflejos: '⚡',
  corazones: '💘',
  mates: '🔢',
  estrella: '⭐',
  ppt: '✊',
}

const REFLEX_ROUNDS = 5
const MATES_DURATION = 30
const STAR_DURATION = 30
const HEARTS_DURATION = 60
const PPT_ROUNDS = 5

const MEM_SYMBOLS = ['💖', '🌟', '🌙', '🌸', '🦋', '🍫', '🎁', '🐱']
const HEART_EMOJIS = ['💖', '💗', '💕', '💓']
const PPT_ICONS = ['✊', '✋', '✌️']
const STAR_CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

function shuffled<T>(items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/* Temporizadores agrupados: se limpian todos juntos al desmontar el juego */
interface Timers {
  schedule: (fn: () => void, ms: number) => void
  clearAll: () => void
}

function makeTimers(): Timers {
  const ids = new Set<number>()
  return {
    schedule(fn: () => void, ms: number) {
      const id = window.setTimeout(() => {
        ids.delete(id)
        fn()
      }, ms)
      ids.add(id)
    },
    clearAll() {
      ids.forEach(id => window.clearTimeout(id))
      ids.clear()
    },
  }
}

/* Llama a onFinish una única vez por partida, aunque el juego lo intente dos veces */
function useGameFinish(onFinish: (score: number) => void): (score: number) => void {
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  })
  const doneRef = useRef(false)
  const finish = useCallback((score: number) => {
    if (doneRef.current) return
    doneRef.current = true
    onFinishRef.current(score)
  }, [])
  return finish
}

/* ═══════════════ 3. ICONOS SVG ═══════════════ */

function CoinIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="var(--gold, #ffd166)" />
      <circle cx="12" cy="12" r="6.6" fill="none" stroke="rgba(122, 74, 0, 0.5)" strokeWidth="1.6" />
      <path
        d="M12 7.4l1.15 2.6 2.85.35-2.1 1.9.6 2.85L12 13.7l-2.5 1.4.6-2.85-2.1-1.9 2.85-.35z"
        fill="rgba(122, 74, 0, 0.55)"
      />
    </svg>
  )
}

function CrownIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3.5 8.5l4.2 3.4L12 5.6l4.3 6.3 4.2-3.4-1.7 9.9H5.2z" fill="var(--gold, #ffd166)" />
    </svg>
  )
}

/* ═══════════════ 4. ESTILOS ═══════════════ */

const GM_CSS = `
.gm-root{width:100%;max-width:560px;margin:0 auto;padding:14px 14px calc(16px + env(safe-area-inset-bottom));color:#fff;font-family:var(--font-body,system-ui),-apple-system,sans-serif;}
.gm-root *,.gm-root *::before,.gm-root *::after{box-sizing:border-box;}
.gm-root button{font-family:var(--font-body,system-ui),sans-serif;color:#fff;-webkit-tap-highlight-color:transparent;}
.gm-root button:focus-visible{outline:2px solid var(--gold,#ffd166);outline-offset:2px;}
.gm-header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;}
.gm-title{display:flex;align-items:center;gap:8px;font-family:var(--font-cursive,cursive);font-size:26px;font-weight:700;line-height:1.15;}
.gm-coin-pill{display:inline-flex;align-items:center;gap:7px;padding:7px 14px;border-radius:999px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);font-weight:800;font-size:15px;}
.gm-coin-label{font-weight:500;font-size:11.5px;opacity:0.85;}
@keyframes gm-shimmer{0%,100%{opacity:1}50%{opacity:0.55}}
.gm-coin-pill svg{animation:gm-shimmer 2.8s ease-in-out infinite;}
@media (prefers-reduced-motion:reduce){.gm-coin-pill svg{animation:none}}
.gm-tabs{display:flex;gap:8px;margin-bottom:14px;}
.gm-tab{flex:1;min-height:44px;padding:8px 10px;border-radius:14px;border:1px solid rgba(255,135,176,0.35);background:rgba(22,10,30,0.72);font-size:15px;font-weight:700;cursor:pointer;}
.gm-tab-active{background:linear-gradient(180deg,#ff5f97,#e13a78);border-color:rgba(255,255,255,0.28);}
.gm-grid,.gm-shop-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
@media (min-width:480px){.gm-grid,.gm-shop-grid{grid-template-columns:repeat(3,minmax(0,1fr));}}
.gm-card{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:44px;padding:13px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);text-align:left;cursor:pointer;transition:transform .12s ease;}
.gm-card:active{transform:scale(0.97);}
.gm-card-icon{font-size:28px;line-height:1.2;}
.gm-card-name{font-size:15px;font-weight:800;}
.gm-card-instr{font-size:11.5px;line-height:1.35;opacity:0.8;}
.gm-card-best{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:var(--gold,#ffd166);}
.gm-card-play{margin-top:auto;padding-top:2px;font-size:12.5px;font-weight:800;color:var(--pink,#ff4f8b);}
.gm-shop-title{font-family:var(--font-cursive,cursive);font-size:20px;margin-bottom:10px;}
.gm-shop-card{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 12px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);text-align:center;}
.gm-sticker{width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;background:linear-gradient(180deg,#ff5f97,#e13a78);box-shadow:0 0 14px rgba(255,79,139,0.35);flex:none;}
.gm-shop-name{font-size:12.5px;font-weight:700;line-height:1.3;word-break:break-word;}
.gm-cost{display:inline-flex;align-items:center;gap:5px;font-size:14px;font-weight:800;color:var(--gold,#ffd166);}
.gm-btn{min-height:44px;padding:10px 18px;border:none;border-radius:999px;background:linear-gradient(180deg,#ff5f97,#e13a78);font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(225,58,120,0.35);transition:transform .12s ease;}
.gm-ghost{min-height:44px;padding:9px 16px;border-radius:999px;border:1px solid rgba(255,135,176,0.55);background:transparent;font-size:14px;font-weight:700;cursor:pointer;transition:transform .12s ease;}
.gm-btn:active,.gm-ghost:active{transform:scale(0.96);}
.gm-btn:disabled{opacity:0.55;cursor:default;}
.gm-owned{display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:9px 16px;border-radius:999px;border:1px dashed rgba(167,240,189,0.65);color:#a7f0bd;font-size:13px;font-weight:700;}
.gm-no-coins{font-size:12px;line-height:1.3;color:var(--gold,#ffd166);}
.gm-empty{padding:26px 12px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);text-align:center;font-size:14px;opacity:0.85;}
.gm-panel{display:flex;flex-direction:column;gap:12px;}
.gm-panel-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.gm-panel-name{font-family:var(--font-cursive,cursive);font-size:21px;text-align:right;}
.gm-instr{margin:0;font-size:13px;line-height:1.45;opacity:0.85;}
.gm-game{display:flex;flex-direction:column;gap:12px;-webkit-user-select:none;user-select:none;}
.gm-hud{display:flex;flex-wrap:wrap;gap:8px;}
.gm-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,135,176,0.25);font-size:13px;font-weight:700;}
.gm-stage{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;padding:16px 14px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);}
.gm-mem-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;width:100%;}
.gm-mem-card{aspect-ratio:1;min-width:44px;min-height:44px;padding:0;border:none;background:transparent;cursor:pointer;perspective:700px;}
.gm-mem-inner{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;transition:transform .35s ease;}
.gm-mem-flipped .gm-mem-inner{transform:rotateY(180deg);}
.gm-mem-face{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:14px;font-size:clamp(20px,6vw,30px);backface-visibility:hidden;-webkit-backface-visibility:hidden;}
.gm-mem-back{background:linear-gradient(180deg,#ff5f97,#e13a78);box-shadow:inset 0 0 0 2px rgba(255,255,255,0.22);}
.gm-mem-front{transform:rotateY(180deg);background:rgba(255,255,255,0.12);border:1px solid rgba(255,135,176,0.4);}
.gm-mem-matched{opacity:0.45;}
.gm-mem-matched .gm-mem-front{border-color:var(--gold,#ffd166);}
.gm-ref-circle{width:min(220px,62vw);aspect-ratio:1;border-radius:50%;border:none;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:800;cursor:pointer;transition:background-color .1s ease,box-shadow .1s ease;}
.gm-ref-wait{background:#3b3b47;box-shadow:inset 0 0 0 2px rgba(255,255,255,0.16);}
.gm-ref-go{background:var(--pink,#ff4f8b);box-shadow:0 0 36px rgba(255,79,139,0.55);}
.gm-ref-idle{background:rgba(255,255,255,0.08);box-shadow:inset 0 0 0 2px rgba(255,135,176,0.5);}
.gm-hearts-area{position:relative;width:100%;height:min(430px,58vh);min-height:320px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);overflow:hidden;touch-action:none;cursor:grab;}
.gm-heart{position:absolute;left:0;top:0;font-size:26px;line-height:1;pointer-events:none;will-change:transform;}
.gm-basket{position:absolute;left:0;bottom:6px;font-size:40px;line-height:1;pointer-events:none;will-change:transform;}
.gm-mates-q{font-size:34px;font-weight:800;letter-spacing:1px;text-align:center;}
.gm-mates-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%;}
.gm-mates-btn{min-height:56px;border-radius:14px;border:1px solid rgba(255,135,176,0.5);background:rgba(255,255,255,0.07);font-size:22px;font-weight:800;cursor:pointer;transition:transform .1s ease;}
.gm-mates-btn:active{transform:scale(0.97);}
.gm-mates-ok{border-color:#79d98b;background:rgba(121,217,139,0.18);color:#c9f4d2;}
.gm-mates-bad{border-color:#ff7b7b;background:rgba(255,123,123,0.16);color:#ffd1d1;}
.gm-star-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;width:100%;}
.gm-star-cell{aspect-ratio:1;min-height:44px;border-radius:16px;border:1px solid rgba(255,135,176,0.25);background:rgba(255,255,255,0.05);font-size:42px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background-color .12s ease;}
.gm-star-on{background:rgba(255,209,102,0.16);border-color:var(--gold,#ffd166);box-shadow:0 0 18px rgba(255,209,102,0.35);}
.gm-ppt-history{display:flex;gap:6px;font-size:17px;}
.gm-ppt-vs{display:flex;align-items:center;justify-content:center;gap:16px;font-size:52px;min-height:68px;}
.gm-ppt-vs-small{font-size:16px;opacity:0.6;font-weight:700;}
.gm-ppt-status{min-height:22px;font-size:15px;font-weight:700;color:var(--gold,#ffd166);text-align:center;}
.gm-ppt-row{display:flex;justify-content:center;gap:14px;}
.gm-ppt-btn{width:84px;height:84px;border-radius:50%;border:1px solid rgba(255,135,176,0.5);background:rgba(255,255,255,0.07);font-size:38px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .1s ease;}
.gm-ppt-btn:active{transform:scale(0.94);}
.gm-ppt-btn:disabled{opacity:0.45;cursor:default;}
.gm-final{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;padding:30px 16px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);text-align:center;}
.gm-final-emoji{font-size:44px;line-height:1.2;}
.gm-final-msg{font-family:var(--font-cursive,cursive);font-size:26px;color:var(--pink,#ff4f8b);}
.gm-final-label{font-size:12.5px;opacity:0.8;margin-top:6px;}
.gm-final-score{font-size:52px;font-weight:800;color:var(--gold,#ffd166);line-height:1.05;}
.gm-final-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:12px;}
`

/* ═══════════════ 5. LOS 6 MINIJUEGOS ═══════════════ */

interface GameProps {
  t: Dict
  onFinish: (score: number) => void
}

/* ── 5.1 Memoria: 4×4, 8 parejas ── */

interface MemCard {
  sym: string
  matched: boolean
}

function freshMemCards(): MemCard[] {
  return shuffled([...MEM_SYMBOLS, ...MEM_SYMBOLS]).map(sym => ({ sym, matched: false }))
}

function MemoryGame({ t, onFinish }: GameProps) {
  const [cards, setCards] = useState<MemCard[]>(freshMemCards)
  const [flipped, setFlipped] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [started, setStarted] = useState(false)
  const [done, setDone] = useState(false)
  const timers = useMemo(makeTimers, [])
  const finish = useGameFinish(onFinish)

  useEffect(() => () => timers.clearAll(), [timers])

  useEffect(() => {
    if (!started || done) return
    const iv = window.setInterval(() => setSeconds(s => s + 1), 1000)
    return () => window.clearInterval(iv)
  }, [started, done])

  useEffect(() => {
    if (done) return
    if (cards.length > 0 && cards.every(c => c.matched)) setDone(true)
  }, [cards, done])

  useEffect(() => {
    if (done) finish(Math.max(100, 1000 - moves * 20 - seconds * 5))
  }, [done, moves, seconds, finish])

  const flip = (idx: number) => {
    if (done || flipped.length >= 2 || flipped.includes(idx) || cards[idx].matched) return
    const next = [...flipped, idx]
    setFlipped(next)
    if (!started) setStarted(true)
    if (next.length === 2) {
      const a = next[0]
      const b = next[1]
      setMoves(m => m + 1)
      if (cards[a].sym === cards[b].sym) {
        timers.schedule(() => {
          setCards(prev => prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)))
          setFlipped([])
        }, 420)
      } else {
        timers.schedule(() => setFlipped([]), 820)
      }
    }
  }

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">🎴 {t.moves}: {moves}</span>
        <span className="gm-chip">⏱ {t.time}: {seconds}s</span>
      </div>
      <div className="gm-stage">
        <div className="gm-mem-grid">
          {cards.map((card, i) => {
            const isOpen = card.matched || flipped.includes(i)
            return (
              <button
                key={i}
                type="button"
                className={'gm-mem-card' + (isOpen ? ' gm-mem-flipped' : '') + (card.matched ? ' gm-mem-matched' : '')}
                onClick={() => flip(i)}
              >
                <span className="gm-mem-inner">
                  <span className="gm-mem-face gm-mem-back">💫</span>
                  <span className="gm-mem-face gm-mem-front">{card.sym}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ── 5.2 Reflejos: 5 rondas de reacción ── */

type ReflexPhase = 'wait' | 'go' | 'result' | 'early'

function ReflexGame({ t, onFinish }: GameProps) {
  const [phase, setPhase] = useState<ReflexPhase>('wait')
  const [round, setRound] = useState(1)
  const [total, setTotal] = useState(0)
  const [lastMs, setLastMs] = useState(0)
  const timers = useMemo(makeTimers, [])
  const finish = useGameFinish(onFinish)
  const phaseRef = useRef<ReflexPhase>('wait')
  const roundRef = useRef(1)
  const totalRef = useRef(0)
  const penaltyRef = useRef(0)
  const goTimeRef = useRef(0)
  const nextRoundRef = useRef<() => void>(() => undefined)

  const goPhase = useCallback((p: ReflexPhase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  const beginWait = useCallback(() => {
    goPhase('wait')
    timers.schedule(() => {
      goTimeRef.current = performance.now()
      goPhase('go')
      timers.schedule(() => {
        if (phaseRef.current !== 'go') return
        setLastMs(600)
        goPhase('result')
        timers.schedule(() => nextRoundRef.current(), 900)
      }, 5000)
    }, 1000 + Math.random() * 2000)
  }, [goPhase, timers])

  const nextRound = useCallback(() => {
    penaltyRef.current = 0
    if (roundRef.current >= REFLEX_ROUNDS) {
      finish(totalRef.current)
      return
    }
    roundRef.current += 1
    setRound(roundRef.current)
    beginWait()
  }, [beginWait, finish])

  useEffect(() => {
    nextRoundRef.current = nextRound
  })

  useEffect(() => {
    beginWait()
    return () => timers.clearAll()
  }, [beginWait, timers])

  const tap = () => {
    if (phaseRef.current === 'wait') {
      timers.clearAll()
      penaltyRef.current += 200
      goPhase('early')
      timers.schedule(() => beginWait(), 900)
      return
    }
    if (phaseRef.current === 'go') {
      timers.clearAll()
      const ms = Math.round(performance.now() - goTimeRef.current) + penaltyRef.current
      penaltyRef.current = 0
      totalRef.current += Math.max(0, 600 - ms)
      setTotal(totalRef.current)
      setLastMs(ms)
      goPhase('result')
      timers.schedule(() => nextRoundRef.current(), 900)
    }
  }

  const onCircleDown = (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.isPrimary) tap()
  }

  const circleClass =
    phase === 'go'
      ? 'gm-ref-circle gm-ref-go'
      : phase === 'wait'
        ? 'gm-ref-circle gm-ref-wait'
        : 'gm-ref-circle gm-ref-idle'

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">🎯 {t.round} {round}/{REFLEX_ROUNDS}</span>
        <span className="gm-chip">⭐ {t.score}: {total}</span>
      </div>
      <div className="gm-stage">
        <button type="button" className={circleClass} onPointerDown={onCircleDown}>
          {phase === 'wait' ? <span>···</span> : phase === 'go' ? <span>✨</span> : phase === 'result' ? <span>{lastMs} ms</span> : <span>{t.tooSoon}</span>}
        </button>
      </div>
    </div>
  )
}

/* ── 5.3 Corazones: atrapa corazones con canasta arrastrable ── */

interface FallingHeart {
  id: number
  x: number
  y: number
  v: number
  sym: string
}

function HeartsGame({ t, onFinish }: GameProps) {
  const areaRef = useRef<HTMLDivElement | null>(null)
  const [hearts, setHearts] = useState<FallingHeart[]>([])
  const [score, setScore] = useState(0)
  const [missed, setMissed] = useState(0)
  const [timeLeft, setTimeLeft] = useState(HEARTS_DURATION)
  const [basketX, setBasketX] = useState(150)
  const finish = useGameFinish(onFinish)
  const overRef = useRef(false)
  const scoreRef = useRef(0)
  const missedRef = useRef(0)
  const basketRef = useRef(150)
  const heartsRef = useRef<FallingHeart[]>([])
  const nextIdRef = useRef(1)
  const rafRef = useRef<number | null>(null)

  const stopAndFinish = useCallback(
    (finalScore: number) => {
      if (overRef.current) return
      overRef.current = true
      finish(finalScore)
    },
    [finish],
  )

  useEffect(() => {
    overRef.current = false
    const w0 = areaRef.current?.clientWidth ?? 320
    basketRef.current = w0 / 2
    setBasketX(w0 / 2)
    const start = performance.now()
    let last = start
    let spawnAcc = 0

    const tick = (now: number) => {
      if (overRef.current) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const elapsed = (now - start) / 1000
      const el = areaRef.current
      const h = el?.clientHeight ?? 400
      const w = el?.clientWidth ?? 320

      spawnAcc += dt * 1000
      const interval = Math.max(420, 900 - elapsed * 8)
      if (spawnAcc >= interval) {
        spawnAcc = 0
        heartsRef.current.push({
          id: nextIdRef.current++,
          x: 24 + Math.random() * Math.max(40, w - 48),
          y: -28,
          v: 85 + elapsed * 2.4 + Math.random() * 45,
          sym: HEART_EMOJIS[Math.floor(Math.random() * HEART_EMOJIS.length)],
        })
      }

      const catchY = h - 74
      const bx = basketRef.current
      const keep: FallingHeart[] = []
      let got = 0
      let lost = 0
      for (const heart of heartsRef.current) {
        heart.y += heart.v * dt
        if (heart.y >= catchY && Math.abs(heart.x - bx) < 46) {
          got++
          continue
        }
        if (heart.y > h + 30) {
          lost++
          continue
        }
        keep.push(heart)
      }
      heartsRef.current = keep
      if (got > 0) {
        scoreRef.current += got * 10
        setScore(scoreRef.current)
      }
      if (lost > 0) {
        missedRef.current += lost
        setMissed(missedRef.current)
      }
      setHearts(keep.map(hh => ({ ...hh })))
      setBasketX(basketRef.current)
      setTimeLeft(Math.max(0, Math.ceil(HEARTS_DURATION - elapsed)))

      if (missedRef.current >= 3) {
        stopAndFinish(scoreRef.current)
        return
      }
      if (elapsed >= HEARTS_DURATION) {
        stopAndFinish(scoreRef.current)
        return
      }
      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
    return () => {
      overRef.current = true
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
    }
  }, [stopAndFinish])

  const dragTo = (clientX: number, target: HTMLDivElement) => {
    const rect = target.getBoundingClientRect()
    const x = Math.min(rect.width - 30, Math.max(30, clientX - rect.left))
    basketRef.current = x
    setBasketX(x)
  }

  const onAreaDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* pointer capture no disponible */
    }
    dragTo(e.clientX, e.currentTarget)
  }

  const onAreaMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return
    dragTo(e.clientX, e.currentTarget)
  }

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">💖 {t.score}: {score}</span>
        <span className="gm-chip">⏱ {t.time}: {timeLeft}s</span>
        <span className="gm-chip">💔 {missed}/3</span>
      </div>
      <div ref={areaRef} className="gm-hearts-area" onPointerDown={onAreaDown} onPointerMove={onAreaMove}>
        {hearts.map(h => (
          <span key={h.id} className="gm-heart" style={{ transform: `translate(${h.x}px, ${h.y}px)` }}>
            {h.sym}
          </span>
        ))}
        <span className="gm-basket" style={{ transform: `translate(${basketX - 22}px, 0)` }}>
          🧺
        </span>
      </div>
    </div>
  )
}

/* ── 5.4 Mates: quiz de matemáticas a 30 segundos ── */

interface MathQuestion {
  text: string
  answer: number
  options: number[]
}

function makeMathQuestion(): MathQuestion {
  const kind = Math.floor(Math.random() * 3)
  let a: number
  let b: number
  let ans: number
  if (kind === 0) {
    a = 2 + Math.floor(Math.random() * 49)
    b = 2 + Math.floor(Math.random() * 49)
    ans = a + b
  } else if (kind === 1) {
    a = 10 + Math.floor(Math.random() * 90)
    b = 1 + Math.floor(Math.random() * a)
    ans = a - b
  } else {
    a = 1 + Math.floor(Math.random() * 12)
    b = 1 + Math.floor(Math.random() * 12)
    ans = a * b
  }
  const opts = new Set<number>([ans])
  while (opts.size < 4) {
    const delta = 1 + Math.floor(Math.random() * 10)
    const cand = Math.random() < 0.5 ? ans - delta : ans + delta
    if (cand >= 0) opts.add(cand)
  }
  const opSym = kind === 0 ? '+' : kind === 1 ? '−' : '×'
  return { text: `${a} ${opSym} ${b}`, answer: ans, options: shuffled(Array.from(opts)) }
}

function MatesGame({ t, onFinish }: GameProps) {
  const [question, setQuestion] = useState<MathQuestion>(makeMathQuestion)
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(MATES_DURATION)
  const [picked, setPicked] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<'ok' | 'bad' | null>(null)
  const timers = useMemo(makeTimers, [])
  const finish = useGameFinish(onFinish)
  const scoreRef = useRef(0)

  useEffect(() => () => timers.clearAll(), [timers])

  useEffect(() => {
    const iv = window.setInterval(() => setTimeLeft(s => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(iv)
  }, [])

  useEffect(() => {
    if (timeLeft === 0) finish(scoreRef.current)
  }, [timeLeft, finish])

  const answer = (value: number) => {
    if (feedback !== null || timeLeft === 0) return
    setPicked(value)
    if (value === question.answer) {
      scoreRef.current += 50
      setScore(scoreRef.current)
      setFeedback('ok')
    } else {
      setFeedback('bad')
    }
    timers.schedule(() => {
      setFeedback(null)
      setPicked(null)
      setQuestion(makeMathQuestion())
    }, 520)
  }

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">🧮 {t.score}: {score}</span>
        <span className="gm-chip">⏱ {t.time}: {timeLeft}s</span>
      </div>
      <div className="gm-stage">
        <div className="gm-mates-q">{question.text} = ?</div>
        <div className="gm-mates-grid">
          {question.options.map(op => (
            <button
              key={op}
              type="button"
              className={
                'gm-mates-btn' +
                (feedback !== null && op === question.answer ? ' gm-mates-ok' : '') +
                (feedback === 'bad' && picked === op ? ' gm-mates-bad' : '')
              }
              onClick={() => answer(op)}
            >
              {op}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ── 5.5 Estrella: toca la estrella en la cuadrícula 3×3 ── */

function StarGame({ t, onFinish }: GameProps) {
  const [active, setActive] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(STAR_DURATION)
  const timers = useMemo(makeTimers, [])
  const finish = useGameFinish(onFinish)
  const scoreRef = useRef(0)
  const activeRef = useRef<number | null>(null)
  const spawnRef = useRef<() => void>(() => undefined)

  const spawn = useCallback(() => {
    const cell = Math.floor(Math.random() * STAR_CELLS.length)
    activeRef.current = cell
    setActive(cell)
    timers.schedule(() => {
      activeRef.current = null
      setActive(null)
      timers.schedule(() => spawnRef.current(), 280 + Math.random() * 420)
    }, 700 + Math.random() * 400)
  }, [timers])

  useEffect(() => {
    spawnRef.current = spawn
  })

  useEffect(() => {
    const iv = window.setInterval(() => setTimeLeft(s => Math.max(0, s - 1)), 1000)
    spawnRef.current()
    return () => {
      window.clearInterval(iv)
      timers.clearAll()
    }
  }, [timers])

  useEffect(() => {
    if (timeLeft === 0) {
      timers.clearAll()
      activeRef.current = null
      setActive(null)
      finish(scoreRef.current)
    }
  }, [timeLeft, timers, finish])

  const tapCell = (i: number) => {
    if (activeRef.current !== i || timeLeft === 0) return
    timers.clearAll()
    activeRef.current = null
    setActive(null)
    scoreRef.current += 25
    setScore(scoreRef.current)
    timers.schedule(() => spawnRef.current(), 250 + Math.random() * 350)
  }

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">⭐ {t.score}: {score}</span>
        <span className="gm-chip">⏱ {t.time}: {timeLeft}s</span>
      </div>
      <div className="gm-stage">
        <div className="gm-star-grid">
          {STAR_CELLS.map(i => (
            <button
              key={i}
              type="button"
              className={'gm-star-cell' + (active === i ? ' gm-star-on' : '')}
              onClick={() => tapCell(i)}
            >
              {active === i ? '⭐' : ''}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ── 5.6 Piedra, papel o tijera: mejor de 5 ── */

type PptResult = 'w' | 'd' | 'l'

function PPTGame({ t, onFinish }: GameProps) {
  const [phase, setPhase] = useState<'pick' | 'suspense' | 'reveal'>('pick')
  const [round, setRound] = useState(1)
  const [score, setScore] = useState(0)
  const [playerPick, setPlayerPick] = useState(0)
  const [appPick, setAppPick] = useState(0)
  const [history, setHistory] = useState<PptResult[]>([])
  const timers = useMemo(makeTimers, [])
  const finish = useGameFinish(onFinish)
  const scoreRef = useRef(0)
  const historyRef = useRef<PptResult[]>([])
  const advanceRef = useRef<() => void>(() => undefined)

  useEffect(() => () => timers.clearAll(), [timers])

  const advance = useCallback(() => {
    if (historyRef.current.length >= PPT_ROUNDS) {
      finish(scoreRef.current)
      return
    }
    setRound(historyRef.current.length + 1)
    setPhase('pick')
  }, [finish])

  useEffect(() => {
    advanceRef.current = advance
  })

  const pick = (i: number) => {
    if (phase !== 'pick') return
    setPlayerPick(i)
    setPhase('suspense')
    timers.schedule(() => {
      const app = Math.floor(Math.random() * PPT_ICONS.length)
      setAppPick(app)
      const outcome = ((i - app) + 3) % 3
      if (outcome === 1) scoreRef.current += 30
      else if (outcome === 0) scoreRef.current += 10
      setScore(scoreRef.current)
      const res: PptResult = outcome === 1 ? 'w' : outcome === 0 ? 'd' : 'l'
      historyRef.current = [...historyRef.current, res]
      setHistory(historyRef.current)
      setPhase('reveal')
      timers.schedule(() => advanceRef.current(), 1100)
    }, 600 + Math.random() * 300)
  }

  const last: PptResult | null = history.length > 0 ? history[history.length - 1] : null
  const lastResultText = last === 'w' ? t.win : last === 'd' ? t.draw : last === 'l' ? t.lose : ''

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">🎯 {t.round} {round}/{PPT_ROUNDS}</span>
        <span className="gm-chip">✨ {t.score}: {score}</span>
      </div>
      <div className="gm-stage">
        <div className="gm-ppt-history">
          {[0, 1, 2, 3, 4].map(i => {
            const h: PptResult | undefined = history[i]
            return <span key={i}>{h === 'w' ? '✅' : h === 'd' ? '➖' : h === 'l' ? '❌' : '⚪'}</span>
          })}
        </div>
        <div className="gm-ppt-vs">
          <span>{PPT_ICONS[playerPick]}</span>
          <span className="gm-ppt-vs-small">vs</span>
          <span>{phase === 'reveal' ? PPT_ICONS[appPick] : '❔'}</span>
        </div>
        <div className="gm-ppt-status">{phase === 'suspense' ? t.appThinking : phase === 'reveal' ? lastResultText : ''}</div>
        <div className="gm-ppt-row">
          {PPT_ICONS.map((icon, i) => (
            <button key={icon} type="button" className="gm-ppt-btn" disabled={phase !== 'pick'} onClick={() => pick(i)}>
              {icon}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════ 6. EL HUB ═══════════════ */

export default function GamesHub(props: GamesHubProps) {
  const t = DICTS[props.lang]
  const [tab, setTab] = useState<'games' | 'shop'>('games')
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  const [result, setResult] = useState<{ game: GameId; score: number } | null>(null)
  const [bests, setBests] = useState<Partial<Record<GameId, number>>>({})
  const [buyErrorItem, setBuyErrorItem] = useState<string | null>(null)
  const [buyingItem, setBuyingItem] = useState<string | null>(null)

  const bestsRef = useRef<Partial<Record<GameId, number>>>({})
  const resultRef = useRef<{ game: GameId; score: number } | null>(null)
  const buyTimerRef = useRef<number | null>(null)
  const mountedRef = useRef(false)
  const onEarnRef = useRef(props.onEarn)

  useEffect(() => {
    onEarnRef.current = props.onEarn
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BEST_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
      const rec = parsed as Record<string, unknown>
      const clean: Partial<Record<GameId, number>> = {}
      for (const id of GAME_IDS) {
        const v = rec[id]
        if (typeof v === 'number' && Number.isFinite(v)) clean[id] = v
      }
      bestsRef.current = clean
      setBests(clean)
    } catch {
      /* almacenamiento dañado o no disponible */
    }
  }, [])

  useEffect(() => {
    return () => {
      if (buyTimerRef.current !== null) window.clearTimeout(buyTimerRef.current)
    }
  }, [])

  const handleFinish = useCallback((game: GameId, score: number) => {
    if (resultRef.current) return
    resultRef.current = { game, score }
    onEarnRef.current(game, score)
    setResult(resultRef.current)
    const prev = bestsRef.current[game]
    if (prev === undefined || score > prev) {
      const next: Partial<Record<GameId, number>> = { ...bestsRef.current, [game]: score }
      bestsRef.current = next
      setBests(next)
      try {
        window.localStorage.setItem(BEST_KEY, JSON.stringify(next))
      } catch {
        /* almacenamiento no disponible */
      }
    }
  }, [])

  const clearBuyError = useCallback(() => {
    if (buyTimerRef.current !== null) {
      window.clearTimeout(buyTimerRef.current)
      buyTimerRef.current = null
    }
    setBuyErrorItem(null)
  }, [])

  const openGame = useCallback(
    (id: GameId) => {
      clearBuyError()
      resultRef.current = null
      setResult(null)
      setActiveGame(id)
      setRoundKey(k => k + 1)
    },
    [clearBuyError],
  )

  const backToHub = useCallback(() => {
    clearBuyError()
    resultRef.current = null
    setResult(null)
    setActiveGame(null)
  }, [clearBuyError])

  const playAgain = useCallback(() => {
    const r = resultRef.current
    if (r) openGame(r.game)
  }, [openGame])

  const changeTab = useCallback(
    (next: 'games' | 'shop') => {
      clearBuyError()
      setTab(next)
    },
    [clearBuyError],
  )

  const handleBuy = async (itemId: string): Promise<void> => {
    clearBuyError()
    setBuyingItem(itemId)
    let ok = false
    try {
      ok = await props.onBuy(itemId)
    } catch {
      ok = false
    }
    if (!mountedRef.current) return
    setBuyingItem(null)
    if (!ok) {
      setBuyErrorItem(itemId)
      buyTimerRef.current = window.setTimeout(() => {
        buyTimerRef.current = null
        if (mountedRef.current) setBuyErrorItem(null)
      }, 4000)
    }
  }

  return (
    <div className="gm-root">
      <style>{GM_CSS}</style>
      {activeGame === null ? (
        <>
          <div className="gm-header">
            <div className="gm-title">
              <CrownIcon size={22} />
              <span>{t.hubTitle}</span>
            </div>
            <div className="gm-coin-pill">
              <CoinIcon size={18} />
              <span>{props.coins}</span>
              <span className="gm-coin-label">{t.coins}</span>
            </div>
          </div>
          <div className="gm-tabs">
            <button
              type="button"
              className={tab === 'games' ? 'gm-tab gm-tab-active' : 'gm-tab'}
              onClick={() => changeTab('games')}
            >
              {t.tabGames}
            </button>
            <button
              type="button"
              className={tab === 'shop' ? 'gm-tab gm-tab-active' : 'gm-tab'}
              onClick={() => changeTab('shop')}
            >
              {t.tabShop}
            </button>
          </div>
          {tab === 'games' ? (
            <div className="gm-grid">
              {GAME_IDS.map(id => {
                const best = bests[id]
                return (
                  <button key={id} type="button" className="gm-card" onClick={() => openGame(id)}>
                    <span className="gm-card-icon">{GAME_EMOJI[id]}</span>
                    <span className="gm-card-name">{t.games[id]}</span>
                    <span className="gm-card-instr">{t.instructions[id]}</span>
                    {best !== undefined && (
                      <span className="gm-card-best">
                        <CrownIcon size={12} /> {t.record}: {best}
                      </span>
                    )}
                    <span className="gm-card-play">{t.play} ▸</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div>
              <div className="gm-shop-title">{t.shopTitle}</div>
              {props.shopItems.length === 0 ? (
                <div className="gm-empty">{t.shopEmpty}</div>
              ) : (
                <div className="gm-shop-grid">
                  {props.shopItems.map(item => {
                    const isOwned = props.owned.includes(item.id)
                    return (
                      <div key={item.id} className="gm-shop-card">
                        <span className="gm-sticker">{item.stickerId.charAt(0).toUpperCase()}</span>
                        <span className="gm-shop-name">{item.id}</span>
                        <span className="gm-cost">
                          <CoinIcon size={14} /> {item.cost}
                        </span>
                        {isOwned ? (
                          <span className="gm-owned">✓ {t.owned}</span>
                        ) : (
                          <button
                            type="button"
                            className="gm-btn"
                            disabled={buyingItem === item.id}
                            onClick={() => {
                              handleBuy(item.id)
                            }}
                          >
                            {buyingItem === item.id ? '…' : t.buy}
                          </button>
                        )}
                        {buyErrorItem === item.id && <div className="gm-no-coins">{t.noCoins}</div>}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </>
      ) : result !== null ? (
        <div className="gm-panel">
          <div className="gm-final">
            <div className="gm-final-emoji">🏆</div>
            <div className="gm-final-msg">{t.veryGood}</div>
            <div className="gm-final-label">{t.score}</div>
            <div className="gm-final-score">{result.score}</div>
            <div className="gm-final-btns">
              <button type="button" className="gm-btn" onClick={playAgain}>
                {t.playAgain}
              </button>
              <button type="button" className="gm-ghost" onClick={backToHub}>
                {t.exit}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="gm-panel">
          <div className="gm-panel-top">
            <button type="button" className="gm-ghost" onClick={backToHub}>
              ← {t.back}
            </button>
            <span className="gm-panel-name">{t.games[activeGame]}</span>
          </div>
          <p className="gm-instr">{t.instructions[activeGame]}</p>
          {activeGame === 'memoria' && (
            <MemoryGame key={`memoria-${roundKey}`} t={t} onFinish={s => handleFinish('memoria', s)} />
          )}
          {activeGame === 'reflejos' && (
            <ReflexGame key={`reflejos-${roundKey}`} t={t} onFinish={s => handleFinish('reflejos', s)} />
          )}
          {activeGame === 'corazones' && (
            <HeartsGame key={`corazones-${roundKey}`} t={t} onFinish={s => handleFinish('corazones', s)} />
          )}
          {activeGame === 'mates' && (
            <MatesGame key={`mates-${roundKey}`} t={t} onFinish={s => handleFinish('mates', s)} />
          )}
          {activeGame === 'estrella' && (
            <StarGame key={`estrella-${roundKey}`} t={t} onFinish={s => handleFinish('estrella', s)} />
          )}
          {activeGame === 'ppt' && (
            <PPTGame key={`ppt-${roundKey}`} t={t} onFinish={s => handleFinish('ppt', s)} />
          )}
        </div>
      )}
    </div>
  )
}
