'use client'
import {Feedback} from './feedback'
import {Scenery,SCENE_STEP,sceneFor} from './scenery'
import {Tide} from './tide'
import {heat,glow} from './pressure'
import {fx,switchAudio,defaults,setMix,track,holdAudio} from './sfx'
import {Mark,Token,Charm} from './marks'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {Lights,Echo,Studio,Mosaic} from './arcade'
const order=['bolitas','dulces','piezas','cruzada','luces','eco','miel'] as const
export type GameId = typeof order[number]

export interface ShopItem {
  id: string
  cost: number
  stickerId: string
}

type Lang = 'es' | 'en' | 'pt' | 'fr' | 'it' | 'de'

export interface GamesHubProps {
  renderItem: (id:string)=>React.ReactNode
  retry:string
  lang: Lang
  coins: number
  coinsToday: number
  owned: string[]
  shopItems: ShopItem[]
  onEarn: (game: GameId, score: number, roundKey:string) => Promise<number|null>
  onBuy: (itemId: string) => Promise<boolean>
  onSpendCoins?: (n: number) => Promise<boolean>
}

/* ═══════════════ 1. IDIOMAS ═══════════════ */

interface Dict {
  hubTitle: string
  coins: string
  coinRate: string
  tabGames: string
  tabShop: string
  play: string
  back: string
  exit: string
  record: string
  points: string
  pieces: string
  finish: string
  over: string
  combo: string
  wave: string
  today: string
  shopTitle: string
  shopEmpty: string
  buy: string
  owned: string
  noCoins: string
  veryGood: string
  playAgain: string
  games: Record<GameId, string>
  instructions: Record<GameId, string>
  potHammer: string
  potHammerH: string
  potArrows: string
  potArrowsH: string
  potBrush: string
  potBrushH: string
  potPlus5: string
  potPlus5H: string
  potShuffle: string
  potShuffleH: string
  potBomb: string
  potBombH: string
  stuckTitle: string
  stuckMsg: string
}

const DICTS: Record<Lang, Dict> = {
  es: {
    hubTitle: 'Zona de juegos',
    coins: 'monedas',
    coinRate: 'Cada 100 puntos ganas 1 moneda al terminar. Máximo 12 por partida y 60 al día entre los siete juegos. El límite se reinicia a medianoche en Colombia.',
    tabGames: 'Juegos',
    tabShop: 'Tienda',
    play: 'Jugar',
    back: 'Volver',
    exit: 'Salir',
    record: 'Récord',
    points: 'Puntos',
    pieces: 'piezas',
    finish: 'Cobrar y salir',
    over: 'Se llenó de bolitas',
    combo: 'Combo',
    wave: 'Cadena',
    potHammer: 'Martillo', potHammerH: 'Toca una ficha para quitarla',
    potArrows: 'Intercambio', potArrowsH: 'Toca dos fichas para intercambiarlas',
    potBrush: 'Brocha', potBrushH: 'Toca la ficha a cambiar y luego la ficha modelo',
    potPlus5: 'Lluvia +5', potPlus5H: '5 fichas se vuelven mágicas',
    potShuffle: 'Mezclar', potShuffleH: 'Baraja todo el tablero',
    potBomb: 'Bomba', potBombH: 'Toca dónde explotar la bomba',
    stuckTitle: '¡Sin jugadas!',
    stuckMsg: 'Usa un potenciador… o espera un poco: se baraja solo.',
    today: 'hoy',
    shopTitle: 'Tienda de mascotas',
    shopEmpty: 'Pronto habrá cositas nuevas',
    buy: 'Comprar',
    owned: 'Ya es tuyo',
    noCoins: 'Te faltan monedas: ¡juega más!',
    veryGood: '¡Qué bien!',
    playAgain: 'Jugar otra vez',
    games:  {luces:"Luciérnagas",eco:"Eco polar",miel:"Estudio de cerámica", bolitas:"Marea de color", dulces:"Taller de joyas", piezas: 'Unir piezas', cruzada: 'Cruzada' },
    instructions:  {luces:"Enciende todas las luciérnagas antes de agotar tus movimientos. Cada toque cambia la luz elegida y sus vecinas arriba, abajo y a los lados. ↶ deshace un toque y ⟳ reinicia el tablero.",eco:"Mira qué números se iluminan. Cuando aparezca ←, tócalos en orden inverso. Si ves 2, 5, 7, toca 7, 5, 2. Tienes tres vidas.",miel:"Toca las piezas descubiertas. Tres iguales desaparecen de la bandeja. Vacía el estudio sin llenar los siete espacios. Usa ↶ hasta tres veces por tablero para devolver la última pieza disponible.",
      bolitas:"Apunta y suelta para juntar tres o más burbujas del mismo color. Usa las paredes para rebotar. Las burbujas sin apoyo caen. Las filas bajan sin parar. ↓ cuenta los fallos antes de un empujón extra. Evita la línea roja. Tras 3 aciertos el disparo ✹ estalla en área. Tras 6, ✺ limpia el color lanzado.",
      dulces:"Desliza una gema o toca dos vecinas. Alinea 3 para recogerlas, 4 para lanzar un cohete, 5 para crear un prisma y 6 o más para una supernova. Una L o T crea una bomba y un cuadrado de 2 × 2 crea un avión. Toca dos veces un poder para usarlo o intercambia dos poderes para combinarlos. Reúne las gemas del encargo. Si lo terminas antes de que el contador llegue a cero, ganas 24 puntos extra. Después puedes seguir sin penalización.",
      cruzada: 'Toca una bolita y se cruza su fila y su columna: todas las iguales que estén en la cruz se van. Haz otro cruce rápidamente para ganar 3 puntos extra.',
      piezas: "Encuentra parejas. Después, desliza una pieza vecina al hueco para reconstruir la imagen. Ordena los números del 1 al 8 y deja el hueco abajo a la derecha.",
    },
  },
  en: {
    hubTitle: 'Games zone',
    coins: 'coins',
    coinRate: 'Earn 1 coin per 100 points when you finish. Up to 12 per round and 60 daily across all games. Resets at midnight in Colombia.',
    tabGames: 'Games',
    tabShop: 'Shop',
    play: 'Play',
    back: 'Back',
    exit: 'Exit',
    record: 'Best',
    points: 'Points',
    pieces: 'pieces',
    finish: 'Cash out & exit',
    over: 'The jar is full',
    combo: 'Combo',
    wave: 'Chain',
    potHammer: 'Hammer', potHammerH: 'Tap a tile to remove it',
    potArrows: 'Swap', potArrowsH: 'Tap two tiles to swap them',
    potBrush: 'Brush', potBrushH: 'Tap the tile to change, then the model tile',
    potPlus5: '+5 Rain', potPlus5H: '5 tiles turn magic',
    potShuffle: 'Shuffle', potShuffleH: 'Reshuffle the whole board',
    potBomb: 'Bomb', potBombH: 'Tap where the bomb explodes',
    stuckTitle: 'No moves left!',
    stuckMsg: 'Use a booster… or wait a bit: the board reshuffles itself.',
    today: 'today',
    shopTitle: 'Pet shop',
    shopEmpty: 'New goodies coming soon',
    buy: 'Buy',
    owned: 'Owned',
    noCoins: 'Not enough coins: play more!',
    veryGood: 'Well done!',
    playAgain: 'Play again',
    games:  {luces:"Fireflies",eco:"Polar Echo",miel:"Pottery Studio", bolitas:"Color Tide", dulces:"Jewel Workshop", piezas: 'Match pieces', cruzada: 'Criss-cross' },
    instructions:  {luces:"Light them all within the move limit. Tapping toggles that light and its four direct neighbors. ↶ undoes a move and ⟳ resets.",eco:"Watch the numbers. At ← repeat them in reverse order. You have three lives.",miel:"Tap uncovered pieces. Three matching pieces leave the tray. Clear all layers before the seven slots fill. ↶ returns the last item.",
      bolitas:"Aim and release to join three bubbles. Bounce off walls. ↓ counts misses until an extra push as rows descend. Clear the board before the line.",
      dulces:"Swap neighbors to line up three gems. Four create powers. Collect the requested gems before the counter runs out for a bonus.",
      cruzada: 'Tap a piece and its row and column get crossed: every alike piece inside the cross goes away. Consecutive crosses multiply the points. Endless.',
      piezas: "Find pairs. After that, slide tiles into the gap to restore the image in order from 1 to 8.",
    },
  },
  pt: {
    hubTitle: 'Zona de jogos',
    coins: 'moedas',
    coinRate: 'Ganhe 1 moeda por 100 pontos ao terminar. Até 12 por partida e 60 por dia no total. Reinicia à meia-noite na Colômbia.',
    tabGames: 'Jogos',
    tabShop: 'Loja',
    play: 'Jogar',
    back: 'Voltar',
    exit: 'Sair',
    record: 'Recorde',
    points: 'Pontos',
    pieces: 'peças',
    finish: 'Trocar e sair',
    over: 'Encheu de bolinhas',
    combo: 'Combo',
    wave: 'Cadeia',
    potHammer: 'Martelo', potHammerH: 'Toque uma peça para removê-la',
    potArrows: 'Troca', potArrowsH: 'Toque duas peças para trocá-las',
    potBrush: 'Pincel', potBrushH: 'Toque a peça a mudar e depois a peça modelo',
    potPlus5: 'Chuva +5', potPlus5H: '5 peças viram mágicas',
    potShuffle: 'Misturar', potShuffleH: 'Embaralha o tabuleiro todo',
    potBomb: 'Bomba', potBombH: 'Toque onde a bomba explode',
    stuckTitle: 'Sem jogadas!',
    stuckMsg: 'Use um potencializador… ou espere um pouco: embaralha sozinho.',
    today: 'hoje',
    shopTitle: 'Loja de bichinhos',
    shopEmpty: 'Em breve, novidades',
    buy: 'Comprar',
    owned: 'Já é seu',
    noCoins: 'Faltam moedas: jogue mais!',
    veryGood: 'Muito bem!',
    playAgain: 'Jogar de novo',
    games:  {luces:"Vagalumes",eco:"Eco polar",miel:"Ateliê de cerâmica", bolitas:"Maré de cores", dulces:"Oficina de joias", piezas: 'Unir peças', cruzada: 'Cruzada' },
    instructions:  {luces:"Acenda todas as luzes no limite de jogadas. Cada toque inverte a luz e as quatro vizinhas diretas. ↶ desfaz e ⟳ reinicia.",eco:"Observe os números. Quando surgir ← repita na ordem inversa. Você tem três vidas.",miel:"Toque nas peças livres e faça trios. Esvazie as camadas antes de ocupar os sete espaços. ↶ devolve a última peça.",
      bolitas:"Mire e solte para unir três bolhas. Use as paredes. ↓ conta os erros até a descida extra. Limpe antes da linha.",
      dulces:"Troque vizinhas para alinhar três gemas. Quatro criam poderes. Complete o pedido antes do contador zerar para ganhar bônus.",
      cruzada: 'Toque uma bolinha e a fileira e a coluna dela se cruzam: todas as iguais dentro da cruz vão embora. Cruzas seguidos multiplicam os pontos. Infinito.',
      piezas: "Encontre pares. Depois, deslize peças para o espaço vazio em ordem de 1 a 8.",
    },
  },
  fr: {
    hubTitle: 'Zone de jeux',
    coins: 'pièces',
    coinRate: '100 points donnent 1 pièce en fin de partie. Maximum 12 par partie et 60 par jour au total. Remise à zéro à minuit en Colombie.',
    tabGames: 'Jeux',
    tabShop: 'Boutique',
    play: 'Jouer',
    back: 'Retour',
    exit: 'Sortir',
    record: 'Record',
    points: 'Points',
    pieces: 'pièces',
    finish: 'Encaisser et sortir',
    over: 'Le pot est plein',
    combo: 'Combo',
    wave: 'Chaîne',
    potHammer: 'Maillet', potHammerH: 'Touche une gemme pour le retirer',
    potArrows: 'Échange', potArrowsH: 'Touche deux gemmes pour les échanger',
    potBrush: 'Pinceau', potBrushH: 'Touche la gemme à changer puis la gemme modèle',
    potPlus5: 'Pluie +5', potPlus5H: '5 pièces deviennent magiques',
    potShuffle: 'Mélanger', potShuffleH: 'Mélange tout le plateau',
    potBomb: 'Bombe', potBombH: 'Touche où la bombe explose',
    stuckTitle: 'Plus de coups !',
    stuckMsg: 'Utilise un booster… ou patiente : le plateau se mélange tout seul.',
    today: 'aujourd’hui',
    shopTitle: 'Boutique à animaux',
    shopEmpty: 'Bientôt des nouveautés',
    buy: 'Acheter',
    owned: 'À toi',
    noCoins: 'Pas assez de pièces : joue plus !',
    veryGood: 'Bravo !',
    playAgain: 'Rejouer',
    games:  {luces:"Lucioles",eco:"Écho polaire",miel:"Atelier de poterie", bolitas:"Marée colorée", dulces:"Atelier de bijoux", piezas: 'Relier pièces', cruzada: 'Croisée' },
    instructions:  {luces:"Allume toutes les lucioles en un nombre limité de coups. Chaque touche inverse la case et ses quatre voisines directes. ↶ annule et ⟳ recommence.",eco:"Observe les chiffres. Au signal ← répète la suite en sens inverse. Tu as trois vies.",miel:"Touche les pièces libres. Les trios disparaissent. Vide les couches avant de remplir les sept places. ↶ annule le dernier choix.",
      bolitas:"Vise et relâche pour réunir trois bulles. Utilise les murs. ↓ indique les ratés avant une poussée supplémentaire. Évite la ligne.",
      dulces:"Aligne trois gemmes voisines. Quatre créent un pouvoir. Termine la commande avant la fin du compteur pour un bonus.",
      cruzada: 'Touche une bulle : sa ligne et sa colonne se croisent et toutes les identiques de la croix disparaissent. Les croix consécutives multiplient les points. Infini.',
      piezas: "Trouve les paires. Ensuite, glisse les pièces vers la case vide dans l’ordre de 1 à 8.",
    },
  },
  it: {
    hubTitle: 'Zona giochi',
    coins: 'monete',
    coinRate: '100 punti valgono 1 moneta a fine partita. Massimo 12 a partita e 60 al giorno in totale. Riparte a mezzanotte in Colombia.',
    tabGames: 'Giochi',
    tabShop: 'Negozio',
    play: 'Gioca',
    back: 'Indietro',
    exit: 'Esci',
    record: 'Record',
    points: 'Punti',
    pieces: 'pezzi',
    finish: 'Incassa ed esci',
    over: 'Il barattolo è pieno',
    combo: 'Combo',
    wave: 'Catena',
    potHammer: 'Martello', potHammerH: 'Tocca una gemma per toglierla',
    potArrows: 'Scambia', potArrowsH: 'Tocca due gemme per scambiarle',
    potBrush: 'Pennello', potBrushH: 'Tocca la gemma da cambiare poi la gemma modello',
    potPlus5: 'Pioggia +5', potPlus5H: '5 pezzi diventano magici',
    potShuffle: 'Mescolare', potShuffleH: 'Rimescola tutto il tabellone',
    potBomb: 'Bomba', potBombH: 'Tocca dove la bomba esplode',
    stuckTitle: 'Nessuna mossa!',
    stuckMsg: 'Usa un potenziamento… o aspetta un attimo: si rimescola da solo.',
    today: 'oggi',
    shopTitle: 'Negozio di mascotte',
    shopEmpty: 'Presto novità',
    buy: 'Compra',
    owned: 'È tuo',
    noCoins: 'Mancano monete: gioca di più!',
    veryGood: 'Che bene!',
    playAgain: 'Gioca ancora',
    games:  {luces:"Lucciole",eco:"Eco polare",miel:"Ceramiche", bolitas:"Marea di colori", dulces:"Laboratorio di gioielli", piezas: 'Unire pezzi', cruzada: 'Croce' },
    instructions:  {luces:"Accendi tutte le luci entro il limite di mosse. Ogni tocco inverte la luce e le quattro vicine dirette. ↶ annulla e ⟳ ricomincia.",eco:"Osserva i numeri. Quando appare ← ripetili in ordine inverso. Hai tre vite.",miel:"Tocca i pezzi liberi. Tre uguali spariscono. Svuota gli strati prima di riempire i sette posti. ↶ restituisce il pezzo.",
      bolitas:"Mira e rilascia per unire tre bolle. Usa i muri. ↓ conta gli errori prima della spinta extra. Evita la linea.",
      dulces:"Allinea tre gemme vicine. Quattro creano poteri. Completa la richiesta prima della fine del conto per un bonus.",
      cruzada: 'Tocca una biglia: la sua riga e la sua colonna si incrociano e tutte le uguali della croce spariscono. Le croci di fila moltiplicano i punti. Infinito.',
      piezas: "Trova le coppie. Poi fai scorrere i pezzi nello spazio vuoto da 1 a 8.",
    },
  },
  de: {
    hubTitle: 'Spielezone',
    coins: 'Münzen',
    coinRate: 'Je 100 Punkte gibt es am Ende 1 Münze. Bis zu 12 pro Runde und insgesamt 60 pro Tag. Neustart um Mitternacht in Kolumbien.',
    tabGames: 'Spiele',
    tabShop: 'Shop',
    play: 'Spielen',
    back: 'Zurück',
    exit: 'Beenden',
    record: 'Rekord',
    points: 'Punkte',
    pieces: 'Karten',
    finish: 'Abholen & raus',
    over: 'Der Glas ist voll',
    combo: 'Combo',
    wave: 'Kette',
    potHammer: 'Hammer', potHammerH: 'Tippe auf ein Teilchen, um es zu entfernen',
    potArrows: 'Tausch', potArrowsH: 'Tippe auf zwei Teilchen, um sie zu tauschen',
    potBrush: 'Pinsel', potBrushH: 'Tippe auf das zu ändernde Teilchen, dann auf das Vorbild',
    potPlus5: '+5-Regen', potPlus5H: '5 Teilchen werden magisch',
    potShuffle: 'Mischen', potShuffleH: 'Mischt das ganze Brett neu',
    potBomb: 'Bombe', potBombH: 'Tippe, wo die Bombe explodiert',
    stuckTitle: 'Keine Züge mehr!',
    stuckMsg: 'Nimm einen Booster… oder warte kurz: das Brett mischt sich selbst.',
    today: 'heute',
    shopTitle: 'Haustier-Shop',
    shopEmpty: 'Bald gibt es Neues',
    buy: 'Kaufen',
    owned: 'Hast du',
    noCoins: 'Zu wenig Münzen: spiel mehr!',
    veryGood: 'Super!',
    playAgain: 'Nochmal spielen',
    games:  {luces:"Glühwürmchen",eco:"Polarecho",miel:"Keramikstudio", bolitas:"Farbenflut", dulces:"Juwelierwerkstatt", piezas: 'Teile paaren', cruzada: 'Kreuz' },
    instructions:  {luces:"Schalte alle Lichter in den verfügbaren Zügen ein. Tippen schaltet auch die vier direkten Nachbarn um. ↶ macht rückgängig und ⟳ startet neu.",eco:"Beobachte die Zahlen. Bei ← tippe sie in umgekehrter Reihenfolge an. Du hast drei Leben.",miel:"Tippe freie Teile an. Dreiergruppen verschwinden. Räume alle Ebenen vor dem siebten Platz ab. ↶ legt das letzte Teil zurück.",
      bolitas:"Ziele und lass los. Verbinde drei Blasen. Nutze die Wände. ↓ zeigt Fehlwürfe bis zum zusätzlichen Schub. Vermeide die Linie.",
      dulces:"Tausche Nachbarn für drei gleiche Edelsteine. Vier geben Kräfte. Erfülle den Auftrag vor Ablauf des Zählers für einen Bonus.",
      cruzada: 'Tippe auf eine Kugel: Ihre Reihe und Spalte kreuzen sich, alle gleichen innerhalb des Kreuzes fliegen weg. Folgende Kreuze vervielfachen die Punkte. Endlos.',
      piezas: "Finde Paare. Danach schiebe die Teile von 1 bis 8 in die richtige Reihenfolge.",
    },
  },
}

/* ═══════════════ 2. ARTE TIerno (sin emojis) ═══════════════
   Formas pastel dibujadas en SVG. Cada dulce/figura tiene SU forma, así
   también funcionan para daltónicos. */

function CoinIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="var(--gold, #ffd166)" />
      <circle cx="12" cy="12" r="6.6" fill="none" stroke="rgba(122, 74, 0, 0.5)" strokeWidth="1.6" />
      <path d="M12 7.4l1.15 2.6 2.85.35-2.1 1.9.6 2.85L12 13.7l-2.5 1.4.6-2.85-2.1-1.9 2.85-.35z" fill="rgba(122, 74, 0, 0.55)" />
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
.gm-card-icon{display:flex;align-items:center;height:38px;}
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
.gm-hud{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.gm-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,135,176,0.25);font-size:13px;font-weight:700;}
.gm-chip b{font-size:14.5px;color:var(--gold,#ffd166);}
.gm-stage{position:relative;width:100%;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);overflow:hidden;}
.gm-canvas{display:block;width:100%;touch-action:none;cursor:crosshair;}
.gm-board{position:relative;width:100%;max-width:440px;margin:0 auto;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);overflow:hidden;touch-action:none;}
.gm-tile{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;transition:transform .16s ease;will-change:transform;}
.gm-tile-sel{animation:gm-sel .5s ease-in-out infinite alternate;}
@keyframes gm-sel{from{scale:1}to{scale:1.08}}
.gm-tile-pop{animation:gm-pop .18s ease forwards;}
@keyframes gm-pop{to{scale:0;opacity:0}}
.gm-flash{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--font-cursive,cursive);font-size:30px;color:var(--gold,#ffd166);background:rgba(22,10,30,0.45);border-radius:18px;animation:gm-flashin .5s ease;z-index:5;pointer-events:none;}
@keyframes gm-flashin{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}
.gm-shake-once{animation:gm-shake .32s ease;}
@keyframes gm-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@media (prefers-reduced-motion:reduce){.gm-shake-once{animation:none}}
.gm-over{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(11,4,22,0.82);z-index:6;border-radius:18px;text-align:center;padding:20px;}
.gm-over-t{font-family:var(--font-cursive,cursive);font-size:24px;color:var(--pink,#ff4f8b);}
.gm-final{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;padding:30px 16px;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);text-align:center;}
.gm-final-msg{display:flex;align-items:center;gap:8px;font-family:var(--font-cursive,cursive);font-size:26px;color:var(--pink,#ff4f8b);}
.gm-final-label{font-size:12.5px;opacity:0.8;margin-top:6px;}
.gm-final-score{font-size:52px;font-weight:800;color:var(--gold,#ffd166);line-height:1.05;}
.gm-final-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:12px;}
`

const BEST_KEY = 'nh-games-best-v2'

/* Puntaje -> récord en localStorage (por dispositivo) */
function loadBests(): Partial<Record<GameId, number>> {
  try {
    const raw = window.localStorage.getItem(BEST_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Partial<Record<GameId, number>> = {}
    for (const g of order) {
      const v = (parsed as Record<string, unknown>)[g]
      if (typeof v === 'number' && Number.isFinite(v)) out[g] = v
    }
    return out
  } catch {
    return {}
  }
}

function saveBest(game: GameId, score: number): Partial<Record<GameId, number>> {
  const b = loadBests()
  const prev = b[game]
  if (prev !== undefined && prev >= score) return b
  const next = { ...b, [game]: score }
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(next))
  } catch {
    /* sin espacio: el récord local solo no se guarda */
  }
  return next
}

const D_COLS = 8
const D_ROWS = 8
const D_SHAPES = 6 // corazones, estrellas, nubes, flores, caramelos, lunas

interface Tile {
  entry?: number
  id: number
  s: number
  sp: number /* 0 normal · 1..6 poder (ver PODER_IMG) */
}

/* ═══════════════ 2b. ARTE DEL MATCH-3 (piezas ilustradas) ═══════════════
   Las 6 piezas dibujadas para el juego + los 6 poderes (al unir 4 o más) +
   los 6 potenciadores (ayudas que se compran con monedas). */

const POT_IMG = {
  martillo: '/game/pot-martillo.webp',
  flechas: '/game/pot-flechas.webp',
  brocha: '/game/pot-brocha.webp',
  mas5: '/game/pot-mas5.webp',
  arcoiris: '/game/pot-arcoiris.webp',
  bomba: '/game/pot-bomba.webp',
} as const
type PotId = keyof typeof POT_IMG
const POT_COST: Record<PotId, number> = {
  martillo: 8, flechas: 8, brocha: 12, mas5: 15, arcoiris: 15, bomba: 15,
}

let piezasPrecargadas = false
function precargarPiezas() {
  if (piezasPrecargadas || typeof window === 'undefined') return
  piezasPrecargadas = true
  for (const src of ['/game/atelier.webp', ...Object.values(POT_IMG)]) {
    const im = new Image()
    im.src = src
  }
}

/* Estilos extra del match-3 (barra de potenciadores, banner de atasco) */
const DULCES_CSS = `
.gm-pots{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;max-width:440px;margin:0 auto;width:100%;}
.gm-pot{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px 5px;border-radius:14px;border:1px solid rgba(255,135,176,0.35);background:rgba(22,10,30,0.72);cursor:pointer;transition:transform .12s ease;}
.gm-pot:active{transform:scale(0.94);}
.gm-pot img{width:30px;height:30px;object-fit:contain;}
.gm-pot-cost{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:800;color:var(--gold,#ffd166);}
.gm-pot-armed{border-color:#ffd166;box-shadow:0 0 10px rgba(255,209,102,0.5);background:rgba(60,30,10,0.72);}
.gm-pot:disabled{opacity:0.45;cursor:default;}
.gm-hint{text-align:center;font-size:12.5px;font-weight:700;color:var(--gold,#ffd166);min-height:18px;}
.gm-stuck{max-width:440px;margin:0 auto;width:100%;padding:10px 14px;border-radius:14px;background:rgba(120,30,60,0.55);border:1px solid rgba(255,135,176,0.6);text-align:center;animation:gm-stuckpulse 1.1s ease-in-out infinite alternate;}
.gm-stuck b{font-family:var(--font-cursive,cursive);font-size:17px;color:#ffd166;display:block;}
.gm-stuck span{font-size:12px;opacity:0.9;}
@keyframes gm-stuckpulse{from{opacity:0.72}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.gm-stuck{animation:none}}
`

type Run={cells:number[],dir:number}
export function patterns(b:(Tile|null)[]){
 const runs:Run[]=[]
 for(let i=0;i<64;i++){
  const s=b[i]?.s
  if(s===undefined)continue
  for(const d of [1,8]){
   if((d===8||i%8)&&b[i-d]?.s===s)continue
   const cells=[i]
   for(let j=i+d;(d===8||j%8!==0)&&b[j]?.s===s;j+=d)cells.push(j)
   if(cells.length>=3)runs.push({cells,dir:d})
  }
  if(i%8!==7&&[1,8,9].every(d=>b[i+d]?.s===s))runs.push({cells:[i,i+1,i+8,i+9],dir:0})
 }
 return runs
}
export function craft(runs:Run[],pref:number|null){
 const made:{idx:number,sp:number}[]=[]
 const taken=new Set<Run>()
 for(const r of runs.slice().sort((a,b)=>b.cells.length-a.cells.length)){
  if(taken.has(r))continue
  const n=r.cells.length
  const cross=r.dir&&runs.find(q=>q.dir&&q.dir!==r.dir&&q.cells.some(x=>r.cells.includes(x)))
  const sp=n>=6?8:n===5?6:cross?3:!r.dir?7:n===4?(r.dir===1?1:2):0
  if(!sp)continue
  const idx=sp===3&&cross?r.cells.find(i=>cross.cells.includes(i))!:
   pref!==null&&r.cells.includes(pref)?pref:r.cells[Math.floor(n/2)]
  made.push({idx,sp})
  runs.filter(q=>q.cells.some(x=>r.cells.includes(x))).forEach(q=>taken.add(q))
 }
 return made
}
function Power({sp}:{sp:number}){
 return <span className={'insignia badge'+sp} aria-hidden>
 <svg viewBox="0 0 48 48" fill="#fff5c8" stroke="#904422" strokeWidth="1.2" strokeLinejoin="round">
 {sp<=2?<><path fill="#ff7045" d="M16 20 6 8l18 5v21L6 40l10-14"/><path d="M4 24Q22 5 44 24 23 43 4 24"/><circle cx="28" cy="24" r="5" fill="#43daff"/></>:
 sp===7?<><path d="M3 17 45 4 31 44 21 28Z"/><path d="m21 28-6 10 1-15L45 4Z" fill="#56cffa"/></>:
 sp===3||sp===5?<><path stroke="#fff" fill="none" strokeWidth="4" d="M23 18Q24 3 36 9"/><circle cx="22" cy="28" r="16" fill="#392952" stroke="#ffdc85" strokeWidth="3"/><path d="m35 2 2 5 6-1-4 5 2 5-6-3-5 3 2-6-4-4 6 1Z"/><path d="M13 25Q15 18 22 18" stroke="white" strokeWidth="3"/></>:
 sp===6?<circle cx="24" cy="24" r="21" fill="none" stroke="white" strokeDasharray="8 3" strokeWidth="3"/>:
 <path d="m24 1 5 15 12-9-9 12 15 5-15 5 9 12-12-9-5 15-5-15-12 9 9-12-15-5 15-5L7 7l12 9Z"/>}
 </svg></span>
}
function Workshop({
  t, onFinish, onScore, coins, onSpendCoins,
}: {
  t: Dict
  onFinish: () => void
  onScore: (s: number) => void
  coins: number
  onSpendCoins?: (n: number) => Promise<boolean>
}) {
  const nextId = useRef(1)
  const boardRef = useRef<(Tile | null)[]>([])
  const scoreRef = useRef(0)
  const busyRef = useRef(false)
  const [score, setScore] = useState(0)
  const [wave, setWave] = useState(0)
  const swipe = useRef<{x:number;y:number;pointer:number}|null>(null)
  const skipClick = useRef(false)
  const [sel, setSel] = useState<number | null>(null)
  const [popping, setPopping] = useState<Set<number>>(new Set())
  const [ver, setVer] = useState(0)
  const [armed, setArmed] = useState<PotId | null>(null)
  const [pickA, setPickA] = useState<number | null>(null) /* brocha/flechas: 1ª ficha */
  const [hint, setHint] = useState<string>('')
  const [stuck, setStuck] = useState(false)
  const [coinsMsg, setCoinsMsg] = useState(false)
  const [orderNumber,advance]=useState(1)
  const orderRef=useRef({index:1,needed:5,moves:10,target:0})
  const [seal,setSeal]=useState(0)
  const {needed,moves}=orderRef.current
  const job=(indices:Set<number>,b:(Tile|null)[])=>{
    const order=orderRef.current
    for(const i of indices)if(b[i]?.s===order.target)order.needed--
    if(order.needed<=0){
      const bonus=order.moves>=0?24:0
      scoreRef.current+=bonus
      setScore(scoreRef.current);onScore(scoreRef.current)
      fx('dulces',5);setSeal(bonus+1);window.setTimeout(()=>setSeal(0),1150)
      order.index++;order.needed=5+heat(scoreRef.current);order.moves=10-Math.floor(heat(scoreRef.current)/2);order.target=(order.target+1)%colors()
      advance(order.index)
    }
  }

  useEffect(() => {
    precargarPiezas()
  }, [])

  const findMatches=(b:(Tile|null)[])=>new Set(patterns(b).flatMap(r=>r.cells))
  const sleep = (ms:number)=>new Promise(res=>setTimeout(res,ms))
  const delayBlast=useRef(false)
  const [effects,showEffects]=useState<{at:number,power:number,to:number}[]>([])
  const living=useRef(true)
  useEffect(()=>{living.current=true;return ()=>{living.current=false}},[])
  const colors=()=>heat(scoreRef.current)>0?6:5
  const fill=(b:(Tile|null)[])=>{
    // Construct a stable board locally rather than re-rolling entire grids.
    for(let pass=0;pass<16;pass++){
      for(let i=0;i<64;i++){
        const x=i%8,forbid=new Set<number>()
        if(x>=2&&b[i-1]?.s===b[i-2]?.s)forbid.add(b[i-1]!.s)
        if(i>=16&&b[i-8]?.s===b[i-16]?.s)forbid.add(b[i-8]!.s)
        if(i>=8&&x&&b[i-1]?.s===b[i-8]?.s&&b[i-1]?.s===b[i-9]?.s)forbid.add(b[i-1]!.s)
        const pool=Array.from({length:colors()},(_,k)=>k).filter(k=>!forbid.has(k))
        b[i]={s:pool[Math.floor(Math.random()*pool.length)],id:nextId.current++,sp:b[i]?.sp||0}
      }
      if(anyMove(b))return
    }
    b[27]!.sp=3
  }
  const applyGravity = (b: (Tile | null)[]) => {
    for (let c = 0; c < D_COLS; c++) {
      let write = D_ROWS - 1
      for (let r = D_ROWS - 1; r >= 0; r--) {
        const tile = b[r * D_COLS + c]
        if (tile) {
          b[r * D_COLS + c] = null
          b[write * D_COLS + c] = tile
          write--
        }
      }
      for (let r = write; r >= 0; r--) {
        const s=Math.floor(Math.random()*colors())
        b[r * D_COLS + c] = { id: nextId.current++, s, sp: 0, entry:write+1 }
      }
    }
  }

  const anyMove = (b: (Tile | null)[]): boolean => {
    for (let r = 0; r < D_ROWS; r++) {
      for (let c = 0; c < D_COLS; c++) {
        if (c + 1 < D_COLS && tryMatch(b, r * D_COLS + c, r * D_COLS + c + 1)) return true
        if (r + 1 < D_ROWS && tryMatch(b, r * D_COLS + c, (r + 1) * D_COLS + c)) return true
      }
    }
    /* el sobre de cristal SIEMPRE es jugable: se puede intercambiar con cualquiera */
    return b.some(x => x && x.sp > 0)
  }

  const tryMatch = (b: (Tile | null)[], i: number, j: number): boolean => {
    const a = b[i]
    const d = b[j]
    if (!a || !d) return false
    b[i] = d
    b[j] = a
    const ok = (a.sp>0 && d.sp>0) || findMatches(b).size > 0
    b[i] = a
    b[j] = d
    return ok
  }

  /* Efecto de un poder: devuelve las casillas que toca */
  const poderCells = (b: (Tile | null)[], idx: number, sp: number, tipoForzada?: number): number[] => {
    const r = Math.floor(idx / D_COLS)
    const c = idx % D_COLS
    const out: number[] = []
    if (sp === 1) for (let k = 0; k < D_COLS; k++) out.push(r * D_COLS + k)
    else if (sp === 2) for (let k = 0; k < D_ROWS; k++) out.push(k * D_COLS + c)
    else if (sp === 3 || sp === 5) {
      const rad = sp === 3 ? 1 : 2
      for (let dr = -rad; dr <= rad; dr++)
        for (let dc = -rad; dc <= rad; dc++) {
          const rr = r + dr, cc = c + dc
          if (rr >= 0 && rr < D_ROWS && cc >= 0 && cc < D_COLS) out.push(rr * D_COLS + cc)
        }
    } else if (sp === 4) {
      for (let k = 0; k < D_COLS; k++) out.push(r * D_COLS + k)
      for (let k = 0; k < D_ROWS; k++) out.push(k * D_COLS + c)
    } else if(sp===7){
      const candidates=b.map((t,i)=>({i,weight:(t?.sp?3:0)+(t?.s===orderRef.current.target?2:0)+Math.random()}))
       .filter(t=>t.i!==idx&&b[t.i]).sort((a,z)=>z.weight-a.weight)
      if(candidates.length)out.push(candidates[0].i)
    } else if(sp===8){
      for(let j=0;j<b.length;j++)if(b[j]?.s===b[idx]?.s||Math.abs(j%8-c)<=1||Math.abs((j>>3)-r)<=1)out.push(j)
    } else if (sp === 6) {
      /* todas las fichas de un tipo: la de la ficha tocada o una al azar */
      let tipo = tipoForzada
      if (tipo === undefined) {
        const t0 = b[idx]
        tipo = t0 ? t0.s : Math.floor(Math.random() * D_SHAPES)
      }
      for (let k = 0; k < b.length; k++) if (b[k] && b[k]!.s === tipo) out.push(k)
    }
    return out
  }

  // Sets grow during traversal, so each secondary power fires exactly once.
  const expand=(b:(Tile|null)[],clear:Set<number>,explicit=new Map<number,number>(),skip=new Set<number>())=>{
    const events:{at:number,power:number,to:number}[]=[]
    for(const at of clear){
      const power=explicit.get(at)||b[at]?.sp
      if(!power||skip.has(at))continue
      const hit=poderCells(b,at,power)
      events.push({at,power,to:hit[0]??at})
      hit.forEach(i=>clear.add(i))
      if(power===7&&hit.length){
        poderCells(b,hit[0],3).forEach(i=>clear.add(i))
        events.push({at:hit[0],power:9,to:hit[0]})
      }
    }
    delayBlast.current=events.length>0
    showEffects(events)
    if(events.length)fx('dulces',5)
    return events
  }
  const pasoResuelve=(b:(Tile|null)[],prefIdx:number|null)=>{
    const runs=patterns(b)
    const clear=new Set(runs.flatMap(r=>r.cells))
    if(!clear.size)return clear
    const creaciones=craft(runs,prefIdx)
    const activados=expand(b,clear)
    const gain = clear.size * 4 + activados.length * 10
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    /* las fichas que se convierten en poder NO se borran */
    for (const c of creaciones) {
      clear.delete(c.idx)
      const tile = b[c.idx]
      if (tile) tile.sp = c.sp
    }
    job(clear,b)
    setPopping(clear)
    return clear
  }

  /* bono por cadena: premia las cascadas sin inflar el puntaje */
  const bonoCadena = (w: number, mult: number): number => (w > 1 ? (mult - 1) * 4 : 0)

  const barajar = () => {
    const b = boardRef.current
    fill(b)
    setVer(v => v + 1)
    setStuck(false)
  }

  /* sin jugadas posibles: aviso y, si nadie usa un potenciador, se baraja sola */
  const stuckTimer = useRef<number | null>(null)
  const revisarAtasco = useCallback(() => {
    if (anyMove(boardRef.current)) {
      setStuck(false)
      return
    }
    setStuck(true)
    if (stuckTimer.current !== null) window.clearTimeout(stuckTimer.current)
    stuckTimer.current = window.setTimeout(() => {
      stuckTimer.current = null
      if (!anyMove(boardRef.current)) barajar()
    }, 4000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resolverTodo = useCallback(async (prefIdx: number | null,chainStart=0) => {
    let w = 0
    for (;;) {
      if(!living.current)return
      const b = boardRef.current
      const borrados = pasoResuelve(b, prefIdx)
      prefIdx = null
      if (!borrados.size) break
      w++
      const mult = Math.min(w, 5)
      scoreRef.current += bonoCadena(w, mult)
      setScore(scoreRef.current)
      onScore(scoreRef.current)
      fx("dulces",mult);setWave(w+chainStart)
      await sleep(delayBlast.current?440:borrados.size>6?330:245)
      if(!living.current)return
      showEffects([])
      for (const i of borrados) b[i] = null
      setPopping(new Set())
      applyGravity(boardRef.current)
      setVer(v => v + 1)
      await sleep(220);if(!living.current)return
      if (w > 20) { barajar(); break }
    }
    setWave(0)
    revisarAtasco()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* tablero inicial sin matches y con jugadas */
  useEffect(() => {
    const b: (Tile | null)[] = new Array(D_COLS * D_ROWS).fill(null)
    fill(b)
    boardRef.current = b
    setVer(v => v + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      if (stuckTimer.current !== null) window.clearTimeout(stuckTimer.current)
    }
  }, [])

  /* activa un poder directamente sobre el tablero (potenciador bomba) */
  const explotar = async (idx: number, sp: number) => {
    const clear=new Set([idx])
    expand(boardRef.current,clear,new Map([[idx,sp]]))
    const gain = clear.size * 4
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    fx("dulces",4)
    job(clear,boardRef.current)
    setPopping(clear)
    await sleep(410)
    if(!living.current)return
    showEffects([])
    for(const i of clear) boardRef.current[i]=null
    setPopping(new Set())
    applyGravity(boardRef.current)
    setVer(v => v + 1)
    await sleep(220)
    if(living.current)await resolverTodo(null)
  }

  const cobrar = async (id: PotId): Promise<boolean> => {
    if (!onSpendCoins) return true /* sin economía conectada: potenciadores de prueba */
    const ok = await onSpendCoins(POT_COST[id])
    if (!ok) {
      setCoinsMsg(true)
      window.setTimeout(() => setCoinsMsg(false), 2200)
      return false
    }
    return true
  }

  const usarPotenciador = async (id: PotId) => {
    if (busyRef.current) return
    if (armed === id) {
      setArmed(null)
      setHint('')
      setPickA(null)
      return
    }
    setSel(null)
    if (id === 'mas5' || id === 'arcoiris') {
      busyRef.current=true
      try { if (!await cobrar(id)) return } finally { busyRef.current=false }
    }
    setArmed(id)
    setPickA(null)
    if (id === 'mas5') {
      /* lluvia de poderes: 5 fichas normales se vuelven mágicas al instante */
      busyRef.current = true
      const b = boardRef.current
      const normales = b.map((x, i) => (x && x.sp === 0 ? i : -1)).filter(i => i >= 0)
      for (let k = 0; k < 5 && normales.length; k++) {
        const j = Math.floor(Math.random() * normales.length)
        const idx = normales.splice(j, 1)[0]
        const tile = b[idx]!
        tile.sp = 1 + Math.floor(Math.random() * 4) /* rayadas, bomba o cruz */
      }
      setVer(v => v + 1)
      await resolverTodo(null)
      setArmed(null)
      setHint('')
      busyRef.current = false
      return
    }
    if (id === 'arcoiris') {
      busyRef.current = true
      barajar()
      revisarAtasco()
      setArmed(null)
      setHint('')
      busyRef.current = false
      return
    }
    setHint(
      id === 'martillo' ? t.potHammerH
        : id === 'bomba' ? t.potBombH
          : id === 'flechas' ? t.potArrowsH
            : t.potBrushH
    )
  }

  const tap = async (idx: number, from = sel) => {
    if (busyRef.current) return
    const b = boardRef.current

    /* modo potenciador armado */
    if (armed && armed !== 'mas5' && armed !== 'arcoiris') {
      if(armed==='flechas'||armed==='brocha'){
        if(pickA===null || pickA===idx){ setPickA(pickA===idx?null:idx); return }
      }
      busyRef.current = true
      try {
        if(!await cobrar(armed)) return
        if (armed === 'martillo') {
          b[idx] = null
          applyGravity(b)
          setVer(v => v + 1)
          await resolverTodo(null)
        } else if (armed === 'bomba') {
          await explotar(idx, 3)
        } else if (armed === 'flechas') {
          if (pickA === null) {
            setPickA(idx)
            busyRef.current = false
            return
          }
          if (pickA === idx) {
            setPickA(null)
            busyRef.current = false
            return
          }
          const a = b[pickA]
          const d = b[idx]
          b[pickA] = d
          b[idx] = a
          const primer = pickA
          setPickA(null)
          setVer(v => v + 1)
          await resolverTodo(primer)
        } else if (armed === 'brocha') {
          if (pickA === null) {
            setPickA(idx)
            busyRef.current = false
            return
          }
          const modelo = b[idx]
          const destino = b[pickA]
          if (modelo && destino && pickA !== idx) {
            destino.s = modelo.s
            destino.sp = 0
          }
          const primer = pickA
          setPickA(null)
          setVer(v => v + 1)
          await resolverTodo(primer)
        }
      } finally {
        setPickA(null)
        setArmed(null)
        setHint('')
        busyRef.current = false
      }
      return
    }

    const sel = from
    if (sel === null) {
      setSel(idx)
      return
    }
    if (sel === idx) {
      setSel(null)
      if(b[idx]?.sp){
        busyRef.current=true
        orderRef.current.moves--
        try{await explotar(idx,b[idx]!.sp)}finally{busyRef.current=false}
      }
      return
    }
    const r1 = Math.floor(sel / D_COLS)
    const c1 = sel % D_COLS
    const r2 = Math.floor(idx / D_COLS)
    const c2 = idx % D_COLS
    const vecinas = Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1
    const a = b[sel]
    const d = b[idx]
    if (!a || !d) return
    const cristal = a.sp === 6 || d.sp === 6
    const doble = a.sp > 0 && d.sp > 0 && !cristal

    if (!vecinas) {
      setSel(idx)
      return
    }

    /* intercambio */
    b[sel] = d
    b[idx] = a
    if(cristal||doble||findMatches(b).size)orderRef.current.moves--
    setSel(null)
    busyRef.current = true
    setVer(v => v + 1)
    try {
      await sleep(155)
      if(!living.current)return
      if (cristal || doble) {
        const clear=new Set([idx,sel])
        if(cristal){
          const other=a.sp===6?d:a
          for(let j=0;j<64;j++)if(other.sp===6||b[j]?.s===other.s){
            clear.add(j)
            if(other.sp&&other.sp!==6&&b[j]&&!b[j]!.sp)b[j]!.sp=other.sp
          }
        }else{
          const power=[a.sp,d.sp].some(x=>[3,5,8].includes(x))?5:4
          poderCells(b,idx,power).forEach(j=>clear.add(j))
        }
        const chain=expand(b,clear)
        if(!cristal){
          const wide=[a.sp,d.sp].some(x=>[3,5,8].includes(x))
          showEffects([...chain,{at:idx,power:wide?5:4,to:idx}])
        }
        setWave(2)
        const gain=clear.size*4
        scoreRef.current+=gain;setScore(scoreRef.current);onScore(scoreRef.current)
        job(clear,b);setPopping(clear)
        await sleep(445)
        if(!living.current)return
        showEffects([])
        for(const i of clear)b[i]=null
        setPopping(new Set());applyGravity(b);setVer(v=>v+1)
        await sleep(240)
        if(living.current)await resolverTodo(null,2)
      } else if (findMatches(b).size === 0) {
        /* no alineó: vuelve (animado por la transición CSS) */
        await sleep(220);if(!living.current)return
        b[sel] = a
        b[idx] = d
        setVer(v => v + 1)
      } else {
        await resolverTodo(idx)
      }
    } finally {
      busyRef.current = false
    }
  }

  const nombresPoder: Record<number, string> = {
    1: 'fila', 2: 'columna', 3: 'bomba', 4: 'cruz', 5: 'súper', 6: 'color',7:'avión',8:'supernova',
  }

  return (
    <div className="gm-game">
      <style>{DULCES_CSS}</style>
      <div className="gm-hud">
        <span className="gm-chip" key={score}>✦ <b>{score}</b></span>
        {wave > 1 && <span className="gm-chip">{t.wave} ×{wave}</span>}
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
      </div>

      <div className="job" aria-live="polite"><Token kind={orderRef.current.target}/><b>× {needed}</b>
        {seal?<strong>✓ {seal>1?'+24':''}</strong>:<span>✦ +24 · ⇄ {Math.max(0,moves)}</span>}
      </div>
      {stuck && (
        <div className="gm-stuck">
          <b>{t.stuckTitle}</b>
          <span>{t.stuckMsg}</span>
        </div>
      )}

      <div className="gm-board">
        <div
          style={{ position: 'relative', paddingBottom: '100%' }}
          role="grid" data-chain={wave||1}
        >
          {boardRef.current.map((tile, i) => {
            if (!tile) return null
            const r = Math.floor(i / D_COLS)
            const c = i % D_COLS
            const size = 12.5
            return (
              <button
                key={tile.id}
                type="button"
                className={`gm-tile ${sel === i ? 'gm-tile-sel' : ''} ${pickA === i ? 'gm-tile-sel' : ''} ${popping.has(i) ? 'gm-tile-pop' : ''}`}
                style={{
                  ...({"--fall":-(tile.entry||1)*100+"%"} as React.CSSProperties),
                  width: `${size}%`,
                  height: `${size}%`,
                  transform: `translate(${c * 100}%, ${r * 100}%)`,
                }}
                onPointerDown={e=>{
                  if (!e.isPrimary || e.button!==0) return
                  skipClick.current=false
                  if (busyRef.current || armed) return
                  swipe.current={x:e.clientX,y:e.clientY,pointer:e.pointerId}
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerCancel={()=>{swipe.current=null}}
                onPointerUp={e=>{
                  const start=swipe.current
                  if (!start || start.pointer!==e.pointerId) return
                  swipe.current=null
                  const dx=e.clientX-start.x, dy=e.clientY-start.y
                  if (Math.max(Math.abs(dx),Math.abs(dy))<Math.max(12,e.currentTarget.clientWidth*.32)) return
                  skipClick.current=true
                  const dest=Math.abs(dx)>Math.abs(dy)?i+Math.sign(dx):i+Math.sign(dy)*D_COLS
                  if (dest>=0 && dest<D_ROWS*D_COLS && Math.abs(dest%D_COLS-c)<=1) void tap(dest,i)
                }}
                onClick={e=>{if(!skipClick.current || e.detail===0) void tap(i)}}
                data-origin={popping.values().next().value===i?'yes':undefined}
                data-power={tile.sp} data-gem={tile.s} data-cell={i}
                aria-label={tile.sp ? `poder ${nombresPoder[tile.sp] ?? ''}` : `${tile.s + 1}`}
              >
                <Token kind={tile.sp===6?6:tile.s}/>
                {tile.sp>0&&<Power sp={tile.sp}/>}
              </button>
            )
          })}
          {effects.some(e=>e.power===6||e.power===8)&&<svg className="prism54" viewBox="0 0 8 8" aria-hidden>
            {effects.filter(e=>e.power===6||e.power===8).slice(0,2).map(e=><g key={e.at}>
             {[...popping].slice(0,32).map((n,i)=><line key={n} x1={e.at%8+.5} y1={(e.at>>3)+.5} x2={n%8+.5} y2={(n>>3)+.5} stroke={'hsl('+i*49+' 100% 77%)'} strokeWidth=".065" pathLength="1"/>)}
            </g>)}
          </svg>}
          {[...popping].slice(0,24).map(i=><span key={'dust'+i} className="gemDust" style={{left:(i%8+.5)*12.5+'%',top:((i>>3)+.5)*12.5+'%',color:['#ff7c94','#53eaff','#69ff98','#ffdc69','#de9aff','#ff9464'][boardRef.current[i]?.s||0]}}>
            {[0,1,2,3].map(n=><i key={n} style={{rotate:(n*90+i*17)+'deg'}}/>)}</span>)}
          {effects.slice(0,16).map(({at,to,power},i)=><span key={i} className={'blast fx'+power}
            style={{left:(at%8+.5)*12.5+'%',top:((at>>3)+.5)*12.5+'%', '--dx':(to%8-at%8)*100+'%', '--dy':((to>>3)-(at>>3))*100+'%'} as React.CSSProperties}>
            {power===7?<Power sp={7}/>:power<=2?<><i/><b><Power sp={1}/></b><b><Power sp={1}/></b></>:<><i/><i/></>}</span>)}

        </div>
      </div>

      {/* barra de potenciadores (se compran con monedas) */}
      <div className="gm-pots">
        {(Object.keys(POT_IMG) as PotId[]).map(id => (
          <button
            key={id}
            type="button"
            className={`gm-pot ${armed === id ? 'gm-pot-armed' : ''}`}
            title={`${({martillo:t.potHammer,flechas:t.potArrows,brocha:t.potBrush,mas5:t.potPlus5,arcoiris:t.potShuffle,bomba:t.potBomb})[id]} · ${POT_COST[id]}`}
            onClick={() => usarPotenciador(id)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={POT_IMG[id]} alt="" draggable={false} />
            <span className="gm-pot-cost">
              <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="var(--gold, #ffd166)" />
              </svg>
              {POT_COST[id]}
            </span>
          </button>
        ))}
      </div>
      <div className="gm-hint">{coinsMsg ? t.noCoins : hint}</div>

      {/* ver: fuerza re-render al cambiar el tablero */}
      <span hidden>{ver}</span>

    </div>
  )
}
/* ═══════════════════════════════════════════════════════════════════════════
   7. PIEZAS — unir piezas: parejas y mosaico
   ═══════════════════════════════════════════════════════════════════════════ */

interface Piece {
  id: number
  s: number
  st: 'down' | 'up' | 'done'
}

function PiezasGame({ t, onFinish, onScore }: { t: Dict; onFinish: () => void; onScore: (s: number) => void }) {
  const [turn, setTurn] = useState(1)
  const [cards, setCards] = useState<Piece[]>([])
  const [score, setScore] = useState(0)
  const scoreRef = useRef(0)
  const lockRef = useRef(false)
  const openRef = useRef<number[]>([])
  const startRef = useRef(Date.now())
  const cols = cards.length<=12?4:cards.length<=20?5:6
  const pairs = cards.length/2

  const deal = useCallback(() => {
    const n = Math.min(5+Math.min(1,Math.floor(scoreRef.current/2300))+heat(scoreRef.current),12)
    const shapes: number[] = []
    const pool = [...Array(12).keys()]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    for (let i = 0; i < n; i++) shapes.push(pool[i])
    const deck: Piece[] = []
    let id = 1
    for (const s of [...shapes, ...shapes]) deck.push({ id: id++, s, st: 'down' })
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    openRef.current = []
    lockRef.current = false
    startRef.current = Date.now()
    setCards(deck)
  }, [])

  useEffect(() => {
    deal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const flip = (idx: number) => {
    if (lockRef.current) return
    const card = cards[idx]
    if (!card || card.st !== 'down') return
    fx("piezas",idx%3)
    const next = cards.map((c, i) => (i === idx ? { ...c, st: 'up' as const } : c))
    setCards(next)
    openRef.current.push(idx)
    if (openRef.current.length < 2) return
    /* hay dos abiertas */
    const [a, b] = openRef.current
    openRef.current = []
    lockRef.current = true
    if (next[a].s === next[b].s) {
      setTimeout(() => {
        const done = next.map((c, i) => (i === a || i === b ? { ...c, st: 'done' as const } : c))
        fx("piezas",5)
        const gain = 18
        scoreRef.current += gain
        setScore(scoreRef.current)
        onScore(scoreRef.current)
        setCards(done)
        lockRef.current = false
        if (done.every(c => c.st === 'done')) {
          /* bono de velocidad y cambio de mecánica */
          const secs = (Date.now() - startRef.current) / 1000
          const bonus = Math.max(10, Math.round(48 - secs))
          scoreRef.current += bonus
          setScore(scoreRef.current)
          onScore(scoreRef.current)
          setTimeout(() => {
            const nxt = turn + 1
            setTurn(nxt)
          }, 650)
        }
      }, 420)
    } else {
      setTimeout(() => {
        setCards(cur => cur.map((c, i) => (i === a || i === b ? { ...c, st: 'down' as const } : c)))
        lockRef.current = false
      }, 750)
    }
  }

  const rows = Math.ceil((pairs * 2) / cols)
  void rows

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip" key={score}>✦ <b>{score}</b></span>
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
      </div>
      {turn%2===0?<Mosaic key={turn} lv={turn} stage={heat(score)} done={gain=>{
        scoreRef.current+=gain;setScore(scoreRef.current);onScore(scoreRef.current)
        setTimeout(()=>{setTurn(turn+1);deal()},1250)
      }}/>:<>
      <div className="gm-board" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols*2}, minmax(0,1fr))`, gap: 10, padding: 14, maxWidth: 460, margin: '0 auto' }}>
        {cards.map((c, i) => (
          <button
            key={`${turn}-${c.id}`} data-face={c.st}
            type="button"
            onClick={() => flip(i)}
            style={{
              gridColumn: i===cards.length-cards.length%cols ? `${1+cols-cards.length%cols} / span 2` : 'span 2',
              aspectRatio: '1',
              borderRadius: 16,
              border: c.st === 'done' ? '2px solid var(--gold,#ffd166)' : '1px solid rgba(255,135,176,0.4)',
              background: c.st === 'down' ? 'linear-gradient(180deg,#ff5f97,#e13a78)' : 'rgba(255,255,255,0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              opacity: c.st === 'done' ? 0.55 : 1,
              transition: 'background .2s ease, opacity .2s ease',
              padding: 0,
            }}
            aria-label={c.st === 'down' ? 'pieza' : 'pieza abierta'}
          >
            {c.st === 'down' ? <Mark id="piezas"/> : <Charm kind={c.s}/>}
          </button>
        ))}
      </div>
      <p className="gm-instr" style={{ opacity: 0.6, textAlign: 'center' }}>
        {cards.filter(c=>c.st==='done').length} / {pairs * 2} {t.pieces}
      </p></>}

    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. CRUZADA — tocar y cruzar: se van todas las IGUALES de la fila y la
   columna de la bolita tocada. Cruces seguidos multiplican (×2…×5).
   Nunca se pierde: infinito, con gravedad y relleno tras cada cruz.
   ═══════════════════════════════════════════════════════════════════════════ */

const X_COLS = 7
const X_ROWS = 7
const X_SHAPES = 5 // corazón, estrella, nube, flor, caramelo (los 5 primeros)

function CruzadaGame({ t, onFinish, onScore }: { t: Dict; onFinish: () => void; onScore: (s: number) => void }) {
  const nextId = useRef(1)
  const boardRef = useRef<(Tile | null)[]>([])
  const scoreRef = useRef(0)
  const busyRef = useRef(false)
  const comboRef = useRef(1)
  const lastCross=useRef(0)
  const [beam,fire]=useState(-1)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [popping, setPopping] = useState<Set<number>>(new Set())
  const [shake, setShake] = useState(0) /* n.º de «taps sin cruz» (reinicia la animación) */
  const [ver, setVer] = useState(0)

  const sleep = (ms: number) => new Promise(res => setTimeout(res, ms))

  /* La cruz de una bolita: todas las IGUALES de su fila y su columna */
  const crossFor = (b: (Tile | null)[], idx: number): Set<number> => {
    const tile = b[idx]
    const out = new Set<number>()
    if (!tile) return out
    const r = Math.floor(idx / X_COLS)
    const c = idx % X_COLS
    out.add(idx)
    for (let k = 0; k < X_COLS; k++) {
      const i = r * X_COLS + k
      const other = b[i]
      if (i !== idx && other && other.s === tile.s) out.add(i)
    }
    for (let k = 0; k < X_ROWS; k++) {
      const i = k * X_COLS + c
      const other = b[i]
      if (i !== idx && other && other.s === tile.s) out.add(i)
    }
    return out
  }

  /* ¿Queda alguna jugada? (una bolita con otra igual en su fila o columna) */
  const anyCross = (b: (Tile | null)[]): boolean => {
    for (let i = 0; i < b.length; i++) {
      if (b[i] && crossFor(b, i).size >= 2) return true
    }
    return false
  }

  const applyGravity = (b: (Tile | null)[]) => {
    for (let c = 0; c < X_COLS; c++) {
      let write = X_ROWS - 1
      for (let r = X_ROWS - 1; r >= 0; r--) {
        const tile = b[r * X_COLS + c]
        if (tile) {
          b[r * X_COLS + c] = null
          b[write * X_COLS + c] = tile
          write--
        }
      }
      for (let r = write; r >= 0; r--) {
        b[r * X_COLS + c] = { id: nextId.current++, s: Math.floor(Math.random() * (X_SHAPES+heat(scoreRef.current))), sp: 0 }
      }
    }
  }

  const tap = async (idx: number) => {
    if (busyRef.current) return
    const b = boardRef.current
    if (!b[idx]) return
    const cross = crossFor(b, idx)
    if (cross.size < 2) {
      /* sin cruz: la bolita tiembla y el combo se reinicia */
      lastCross.current=0;comboRef.current = 1
      setCombo(1)
      setShake(s => s + 1)
      return
    }
    busyRef.current = true
    const mult = Math.min(comboRef.current, 5)
    comboRef.current++
    const rapid=performance.now()-lastCross.current<2400-heat(scoreRef.current)*180 && lastCross.current>0
    lastCross.current=performance.now()
    fx("cruzada",mult)
    const gain = cross.size * mult+(rapid?3:0)
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    setCombo(comboRef.current-1)
    fire(idx);setPopping(cross)
    await sleep(235);fire(-1)
    setPopping(new Set())
    for (const i of cross) b[i] = null
    applyGravity(b)
    setVer(v => v + 1)
    await sleep(200)
    /* sin cruces posibles: se baraja (nunca se atora, nunca se pierde) */
    if (!anyCross(b)) {
      do {
        for (let i = 0; i < b.length; i++) {
          b[i] = { id: nextId.current++, s: Math.floor(Math.random() * (X_SHAPES+heat(scoreRef.current))), sp: 0 }
        }
      } while (!anyCross(b))
      setVer(v => v + 1)
    }
    busyRef.current = false
  }

  /* tablero inicial: siempre con al menos una cruz */
  useEffect(() => {
    const b: (Tile | null)[] = new Array(X_COLS * X_ROWS).fill(null)
    do {
      nextId.current = 1
      for (let i = 0; i < b.length; i++) {
        b[i] = { id: nextId.current++, s: Math.floor(Math.random() * (X_SHAPES+heat(scoreRef.current))), sp: 0 }
      }
    } while (!anyCross(b))
    boardRef.current = b
    setVer(v => v + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const size = 100 / X_COLS
  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip" key={score}>✦ <b>{score}</b></span>
        {combo > 1 && <span className="gm-chip">{t.combo} ×{combo}</span>}
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
      </div>
      <div className="gm-board" style={{ maxWidth: 460 }}>
        <div
          key={shake}
          className={shake > 0 ? 'gm-shake-once' : ''}
          style={{ position: 'relative', paddingBottom: '100%' }}
          role="grid" data-chain={combo}
        >
          {boardRef.current.map((tile, i) => {
            if (!tile) return null
            const r = Math.floor(i / X_COLS)
            const c = i % X_COLS
            return (
              <button
                key={tile.id}
                type="button"
                className={`gm-tile ${popping.has(i) ? 'gm-tile-pop' : ''}`}
                style={{
                  width: `${size}%`,
                  height: `${size}%`,
                  transform: `translate(${c * 100}%, ${r * 100}%)`,
                }}
                onClick={() => { void tap(i) }}
                aria-label={`cruzada ${tile.s + 1}`}
              >
                <Charm kind={tile.s}/>
              </button>
            )
          })}
          {beam>=0&&<><div className="laser" style={{top:(Math.floor(beam/7)+.5)*size+'%'}}/><div className="laser vertical" style={{left:(beam%7+.5)*size+'%'}}/></>}

        </div>
      </div>
      {/* ver: fuerza re-render al cambiar el tablero */}
      <span hidden>{ver}</span>

    </div>
  )
}

/* ═══════════════ 8. EL HUB ═══════════════ */

export default function GamesHub(props: GamesHubProps) {
  const t = DICTS[props.lang]
  const [muted,mute]=useState(false)
  const [mix,adjust]=useState(defaults)
  const [mixer,showMixer]=useState(false)
  const panel=useRef<HTMLDialogElement>(null)
  const labels={
    es:['Audio','Música','Efectos','Vibración','Silenciar'],en:['Audio','Music','Effects','Vibration','Mute'],
    fr:['Audio','Musique','Effets','Vibration','Muet'],it:['Audio','Musica','Effetti','Vibrazione','Silenzia'],
    pt:['Áudio','Música','Efeitos','Vibração','Silenciar'],de:['Audio','Musik','Effekte','Vibration','Stumm']
  }[props.lang]
  useEffect(()=>{
   try{
    const m=JSON.parse(localStorage.getItem('nh-mix')||'{}')
    if([m.music,m.effects].every(v=>Number.isFinite(v)&&v>=0&&v<=100)){setMix(m);adjust(m)}
   }catch{}
   return ()=>{track();holdAudio(false)}
  },[])
  const updateMix=(val:Partial<typeof defaults>)=>{const m={...mix,...val};setMix(m);adjust(m)}
  const toggleMute=()=>{
   switchAudio(!muted);mute(!muted)
   try{localStorage.setItem('nh-muted',muted?'0':'1')}catch{}
  }

  useEffect(()=>{try{mute(localStorage.getItem('nh-muted')==='1')}catch{}},[])
  const sound=<button type="button" className="gm-ask sound" aria-label={{es:'Sonido',en:'Sound',pt:'Som',it:'Suono',fr:'Son',de:'Ton'}[props.lang]} aria-pressed={!muted}
    onClick={()=>{showMixer(true);panel.current?.showModal()}}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9H7L12 5V19L7 15H3Z"/><path d={muted?'M16 9L22 15M22 9L16 15':'M16 9Q19 12 16 15M19 6Q25 12 19 18'}/>
    </svg></button>
  const [current,choose]=useState(0)
  const focused=order[current]
  const origin=useRef<number|null>(null)
  const [offset,slide]=useState(0)
  const change=(delta:number)=>choose(v=>(v+delta+order.length)%order.length)
  const [help,setHelp]=useState<GameId|'coins'|null>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const [paid,setPaid]=useState<number|null|undefined>()
  const [live,setLive]=useState(0)
  const ticket=useRef('')
  const finished=useRef(false)
  const explain=(topic:GameId|'coins')=>{setHelp(topic);dialog.current?.showModal()}
  const ask=(topic:GameId|'coins')=><button type="button" className="gm-ask" aria-label={(topic==='coins'?t.coins:t.games[topic])+' ?'} onClick={()=>explain(topic)}>?</button>

  const [tab, setTab] = useState<'games' | 'shop'>('games')
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  const [result, setResult] = useState<{ game: GameId; score: number } | null>(null)
  useEffect(()=>{
    const sync=()=>holdAudio(!!help||mixer||document.hidden)
    sync()
    document.addEventListener('visibilitychange',sync)
    return ()=>document.removeEventListener('visibilitychange',sync)
  },[help,mixer])
  const [bests, setBests] = useState<Partial<Record<GameId, number>>>({})
  const [buyErrorItem, setBuyErrorItem] = useState<string | null>(null)
  const [buyingItem, setBuyingItem] = useState<string | null>(null)
  /* puntaje en vivo (solo se cobra al terminar la sesión) */
  const liveRef = useRef(0)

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
    setBests(loadBests())
  }, [])

  useEffect(() => {
    return () => {
      if (buyTimerRef.current !== null) window.clearTimeout(buyTimerRef.current)
    }
  }, [])

  const openGame = useCallback((id: GameId) => {
    switchAudio(muted);track(id)
    liveRef.current = 0
    setLive(0)
    setPaid(undefined)
    finished.current=false
    ticket.current=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
    setBuyErrorItem(null)
    setResult(null)
    setActiveGame(id)
    setRoundKey(k => k + 1)
  }, [muted])

  const backToHub = useCallback(() => {
    setBuyErrorItem(null)
    setResult(null)
    setActiveGame(null)
  }, [])

  const handleScore = useCallback((s: number) => {

    liveRef.current = s
    setLive(s)
  }, [])

  const collect = useCallback(async(game:GameId,score:number)=>{
    const id=ticket.current
    setPaid(undefined)
    const n=await onEarnRef.current(game,score,id).catch(()=>null)
    if(ticket.current===id) setPaid(n)
  },[])
  const handleFinish=useCallback((game:GameId)=>{
    if(finished.current) return
    finished.current=true
    const score=Math.max(0,Math.round(liveRef.current))
    setBests(saveBest(game,score))
    track();setResult({game,score})
    void collect(game,score)
  },[collect])
  useEffect(()=>{
    if(!activeGame || result) return
    const onKey=(ev:KeyboardEvent)=>{
      if(ev.key==='Escape' && !dialog.current?.open && !panel.current?.open) handleFinish(activeGame)
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[activeGame,result,handleFinish])
  const report=useCallback((s:number)=>{if(roundKey===roundRef.current && !finished.current) handleScore(s)},[roundKey,handleScore])
  const roundRef=useRef(roundKey)
  roundRef.current=roundKey
  const clearBuyError = useCallback(() => {
    if (buyTimerRef.current !== null) {
      window.clearTimeout(buyTimerRef.current)
      buyTimerRef.current = null
    }
    setBuyErrorItem(null)
  }, [])

  const changeTab = useCallback(
    (next: 'games' | 'shop') => {
      clearBuyError()
      setTab(next)
    },
    [clearBuyError],
  )

  const handleBuy = async (itemId: string): Promise<void> => {
    if(buyingItem) return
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
    <div className="gm-root" data-world={activeGame || undefined}>
      <style>{GM_CSS}</style>
      {activeGame&&!result&&<Feedback key={roundKey} score={live} id={activeGame} lang={props.lang}/>}
      {activeGame&&<Scenery key={activeGame} id={activeGame} scene={sceneFor(live)}/>}
      <dialog className="gm-help mix-panel" ref={panel} aria-label={labels[0]} onClose={()=>showMixer(false)} onClick={e=>{if(e.target===panel.current)panel.current.close()}}>
        <article>
          <button className="gm-ask" aria-label={t.back} onClick={()=>panel.current?.close()}>×</button>
          <h2>{labels[0]}</h2>
          {(['music','effects'] as const).map((k,i)=><label key={k}>{labels[i+1]} · {mix[k]}%
           <input type="range" value={mix[k]} disabled={muted} onChange={e=>updateMix({[k]:Number(e.currentTarget.value)})}/></label>)}
          {mixer&&typeof navigator.vibrate==='function'&&<label>{labels[3]}<input type="checkbox" checked={mix.haptic} onChange={()=>updateMix({haptic:!mix.haptic})}/></label>}
          <label>{labels[4]}<input type="checkbox" checked={muted} onChange={toggleMute}/></label>
        </article>
      </dialog>
      <dialog className="gm-help" ref={dialog} aria-labelledby="help-title" onClose={()=>setHelp(null)} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
        <article data-world={help}>
          <button className="gm-ask" aria-label={t.back} onClick={()=>dialog.current?.close()}>×</button>
          {help==='coins'?<CoinIcon size={52}/>:help && <Mark id={help}/>}
          <h2 id="help-title">{help==='coins'?t.coins:help && t.games[help]}</h2>
          <p>{help==='coins'?t.coinRate:help && t.instructions[help]}</p>
          {help&&help!=='coins'&&<p className="land-tip">{{es:'El paisaje cambia cada 100 puntos. Tu puntaje sigue sumando.',en:'The scenery changes every 100 points. Your score keeps growing.',pt:'A paisagem muda a cada 100 pontos. A pontuação continua.',fr:'Le décor change tous les 100 points. Le score continue.',it:'Lo sfondo cambia ogni 100 punti. Il punteggio continua.',de:'Die Kulisse wechselt alle 100 Punkte. Deine Punkte bleiben erhalten.'}[props.lang]}</p>}
          {help==='dulces' && <ul>{[t.potHammerH,t.potArrowsH,t.potBrushH,t.potPlus5H,t.potShuffleH,t.potBombH].map((h,i)=><li key={i}><img alt="" width="28" src={Object.values(POT_IMG)[i]}/>{h}</li>)}</ul>}
        </article>
      </dialog>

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
            <div className="gm-coin-pill">
              <CoinIcon size={14} />
              <span>{props.coinsToday}</span>
              <span className="gm-coin-label">{t.today}</span>
            </div>
            {sound}{ask('coins')}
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
            <section className="ribbon" aria-label={t.tabGames} tabIndex={0}
              onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}}}>
              <div className="slides"
                onPointerDown={e=>{if(e.button===0&&e.isPrimary){origin.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}}
                onPointerMove={e=>{if(origin.current!==null&&e.isPrimary)slide(Math.max(-110,Math.min(110,e.clientX-origin.current)))}}
                onPointerCancel={()=>{origin.current=null;slide(0)}}
                onPointerUp={e=>{
                  if(origin.current===null||!e.isPrimary)return
                  const dx=e.clientX-origin.current
                  origin.current=null;slide(0)
                  if(Math.abs(dx)>32) change(dx<0?1:-1)
                  else {
                    const box=e.currentTarget.getBoundingClientRect()
                    const delta=e.clientX-box.left-box.width/2
                    if(Math.abs(delta)>e.currentTarget.clientHeight/2)change(Math.sign(delta))
                    else openGame(focused)
                  }
                }}>
                {order.map((id,i)=>{
                  const pos=(i-current+10)%7-3
                  return <div className="slide" data-world={id} key={id} aria-hidden="true"
                    style={{transform:'translateX(calc('+pos*108+'% + '+offset+'px)) scale('+(pos===0?1:.86)+')',opacity:pos===0?1:Math.abs(pos)===1?.38:0,transition:offset?'none':undefined}}>
                    <Mark id={id}/>
                  </div>
                })}
              </div>
              <button className="arc-prev" aria-label={t.games[order[(current+6)%7]]} onClick={()=>change(-1)}>‹</button>
              <button className="arc-next" aria-label={t.games[order[(current+1)%7]]} onClick={()=>change(1)}>›</button>
              <div className="arc-dots">{order.map((id,i)=><button key={id} aria-label={t.games[id]} aria-current={i===current} onClick={()=>choose(i)}/>)}</div>
              <div className="arc-name" aria-live="polite">{t.games[focused]} {ask(focused)}</div>
              <div className="arc-best"><CrownIcon size={14}/> {t.record} · {bests[focused]??0}</div>
              <button type="button" className="gm-btn launch" onClick={()=>openGame(focused)}>{t.play} ▸</button>
            </section>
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
                        <span className="gm-sticker">{props.renderItem(item.stickerId)}</span>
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
          <div className="gm-final"><Mark id={result.game}/>
            <div className="gm-final-msg">
              <CrownIcon size={26} /> {t.veryGood}
            </div>
            <div className="gm-final-label">
              {t.games[result.game]} · {t.points}
            </div>
            <div className="gm-final-score">{result.score}</div>
            <div className="gm-final-label">
              <CoinIcon size={18} /> {paid===undefined?'…':paid===null?<button className="gm-btn" onClick={()=>collect(result.game,result.score)}>{props.retry}</button>:`+${paid} ${t.coins}`} {ask('coins')}
            </div>
            <div className="gm-final-btns">
              <button type="button" className="gm-btn" disabled={paid==null} onClick={() => openGame(result.game)}>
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
            <button type="button" className="gm-ghost" onClick={() => handleFinish(activeGame)}>
              ← {t.back}
            </button>
            <span className="gm-panel-name">{t.games[activeGame]}</span>
            {sound}{ask(activeGame)}
          </div>
          <div className="gm-quest">
            <Mark id={activeGame}/>
            <div className="gm-meter" style={{"--glow":glow[heat(live)]} as React.CSSProperties} data-points={live}><i className="pressure-dot"/>
              <div className="land-score"><b>{t.points} · {live}</b>
              <span><svg aria-hidden width="16" height="15" viewBox="0 0 20 18" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="1" y="1" width="18" height="16" rx="4"/><circle cx="6" cy="6" r="1.4"/><path d="m2 14 5-5 3 3 4-6 5 7"/></svg>
              {(Math.floor(live/SCENE_STEP)+1)*SCENE_STEP}</span></div>
              <progress aria-label={t.points} value={live%SCENE_STEP} max={SCENE_STEP}/></div>
            <CoinIcon size={19}/><b>{props.coins}</b>{ask('coins')}
          </div>
          {(activeGame==='luces'||activeGame==='eco'||activeGame==='miel') && (()=>{
            const Game={luces:Lights,eco:Echo,miel:Studio}[activeGame]
            return <Game key={roundKey} paused={!!help||mixer} finish={t.finish} onScore={report} onFinish={()=>handleFinish(activeGame)}/>
          })()}
          {activeGame === 'bolitas' && (
            <Tide paused={!!help||mixer} finish={t.finish} key={`bolitas-${roundKey}`} onFinish={() => handleFinish('bolitas')} onScore={report} />
          )}
          {activeGame === 'dulces' && (
            <Workshop key={`dulces-${roundKey}`} t={t} onFinish={() => handleFinish('dulces')} onScore={report} coins={props.coins} onSpendCoins={props.onSpendCoins} />
          )}
          {activeGame === 'piezas' && (
            <PiezasGame key={`piezas-${roundKey}`} t={t} onFinish={() => handleFinish('piezas')} onScore={report} />
          )}
          {activeGame === 'cruzada' && (
            <CruzadaGame key={`cruzada-${roundKey}`} t={t} onFinish={() => handleFinish('cruzada')} onScore={report} />
          )}
        </div>
      )}
    </div>
  )
}
