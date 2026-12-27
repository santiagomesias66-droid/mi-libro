'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   ZONA DE JUEGOS — 4 juegos INFINITOS (app/games.tsx)

   bolitas : se caen bolitas tiernas; dos iguales se unen y «se hacen» una
             más grande (física propia en <canvas>). Se acaba solo si se
             llenan.
   dulces  : estilo candy — intercambia dulces vecinos, alinea 3+ y dispara
             combos en cadena. No se pierde nunca: infinito.
   cruzada : toca una bolita y se cruza su fila y su columna; todas las
             iguales dentro de la cruz se van. Infinito.
   piezas  : unir piezas — voltea las parejas iguales; cada nivel es más
             grande. Niveles infinitos.

   Todos acumulan PUNTOS y cada 10 puntos el servidor da 1 moneda al salir
   («Cobrar y salir»). El hub muestra las monedas juntadas HOY. El arte es
   SVG/canvas dibujado a mano (caritas y formas pastel): SIN emojis.
   ═══════════════════════════════════════════════════════════════════════════ */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

export type GameId = 'bolitas' | 'dulces' | 'piezas' | 'cruzada'

export interface ShopItem {
  id: string
  cost: number
  stickerId: string
}

type Lang = 'es' | 'en' | 'pt' | 'fr' | 'it' | 'de'

export interface GamesHubProps {
  lang: Lang
  coins: number
  coinsToday: number
  owned: string[]
  shopItems: ShopItem[]
  onEarn: (game: GameId, score: number) => void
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
  level: string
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
    coinRate: 'Cada 10 puntos = 1 moneda',
    tabGames: 'Juegos',
    tabShop: 'Tienda',
    play: 'Jugar',
    back: 'Volver',
    exit: 'Salir',
    record: 'Récord',
    points: 'Puntos',
    level: 'Nivel',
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
    games: { bolitas: 'Bolitas', dulces: 'Dulces', piezas: 'Unir piezas', cruzada: 'Cruzada' },
    instructions: {
      bolitas: 'Suelta bolitas tiernas: dos iguales se unen y se hacen una más grande. Si se pasan de la línea punteada, se acabó. Puntos infinitos.',
      dulces: 'Intercambia dos dulces vecinos para alinear 3 o más iguales. Con 4 crean fichas mágicas: rayos que borran filas y columnas, bombas y sorpresas. Las cadenas multiplican los puntos. Nunca se pierde.',
      cruzada: 'Toca una bolita y se cruza su fila y su columna: todas las iguales que estén en la cruz se van. Cruces seguidos multiplican los puntos. Infinito.',
      piezas: 'Voltea las piezas y une las parejas iguales. Cada nivel tiene más piezas y da más puntos. Niveles infinitos.',
    },
  },
  en: {
    hubTitle: 'Games zone',
    coins: 'coins',
    coinRate: 'Every 10 points = 1 coin',
    tabGames: 'Games',
    tabShop: 'Shop',
    play: 'Play',
    back: 'Back',
    exit: 'Exit',
    record: 'Best',
    points: 'Points',
    level: 'Level',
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
    games: { bolitas: 'Bubbles', dulces: 'Sweets', piezas: 'Match pieces', cruzada: 'Criss-cross' },
    instructions: {
      bolitas: 'Drop cute bubbles: two alike merge into a bigger one. If they cross the dashed line, it is over. Endless points.',
      dulces: 'Swap two neighboring sweets to line up 3 or more alike. Matches of 4 create magic tiles: stripes that clear rows and columns, bombs and surprises. Chains multiply your points. It never ends.',
      cruzada: 'Tap a piece and its row and column get crossed: every alike piece inside the cross goes away. Consecutive crosses multiply the points. Endless.',
      piezas: 'Flip the pieces and match the equal pairs. Each level is bigger and scores more. Endless levels.',
    },
  },
  pt: {
    hubTitle: 'Zona de jogos',
    coins: 'moedas',
    coinRate: 'Cada 10 pontos = 1 moeda',
    tabGames: 'Jogos',
    tabShop: 'Loja',
    play: 'Jogar',
    back: 'Voltar',
    exit: 'Sair',
    record: 'Recorde',
    points: 'Pontos',
    level: 'Nível',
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
    games: { bolitas: 'Bolinhas', dulces: 'Doces', piezas: 'Unir peças', cruzada: 'Cruzada' },
    instructions: {
      bolitas: 'Solte bolinhas fofas: duas iguais se juntam e viram uma maior. Se passarem da linha pontilhada, acabou. Pontos infinitos.',
      dulces: 'Troque dois doces vizinhos para alinhar 3 ou mais iguais. Uniões de 4 criam peças mágicas: listras que apagam filas e colunas, bombas e surpresas. As cadeias multiplicam os pontos. Nunca acaba.',
      cruzada: 'Toque uma bolinha e a fileira e a coluna dela se cruzam: todas as iguais dentro da cruz vão embora. Cruzas seguidos multiplicam os pontos. Infinito.',
      piezas: 'Vire as peças e una os pares iguais. Cada nível é maior e dá mais pontos. Níveis infinitos.',
    },
  },
  fr: {
    hubTitle: 'Zone de jeux',
    coins: 'pièces',
    coinRate: '10 points = 1 pièce',
    tabGames: 'Jeux',
    tabShop: 'Boutique',
    play: 'Jouer',
    back: 'Retour',
    exit: 'Sortir',
    record: 'Record',
    points: 'Points',
    level: 'Niveau',
    pieces: 'pièces',
    finish: 'Encaisser et sortir',
    over: 'Le pot est plein',
    combo: 'Combo',
    wave: 'Chaîne',
    potHammer: 'Maillet', potHammerH: 'Touche un bonbon pour le retirer',
    potArrows: 'Échange', potArrowsH: 'Touche deux bonbons pour les échanger',
    potBrush: 'Pinceau', potBrushH: 'Touche le bonbon à changer puis le bonbon modèle',
    potPlus5: 'Pluie +5', potPlus5H: '5 bonbons deviennent magiques',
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
    games: { bolitas: 'Bulles', dulces: 'Bonbons', piezas: 'Relier pièces', cruzada: 'Croisée' },
    instructions: {
      bolitas: 'Lâche des bulles mignonnes : deux identiques fusionnent en une plus grande. Si elles dépassent la ligne pointillée, c’est fini. Points illimités.',
      dulces: 'Échange deux bonbons voisins pour aligner 3 identiques ou plus. Les séries de 4 créent des bonbons magiques : rayés qui effacent rangées et colonnes, bombes et surprises. Les chaînes multiplient les points. Ça ne finit jamais.',
      cruzada: 'Touche une bulle : sa ligne et sa colonne se croisent et toutes les identiques de la croix disparaissent. Les croix consécutives multiplient les points. Infini.',
      piezas: 'Retourne les pièces et associe les paires identiques. Chaque niveau est plus grand et rapporte plus. Niveaux illimités.',
    },
  },
  it: {
    hubTitle: 'Zona giochi',
    coins: 'monete',
    coinRate: 'Ogni 10 punti = 1 moneta',
    tabGames: 'Giochi',
    tabShop: 'Negozio',
    play: 'Gioca',
    back: 'Indietro',
    exit: 'Esci',
    record: 'Record',
    points: 'Punti',
    level: 'Livello',
    pieces: 'pezzi',
    finish: 'Incassa ed esci',
    over: 'Il barattolo è pieno',
    combo: 'Combo',
    wave: 'Catena',
    potHammer: 'Martello', potHammerH: 'Tocca un dolcetto per toglierlo',
    potArrows: 'Scambia', potArrowsH: 'Tocca due dolcetti per scambiarli',
    potBrush: 'Pennello', potBrushH: 'Tocca il dolcetto da cambiare poi il dolcetto modello',
    potPlus5: 'Pioggia +5', potPlus5H: '5 dolcetti diventano magici',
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
    games: { bolitas: 'Biglie', dulces: 'Dolcetti', piezas: 'Unire pezzi', cruzada: 'Croce' },
    instructions: {
      bolitas: 'Lascia cadere biglie dolci: due uguali si fondono in una più grande. Se superano la linea tratteggiata è finita. Punti infiniti.',
      dulces: 'Scambia due dolcetti vicini per allinearne 3 o più uguali. Le serie da 4 creano dolcetti magici: strisce che cancellano righe e colonne, bombe e sorprese. Le catene moltiplicano i punti. Non finisce mai.',
      cruzada: 'Tocca una biglia: la sua riga e la sua colonna si incrociano e tutte le uguali della croce spariscono. Le croci di fila moltiplicano i punti. Infinito.',
      piezas: 'Gira le tessere e abbina le coppie uguali. Ogni livello è più grande e dà più punti. Livelli infiniti.',
    },
  },
  de: {
    hubTitle: 'Spielezone',
    coins: 'Münzen',
    coinRate: '10 Punkte = 1 Münze',
    tabGames: 'Spiele',
    tabShop: 'Shop',
    play: 'Spielen',
    back: 'Zurück',
    exit: 'Beenden',
    record: 'Rekord',
    points: 'Punkte',
    level: 'Level',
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
    games: { bolitas: 'Kugeln', dulces: 'Süßes', piezas: 'Teile paaren', cruzada: 'Kreuz' },
    instructions: {
      bolitas: 'Lass süße Kugeln fallen: zwei gleiche verschmelzen zu einer größeren. Über der gestrichelten Linie ist vorbei. Endlos Punkte.',
      dulces: 'Tausche zwei benachbarte Süßigkeiten, um 3 oder mehr gleiche zu reihen. Reihen aus 4 erzeugen magische Teilchen: Streifen löschen Reihen und Spalten, Bomben und Überraschungen. Ketten vervielfachen die Punkte. Es endet nie.',
      cruzada: 'Tippe auf eine Kugel: Ihre Reihe und Spalte kreuzen sich, alle gleichen innerhalb des Kreuzes fliegen weg. Folgende Kreuze vervielfachen die Punkte. Endlos.',
      piezas: 'Drehe die Karten und finde die gleichen Paare. Jedes Level ist größer und gibt mehr Punkte. Endlose Level.',
    },
  },
}

/* ═══════════════ 2. ARTE TIerno (sin emojis) ═══════════════
   Formas pastel dibujadas en SVG. Cada dulce/figura tiene SU forma, así
   también funcionan para daltónicos. */

export interface CuteDef {
  id: string
  c1: string // color principal
  c2: string // color secundario (sombra/detalle)
}

/* El surtido de figuras: mismas 12 para todos los usos */
const CUTE: CuteDef[] = [
  { id: 'heart', c1: '#ff6b9d', c2: '#e13a78' }, // 0 corazón
  { id: 'star', c1: '#ffc94d', c2: '#f0a52e' }, // 1 estrella
  { id: 'cloud', c1: '#7cc0ff', c2: '#4d95e8' }, // 2 nube
  { id: 'flower', c1: '#b98cff', c2: '#9257e8' }, // 3 flor
  { id: 'candy', c1: '#5fd9a7', c2: '#35b97f' }, // 4 caramelo
  { id: 'moon', c1: '#ffb26b', c2: '#ef8a3c' }, // 5 luna
  { id: 'bear', c1: '#d3a06c', c2: '#a97743' }, // 6 osito
  { id: 'strawberry', c1: '#ff8a8a', c2: '#e85252' }, // 7 fresa
  { id: 'rainbow', c1: '#8fd8ff', c2: '#ffb0d8' }, // 8 arcoíris
  { id: 'leaf', c1: '#8fd694', c2: '#5aad63' }, // 9 hoja
  { id: 'bubble', c1: '#a8e4ff', c2: '#6fc2f0' }, // 10 burbuja
  { id: 'sun', c1: '#ffe082', c2: '#ffc042' }, // 11 sol
]

/* Dibuja una figura tierna en SVG. Todas caben en un viewBox 0 0 40 40 */
function CuteSvg({ s, size = 30 }: { s: number; size?: number }) {
  const d = CUTE[((s % CUTE.length) + CUTE.length) % CUTE.length]
  const { id, c1, c2 } = d
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {id === 'heart' && (
        <path
          d="M20 34C10 27 4 20.5 4 13.6 4 8.6 8 5 12.6 5c3 0 5.7 1.6 7.4 4.3C21.7 6.6 24.4 5 27.4 5 32 5 36 8.6 36 13.6 36 20.5 30 27 20 34z"
          fill={c1}
        />
      )}
      {id === 'star' && (
        <path d="M20 3l4.9 10.4L36 15l-8 7.7 2 11L20 28.3 10 33.7l2-11L4 15l11.1-1.6z" fill={c1} />
      )}
      {id === 'cloud' && (
        <g fill={c1}>
          <circle cx="13" cy="22" r="8" />
          <circle cx="22" cy="17" r="9.5" />
          <circle cx="29" cy="23" r="7" />
          <rect x="10" y="21" width="21" height="9" rx="4.5" />
        </g>
      )}
      {id === 'flower' && (
        <g>
          {[0, 72, 144, 216, 288].map(a => (
            <ellipse key={a} cx="20" cy="11.5" rx="5.4" ry="7.2" fill={c1} transform={`rotate(${a} 20 20)`} />
          ))}
          <circle cx="20" cy="20" r="5.6" fill={c2} />
        </g>
      )}
      {id === 'candy' && (
        <g>
          <path d="M6 20l-4-6 7 1 1-6 4 5z" fill={c2} transform="translate(0 6)" />
          <path d="M34 20l4-6-7 1-1-6-4 5z" fill={c2} transform="translate(0 6)" />
          <circle cx="20" cy="20" r="9.5" fill={c1} />
          <path d="M14 16.5c1.8-2.6 4-3.6 6-3.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8" />
        </g>
      )}
      {id === 'moon' && (
        <path d="M27 4a16 16 0 1 0 9 26.6A18 18 0 0 1 27 4z" fill={c1} />
      )}
      {id === 'bear' && (
        <g>
          <circle cx="10" cy="10" r="5.5" fill={c2} />
          <circle cx="30" cy="10" r="5.5" fill={c2} />
          <circle cx="20" cy="21" r="13.5" fill={c1} />
          <circle cx="20" cy="25.5" r="6" fill="#f7e3cd" />
          <circle cx="15.5" cy="18" r="1.7" fill="#3c2a1e" />
          <circle cx="24.5" cy="18" r="1.7" fill="#3c2a1e" />
          <circle cx="20" cy="23.6" r="2" fill="#3c2a1e" />
          <path d="M20 25.5v2.2" stroke="#3c2a1e" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
      {id === 'strawberry' && (
        <g>
          <path d="M20 36C11 30 7 24 7 18.5 7 12 12 8.5 20 8.5S33 12 33 18.5C33 24 29 30 20 36z" fill={c1} />
          <path d="M13 8.5L20 4l7 4.5c-2 2-4.5 3-7 3s-5-1-7-3z" fill={c2} />
          <circle cx="15" cy="19" r="1.3" fill="#fff3d6" />
          <circle cx="21" cy="22" r="1.3" fill="#fff3d6" />
          <circle cx="25" cy="17" r="1.3" fill="#fff3d6" />
          <circle cx="17" cy="26" r="1.3" fill="#fff3d6" />
        </g>
      )}
      {id === 'rainbow' && (
        <g fill="none" strokeLinecap="round">
          <path d="M6 31a14 14 0 0 1 28 0" stroke={c1} strokeWidth="4.6" />
          <path d="M12 31a8 8 0 0 1 16 0" stroke={c2} strokeWidth="4.6" />
          <path d="M4 33h32" stroke="#fff" strokeWidth="3" opacity="0.85" />
        </g>
      )}
      {id === 'leaf' && (
        <g>
          <path d="M30 7C15 9 8 17 8 27c0 4 2 7 2 7s12-1 18-9c4.5-6 2-18 2-18z" fill={c1} />
          <path d="M10 32C15 24 22 16 29 9" stroke={c2} strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      )}
      {id === 'bubble' && (
        <g>
          <circle cx="20" cy="20" r="14" fill={c1} opacity="0.85" />
          <circle cx="20" cy="20" r="14" fill="none" stroke={c2} strokeWidth="2" />
          <circle cx="14.5" cy="14" r="4" fill="#fff" opacity="0.75" />
        </g>
      )}
      {id === 'sun' && (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="18.6" y="1.5" width="2.8" height="6.4" rx="1.4" fill={c2} transform={`rotate(${i * 45} 20 20)`} />
          ))}
          <circle cx="20" cy="20" r="10.5" fill={c1} />
        </g>
      )}
      {/* Carita común: ojos + rubor */}
      <circle cx="15" cy="21.5" r="1.7" fill="#4a2a35" />
      <circle cx="25" cy="21.5" r="1.7" fill="#4a2a35" />
      <circle cx="12.2" cy="25" r="2.1" fill="#fff" opacity="0.35" />
      <circle cx="27.8" cy="25" r="2.1" fill="#fff" opacity="0.35" />
      <path d="M17.5 26q2.5 2.4 5 0" stroke="#4a2a35" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  )
}

/* ═══════════════ 3. ICONOS DEL HUB ═══════════════ */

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

/* Mini icono de cada juego para su tarjeta */
function GameArtIcon({ game }: { game: GameId }) {
  if (game === 'bolitas') {
    return (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="14" cy="24" r="9" fill="#ff6b9d" />
        <circle cx="27" cy="27" r="6.5" fill="#ffc94d" />
        <circle cx="25" cy="11" r="5" fill="#7cc0ff" />
        <circle cx="11" cy="20.5" r="1.8" fill="#fff" opacity="0.85" />
        <circle cx="25" cy="8.8" r="1.3" fill="#fff" opacity="0.85" />
      </svg>
    )
  }
  if (game === 'cruzada') {
    return (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="8" r="6" fill="#ff6b9d" />
        <circle cx="8" cy="20" r="6" fill="#7cc0ff" />
        <circle cx="32" cy="20" r="6" fill="#5fd9a7" />
        <circle cx="20" cy="32" r="6" fill="#b98cff" />
        <circle cx="20" cy="20" r="6.5" fill="#ffc94d" stroke="#e8a52e" strokeWidth="1.2" />
        <circle cx="18" cy="18" r="1.6" fill="#fff" opacity="0.85" />
      </svg>
    )
  }
  if (game === 'dulces') {
    return (
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <g transform="translate(1.2 1.2)">
          <rect x="1" y="1" width="10.5" height="10.5" rx="3.4" fill="#ff6b9d" />
          <rect x="14.6" y="1" width="10.5" height="10.5" rx="3.4" fill="#ffc94d" />
          <rect x="28.2" y="1" width="10.5" height="10.5" rx="3.4" fill="#5fd9a7" />
          <rect x="1" y="14.6" width="10.5" height="10.5" rx="3.4" fill="#7cc0ff" />
          <rect x="14.6" y="14.6" width="10.5" height="10.5" rx="3.4" fill="#b98cff" />
          <rect x="28.2" y="14.6" width="10.5" height="10.5" rx="3.4" fill="#ff6b9d" />
          <rect x="1" y="28.2" width="10.5" height="10.5" rx="3.4" fill="#ffb26b" />
          <rect x="14.6" y="28.2" width="10.5" height="10.5" rx="3.4" fill="#5fd9a7" />
          <rect x="28.2" y="28.2" width="10.5" height="10.5" rx="3.4" fill="#7cc0ff" />
        </g>
      </svg>
    )
  }
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M6 8h9v5a4 4 0 0 0 4 4 4 4 0 0 0 4-4V8h9v9h-5a4 4 0 0 0-4 4 4 4 0 0 0 4 4h5v9h-9v-5a4 4 0 0 0-4-4 4 4 0 0 0-4 4v5H6v-9h5a4 4 0 0 0 4-4 4 4 0 0 0-4-4H6z" fill="#b98cff" stroke="#9257e8" strokeWidth="1.4" />
      <circle cx="20" cy="20" r="3" fill="#fff" opacity="0.6" />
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
.gm-drop-hint{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:11.5px;opacity:0.55;pointer-events:none;}
.gm-board{position:relative;width:100%;max-width:440px;margin:0 auto;border-radius:18px;background:rgba(22,10,30,0.72);border:1px solid rgba(255,135,176,0.35);overflow:hidden;touch-action:none;}
.gm-tile{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;transition:transform .16s ease;will-change:transform;}
.gm-tile-sel{animation:gm-sel .5s ease-in-out infinite alternate;}
@keyframes gm-sel{from{transform:scale(1)}to{transform:scale(1.12)}}
.gm-tile-pop{animation:gm-pop .18s ease forwards;}
@keyframes gm-pop{to{transform:scale(0);opacity:0}}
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
    for (const g of ['bolitas', 'dulces', 'piezas'] as GameId[]) {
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

/* ═══════════════════════════════════════════════════════════════════════════
   5. BOLITAS — física de bolitas que se unen (canvas)
   Espacio lógico 420×560: todo se dibuja escalado al ancho real del móvil.
   ═══════════════════════════════════════════════════════════════════════════ */

/* Radio de cada bolita (11 tamaños) */
const B_RADII = [15, 21, 28, 36, 45, 56, 68, 82, 97, 113, 130]
/* Puntos que da crear una bolita de cada tamaño */
const B_PTS = [4, 8, 14, 22, 32, 44, 58, 74, 92, 112, 160]
/* Colores pastel de cada tamaño */
const B_COLORS: [string, string][] = [
  ['#ff8fb3', '#e8548b'], ['#ffc94d', '#f0a52e'], ['#7cc0ff', '#4d95e8'],
  ['#b98cff', '#9257e8'], ['#5fd9a7', '#35b97f'], ['#ffb26b', '#ef8a3c'],
  ['#f7a8b8', '#e07a95'], ['#a8e4ff', '#6fc2f0'], ['#ffe082', '#ffc042'],
  ['#c4f0a8', '#8fce6b'], ['#ffd1dc', '#ff9ebb'],
]
const B_W = 420
const B_H = 560
const B_LINE = 78 // línea de peligro
const B_G = 1500 // gravedad lógica (px/s²)
const B_SPAWN_TIERS = 4 // las que caen son de los 4 tamaños más pequeños

interface Ball {
  x: number
  y: number
  vx: number
  vy: number
  tier: number
}

function BolitasGame({ t, onFinish, onScore }: { t: Dict; onFinish: () => void; onScore: (s: number) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const balls = useRef<Ball[]>([])
  const aimX = useRef(B_W / 2)
  const current = useRef(0) // tier de la bolita lista
  const nextT = useRef(0)
  const cooldown = useRef(0)
  const dangerT = useRef(0)
  const scoreRef = useRef(0)
  const overRef = useRef(false)
  const [score, setScore] = useState(0)
  const [over, setOver] = useState(false)
  const level = Math.floor(score / 400) + 1

  const spawnTier = () => Math.floor(Math.random() * B_SPAWN_TIERS)

  /* Dibujo de una bolita con carita */
  const drawBall = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tier: number) => {
    const [c1, c2] = B_COLORS[tier % B_COLORS.length]
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.25, c1)
    g.addColorStop(1, c2)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    /* carita (solo si la bolita es lo bastante grande) */
    if (r >= 13) {
      const er = Math.max(1.6, r * 0.11)
      ctx.fillStyle = '#4a2a35'
      ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.12, er, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.12, er, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#4a2a35'
      ctx.lineWidth = Math.max(1.4, r * 0.09)
      ctx.beginPath()
      ctx.arc(x, y + r * 0.12, r * 0.28, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      ctx.beginPath(); ctx.arc(x - r * 0.5, y + r * 0.22, r * 0.14, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(x + r * 0.5, y + r * 0.22, r * 0.14, 0, Math.PI * 2); ctx.fill()
    }
  }, [])

  useEffect(() => {
    current.current = spawnTier()
    nextT.current = spawnTier()
    let raf = 0
    let last = performance.now()
    let w = 0
    let dpr = 1
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const resize = () => {
      /* Que el frasco quepa ENTERO en la pantalla: se limita también por la
         altura disponible (HUD + botones ocupan espacio arriba y abajo) */
      const availW = wrap.clientWidth
      const maxH = Math.max(300, window.innerHeight - 270)
      const byH = maxH * (B_W / B_H)
      w = Math.max(200, Math.min(availW, byH))
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(w * (B_H / B_W) * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${w * (B_H / B_W)}px`
      canvas.style.margin = '0 auto'
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const ctx = canvas.getContext('2d')

    const finish = () => {
      if (overRef.current) return
      overRef.current = true
      setOver(true)
      onScore(scoreRef.current)
    }

    const gameOver = () => finish()

    const step = (dt: number) => {
      const bs = balls.current
      for (const b of bs) {
        b.vy += B_G * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        const r = B_RADII[b.tier]
        if (b.x - r < 0) { b.x = r; b.vx = Math.abs(b.vx) * 0.3 }
        if (b.x + r > B_W) { b.x = B_W - r; b.vx = -Math.abs(b.vx) * 0.3 }
        if (b.y + r > B_H) { b.y = B_H - r; b.vy = -Math.abs(b.vy) * 0.18; b.vx *= 0.94 }
      }
      /* colisiones: 3 pasadas cortas quedan estables y baratas */
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < bs.length; i++) {
          for (let j = i + 1; j < bs.length; j++) {
            const a = bs[i]
            const c = bs[j]
            const dx = c.x - a.x
            const dy = c.y - a.y
            const min = B_RADII[a.tier] + B_RADII[c.tier]
            const d2 = dx * dx + dy * dy
            if (d2 >= min * min || d2 === 0) continue
            const d = Math.sqrt(d2)
            const nx = dx / d
            const ny = dy / d
            /* misma clase y ya asentadas -> SE UNEN. Las dos gigantes (última
               clase) estallan juntas con bonus, como el juego clásico */
            if (a.tier === c.tier && pass === 0) {
              if (a.tier >= 10) {
                bs.splice(j, 1)
                bs.splice(i, 1)
                scoreRef.current += 300
                setScore(scoreRef.current)
                onScore(scoreRef.current)
                break
              }
              const big: Ball = {
                x: (a.x + c.x) / 2,
                y: (a.y + c.y) / 2,
                vx: (a.vx + c.vx) / 2,
                vy: (a.vy + c.vy) / 2,
                tier: a.tier + 1,
              }
              bs.splice(j, 1)
              bs.splice(i, 1, big)
              scoreRef.current += B_PTS[big.tier]
              setScore(scoreRef.current)
              onScore(scoreRef.current)
              break
            }
            /* separar + empujón suave */
            const overlap = min - d
            const ma = B_RADII[a.tier] * B_RADII[a.tier]
            const mc = B_RADII[c.tier] * B_RADII[c.tier]
            const share = ma / (ma + mc)
            a.x -= nx * overlap * (1 - share) * 0.9
            a.y -= ny * overlap * (1 - share) * 0.9
            c.x += nx * overlap * share * 0.9
            c.y += ny * overlap * share * 0.9
            const rvn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny
            if (rvn < 0) {
              const imp = -rvn * 0.35
              a.vx -= nx * imp * (1 - share)
              a.vy -= ny * imp * (1 - share)
              c.vx += nx * imp * share
              c.vy += ny * imp * share
            }
          }
        }
      }
      /* línea de peligro: una bolita ASENTADA que ya no baja */
      let danger = false
      for (const b of bs) {
        if (b.y - B_RADII[b.tier] < B_LINE && Math.abs(b.vy) < 25) danger = true
      }
      dangerT.current = danger ? dangerT.current + dt : Math.max(0, dangerT.current - dt * 1.5)
      if (dangerT.current > 1.4) gameOver()
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!overRef.current) {
        cooldown.current = Math.max(0, cooldown.current - dt)
        /* sub-pasos de 1/120 para física firme */
        let left = dt
        while (left > 0 && !overRef.current) {
          const s = Math.min(1 / 120, left)
          step(s)
          left -= s
        }
      }
      /* dibujar */
      if (!ctx) return
      const scale = (w / B_W) * dpr
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, B_W, B_H)
      /* frasco de fondo */
      const bg = ctx.createLinearGradient(0, 0, 0, B_H)
      bg.addColorStop(0, 'rgba(255,255,255,0.05)')
      bg.addColorStop(1, 'rgba(255,255,255,0.01)')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, B_W, B_H)
      /* línea de peligro */
      const heat = Math.min(1, dangerT.current / 1.4)
      ctx.setLineDash([10, 8])
      ctx.lineWidth = 2.5
      ctx.strokeStyle = heat > 0.05 ? `rgba(255,90,120,${0.35 + heat * 0.6})` : 'rgba(255,255,255,0.28)'
      ctx.beginPath()
      ctx.moveTo(8, B_LINE)
      ctx.lineTo(B_W - 8, B_LINE)
      ctx.stroke()
      ctx.setLineDash([])
      /* bolita en espera (la que va a caer) */
      if (!overRef.current) {
        const r = B_RADII[current.current]
        drawBall(ctx, aimX.current, 36, r, current.current)
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'
        ctx.setLineDash([4, 6])
        ctx.beginPath()
        ctx.moveTo(aimX.current, 36 + r)
        ctx.lineTo(aimX.current, B_H - 6)
        ctx.stroke()
        ctx.setLineDash([])
      }
      for (const b of balls.current) drawBall(ctx, b.x, b.y, B_RADII[b.tier], b.tier)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* puntero: mover apunta, soltar deja caer */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const toLogicalX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect()
      return Math.min(B_W - 20, Math.max(20, ((clientX - rect.left) / rect.width) * B_W))
    }
    const down = (ev: PointerEvent) => {
      ev.preventDefault()
      aimX.current = toLogicalX(ev.clientX)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pressure > 0 || ev.pointerType === 'mouse') aimX.current = toLogicalX(ev.clientX)
    }
    const up = () => {
      if (overRef.current || cooldown.current > 0) return
      balls.current.push({ x: aimX.current, y: 36, vx: 0, vy: 60, tier: current.current })
      cooldown.current = 0.5
      current.current = nextT.current
      nextT.current = spawnTier()
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="gm-game">
      <div className="gm-hud">
        <span className="gm-chip">{t.points}: <b>{score}</b></span>
        <span className="gm-chip">{t.level}: <b>{level}</b></span>
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
      </div>
      <div className="gm-stage" ref={wrapRef}>
        <canvas ref={canvasRef} className="gm-canvas" />
        {!over && <div className="gm-drop-hint">{t.instructions.bolitas.split('.')[0]}</div>}
        {over && (
          <div className="gm-over">
            <span className="gm-over-t">{t.over}</span>
            <button type="button" className="gm-btn" onClick={onFinish}>
              {t.finish}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. DULCES — estilo candy: intercambiar, alinear 3+, cadenas infinitas
   ═══════════════════════════════════════════════════════════════════════════ */

const D_COLS = 8
const D_ROWS = 8
const D_SHAPES = 6 // corazones, estrellas, nubes, flores, caramelos, lunas

interface Tile {
  id: number
  s: number
  sp: number /* 0 normal · 1..6 poder (ver PODER_IMG) */
}

/* ═══════════════ 2b. ARTE DEL MATCH-3 (piezas ilustradas) ═══════════════
   Las 6 piezas dibujadas para el juego + los 6 poderes (al unir 4 o más) +
   los 6 potenciadores (ayudas que se compran con monedas). */

const PIEZA_IMG = [
  '/game/pieza-corazon.webp',
  '/game/pieza-carta.webp',
  '/game/pieza-flor.webp',
  '/game/pieza-anillo.webp',
  '/game/pieza-regalo.webp',
  '/game/pieza-fresa.webp',
]

/* sp 1..6 (el índice es sp-1):
   1 rayada horizontal → borra su fila · 2 rayada vertical → borra su columna
   3 bomba chocolate → explota 3×3 · 4 anillo de luz → borra fila + columna
   5 regalo dorado → explota 5×5 · 6 sobre de cristal → borra todas las de un tipo */
const PODER_IMG = [
  '/game/poder-rayada-h.webp',
  '/game/poder-rayada-v.webp',
  '/game/poder-bomba-choco.webp',
  '/game/poder-anillo-luz.webp',
  '/game/poder-regalo-dorado.webp',
  '/game/poder-cristal.webp',
]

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
  for (const src of [...PIEZA_IMG, ...PODER_IMG, ...Object.values(POT_IMG)]) {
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

function DulcesGame({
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
  const [sel, setSel] = useState<number | null>(null)
  const [popping, setPopping] = useState<Set<number>>(new Set())
  const [flash, setFlash] = useState<string | null>(null)
  const [ver, setVer] = useState(0)
  const [armed, setArmed] = useState<PotId | null>(null)
  const [pickA, setPickA] = useState<number | null>(null) /* brocha/flechas: 1ª ficha */
  const [hint, setHint] = useState<string>('')
  const [stuck, setStuck] = useState(false)
  const [coinsMsg, setCoinsMsg] = useState(false)
  const level = Math.floor(score / 1000) + 1

  useEffect(() => {
    precargarPiezas()
  }, [])

  const findMatches = (b: (Tile | null)[]): Set<number> => {
    const out = new Set<number>()
    for (let r = 0; r < D_ROWS; r++) {
      let run = 1
      for (let c = 1; c <= D_COLS; c++) {
        const cur = c < D_COLS ? b[r * D_COLS + c] : null
        const prev = b[r * D_COLS + c - 1]
        if (cur && prev && cur.s === prev.s) run++
        else {
          if (run >= 3 && prev) for (let k = c - run; k < c; k++) out.add(r * D_COLS + k)
          run = 1
        }
      }
    }
    for (let c = 0; c < D_COLS; c++) {
      let run = 1
      for (let r = 1; r <= D_ROWS; r++) {
        const cur = r < D_ROWS ? b[r * D_COLS + c] : null
        const prev = b[(r - 1) * D_COLS + c]
        if (cur && prev && cur.s === prev.s) run++
        else {
          if (run >= 3 && prev) for (let k = r - run; k < r; k++) out.add(k * D_COLS + c)
          run = 1
        }
      }
    }
    return out
  }

  const sleep = (ms: number) => new Promise(res => setTimeout(res, ms))

  /* Encuentra las corridas (filas/columnas de 3+) con su largo y dirección.
     Sirve para crear los poderes: 4 → rayada, 5 → regalo, 6+ → cristal,
     y las cruces (L/T) → bomba de chocolate. */
  const findRuns = (b: (Tile | null)[]): { cells: number[]; len: number; dir: 'h' | 'v' }[] => {
    const runs: { cells: number[]; len: number; dir: 'h' | 'v' }[] = []
    for (let r = 0; r < D_ROWS; r++) {
      let run = 1
      for (let c = 1; c <= D_COLS; c++) {
        const cur = c < D_COLS ? b[r * D_COLS + c] : null
        const prev = b[r * D_COLS + c - 1]
        if (cur && prev && cur.s === prev.s) run++
        else {
          if (run >= 3 && prev)
            runs.push({ cells: Array.from({ length: run }, (_, k) => r * D_COLS + c - run + k), len: run, dir: 'h' })
          run = 1
        }
      }
    }
    for (let c = 0; c < D_COLS; c++) {
      let run = 1
      for (let r = 1; r <= D_ROWS; r++) {
        const cur = r < D_ROWS ? b[r * D_COLS + c] : null
        const prev = b[(r - 1) * D_COLS + c]
        if (cur && prev && cur.s === prev.s) run++
        else {
          if (run >= 3 && prev)
            runs.push({ cells: Array.from({ length: run }, (_, k) => (r - run + k) * D_COLS + c), len: run, dir: 'v' })
          run = 1
        }
      }
    }
    return runs
  }

  /* gravedad: baja lo que haya y rellena arriba (relleno sin matches casuales) */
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
        const l1 = c >= 1 ? b[r * D_COLS + c - 1] : null
        const l2 = c >= 2 ? b[r * D_COLS + c - 2] : null
        const u1 = r + 1 < D_ROWS ? b[(r + 1) * D_COLS + c] : null
        const u2 = r + 2 < D_ROWS ? b[(r + 2) * D_COLS + c] : null
        let s = 0
        let guard = 0
        do {
          s = Math.floor(Math.random() * D_SHAPES)
          guard++
        } while (
          guard < 30 &&
          ((l1 && l2 && l1.s === l2.s && s === l1.s) ||
            (u1 && u2 && u1.s === u2.s && s === u1.s))
        )
        b[r * D_COLS + c] = { id: nextId.current++, s, sp: 0 }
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
    return b.some(x => x && x.sp === 6)
  }

  const tryMatch = (b: (Tile | null)[], i: number, j: number): boolean => {
    const a = b[i]
    const d = b[j]
    if (!a || !d) return false
    b[i] = d
    b[j] = a
    const ok = findMatches(b).size > 0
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

  /* Un paso de resolución: limpia matches, crea poderes, dispara efectos.
     Devuelve las casillas borradas (0 si no hubo). */
  const pasoResuelve = (b: (Tile | null)[], prefIdx: number | null): number => {
    const runs = findRuns(b)
    if (runs.length === 0) return 0
    const clear = new Set<number>()
    for (const run of runs) for (const i of run.cells) clear.add(i)

    /* poderes a crear: 1 por corrida que lo merezca, priorizando la más larga;
       las cruces (misma ficha en corrida h y v) hacen bomba de chocolate */
    const hCells = new Map<number, number>()
    const vCells = new Map<number, number>()
    for (const run of runs) {
      const mapa = run.dir === 'h' ? hCells : vCells
      for (const i of run.cells) mapa.set(i, Math.max(run.len, mapa.get(i) ?? 0))
    }
    const creaciones: { idx: number; sp: number }[] = []
    const yaCreado = new Set<number>()
    for (const [idx, lh] of hCells) {
      const lv = vCells.get(idx)
      if (lv && lh + lv >= 5 && !yaCreado.has(idx)) {
        creaciones.push({ idx, sp: 3 })
        yaCreado.add(idx)
      }
    }
    const ordenadas = [...runs].sort((a, z) => z.len - a.len)
    for (const run of ordenadas) {
      let sp = 0
      if (run.len >= 6) sp = 6
      else if (run.len === 5) sp = 5
      else if (run.len === 4) sp = run.dir === 'h' ? 1 : 2
      if (!sp) continue
      const idx = prefIdx !== null && run.cells.includes(prefIdx) ? prefIdx : run.cells[Math.floor(run.cells.length / 2)]
      if (yaCreado.has(idx)) continue
      creaciones.push({ idx, sp })
      yaCreado.add(idx)
    }

    /* dispara los poderes que quedaron dentro del área limpia (en cadena) */
    const activados: number[] = []
    const procesados = new Set<number>()
    for (;;) {
      const pendientes: { idx: number; sp: number }[] = []
      for (const i of clear) {
        const tile = b[i]
        if (tile && tile.sp > 0 && !procesados.has(i)) pendientes.push({ idx: i, sp: tile.sp })
      }
      if (pendientes.length === 0) break
      for (const p of pendientes) {
        procesados.add(p.idx)
        activados.push(p.sp)
        for (const j of poderCells(b, p.idx, p.sp)) clear.add(j)
      }
    }

    const gain = clear.size * 30 + activados.length * 80
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    setFlash(`+${gain}`)
    setPopping(new Set(clear))
    /* las fichas que se convierten en poder NO se borran */
    for (const c of creaciones) {
      clear.delete(c.idx)
      const tile = b[c.idx]
      if (tile) tile.sp = c.sp
    }
    return clear.size
  }

  /* bono por cadena: premia las cascadas sin inflar el puntaje */
  const bonoCadena = (w: number, mult: number): number => (w > 1 ? (mult - 1) * 25 : 0)

  const barajar = () => {
    const b = boardRef.current
    do {
      for (let i = 0; i < b.length; i++)
        if (b[i]) b[i] = { id: nextId.current++, s: Math.floor(Math.random() * D_SHAPES), sp: b[i]!.sp }
    } while (findMatches(b).size > 0 || !anyMove(b))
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

  const resolverTodo = useCallback(async (prefIdx: number | null) => {
    let w = 0
    for (;;) {
      const b = boardRef.current
      const borrados = pasoResuelve(b, prefIdx)
      prefIdx = null
      if (borrados === 0) break
      w++
      const mult = Math.min(w, 5)
      scoreRef.current += bonoCadena(w, mult)
      setScore(scoreRef.current)
      onScore(scoreRef.current)
      setWave(mult)
      await sleep(200)
      setPopping(new Set())
      applyGravity(boardRef.current)
      setVer(v => v + 1)
      await sleep(220)
      if (w > 12) break
    }
    setWave(0)
    setFlash(null)
    revisarAtasco()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* tablero inicial sin matches y con jugadas */
  useEffect(() => {
    const b: (Tile | null)[] = new Array(D_COLS * D_ROWS).fill(null)
    do {
      nextId.current = 1
      for (let i = 0; i < b.length; i++) b[i] = { id: nextId.current++, s: Math.floor(Math.random() * D_SHAPES), sp: 0 }
      let m = findMatches(b)
      while (m.size > 0) {
        for (const i of m) b[i] = { id: nextId.current++, s: Math.floor(Math.random() * D_SHAPES), sp: 0 }
        m = findMatches(b)
      }
    } while (!anyMove(b))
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
    const clear = new Set<number>([idx, ...poderCells(boardRef.current, idx, sp)])
    const gain = clear.size * 30
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    setFlash(`+${gain}`)
    setPopping(clear)
    await sleep(200)
    setPopping(new Set())
    applyGravity(boardRef.current)
    setVer(v => v + 1)
    await resolverTodo(null)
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
    if (id !== 'mas5' && id !== 'arcoiris') {
      const ok = await cobrar(id)
      if (!ok) return
    } else {
      const ok = await cobrar(id)
      if (!ok) return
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

  const tap = async (idx: number) => {
    if (busyRef.current) return
    const b = boardRef.current

    /* modo potenciador armado */
    if (armed && armed !== 'mas5' && armed !== 'arcoiris') {
      busyRef.current = true
      try {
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
        setArmed(null)
        setHint('')
        busyRef.current = false
      }
      return
    }

    if (sel === null) {
      setSel(idx)
      return
    }
    if (sel === idx) {
      setSel(null)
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

    if (!vecinas && !cristal) {
      setSel(idx)
      return
    }

    /* intercambio */
    b[sel] = d
    b[idx] = a
    const swapIdx = sel
    setSel(null)
    busyRef.current = true
    setVer(v => v + 1)
    try {
      if (cristal && vecinas) {
        /* sobre de cristal: borra todas las del tipo de la otra ficha */
        const otra = a.sp === 6 ? d : a
        const tipo = otra.sp === 6 ? -1 : otra.s
        const clear = new Set<number>()
        if (tipo >= 0) {
          for (let k = 0; k < b.length; k++) if (b[k] && b[k]!.s === tipo) clear.add(k)
        } else {
          /* cristal + cristal: borra 2 tipos al azar */
          const tipos = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, 2)
          for (let k = 0; k < b.length; k++) if (b[k] && tipos.includes(b[k]!.s)) clear.add(k)
        }
        const gain = clear.size * 30
        scoreRef.current += gain
        setScore(scoreRef.current)
        onScore(scoreRef.current)
        setFlash(`+${gain}`)
        setPopping(clear)
        for (const k of clear) b[k] = null
        await sleep(220)
        setPopping(new Set())
        applyGravity(b)
        setVer(v => v + 1)
        await sleep(200)
        await resolverTodo(null)
      } else if (doble) {
        /* poder + poder: los dos efectos se disparan en el sitio del cruce */
        await explotar(idx, Math.max(a.sp, d.sp) >= 5 ? 5 : 4)
        await resolverTodo(null)
      } else if (findMatches(b).size === 0) {
        /* no alineó: vuelve (animado por la transición CSS) */
        await sleep(220)
        b[sel] = a
        b[idx] = d
        setVer(v => v + 1)
      } else {
        await resolverTodo(swapIdx)
      }
    } finally {
      busyRef.current = false
    }
  }

  const nombresPoder: Record<number, string> = {
    1: 'fila', 2: 'columna', 3: 'bomba', 4: 'cruz', 5: 'súper', 6: 'color',
  }

  return (
    <div className="gm-game">
      <style>{DULCES_CSS}</style>
      <div className="gm-hud">
        <span className="gm-chip">{t.points}: <b>{score}</b></span>
        <span className="gm-chip">{t.level}: <b>{level}</b></span>
        {wave > 1 && <span className="gm-chip">{t.wave} ×{wave}</span>}
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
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
          role="grid"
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
                  width: `${size}%`,
                  height: `${size}%`,
                  transform: `translate(${c * 100}%, ${r * 100}%)`,
                }}
                onClick={() => tap(i)}
                aria-label={tile.sp ? `poder ${nombresPoder[tile.sp] ?? ''}` : `dulce ${tile.s + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tile.sp ? PODER_IMG[tile.sp - 1] : PIEZA_IMG[tile.s]}
                  alt=""
                  draggable={false}
                  style={{ width: 34, height: 34, objectFit: 'contain', pointerEvents: 'none' }}
                />
              </button>
            )
          })}
          {flash && <div className="gm-flash">{flash}</div>}
        </div>
      </div>

      {/* barra de potenciadores (se compran con monedas) */}
      <div className="gm-pots">
        {(Object.keys(POT_IMG) as PotId[]).map(id => (
          <button
            key={id}
            type="button"
            className={`gm-pot ${armed === id ? 'gm-pot-armed' : ''}`}
            title={`${t[`pot${id.charAt(0).toUpperCase()}${id.slice(1)}` as keyof Dict] as string} · ${POT_COST[id]}`}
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
      <p className="gm-instr" style={{ opacity: 0.6 }}>{t.instructions.dulces}</p>
    </div>
  )
}
/* ═══════════════════════════════════════════════════════════════════════════
   7. PIEZAS — unir piezas: memoria de parejas con niveles infinitos
   ═══════════════════════════════════════════════════════════════════════════ */

interface Piece {
  id: number
  s: number
  st: 'down' | 'up' | 'done'
}

function PiezasGame({ t, onFinish, onScore }: { t: Dict; onFinish: () => void; onScore: (s: number) => void }) {
  const [level, setLevel] = useState(1)
  const [cards, setCards] = useState<Piece[]>([])
  const [score, setScore] = useState(0)
  const scoreRef = useRef(0)
  const lockRef = useRef(false)
  const openRef = useRef<number[]>([])
  const startRef = useRef(Date.now())
  const cols = level <= 2 ? 4 : level <= 5 ? 5 : 6
  const pairs = Math.min(4 + level, 12)

  const deal = useCallback((lv: number) => {
    const n = Math.min(4 + lv, 12)
    const shapes: number[] = []
    const pool = [...Array(CUTE.length).keys()]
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
    deal(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const flip = (idx: number) => {
    if (lockRef.current) return
    const card = cards[idx]
    if (!card || card.st !== 'down') return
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
        const gain = 100
        scoreRef.current += gain
        setScore(scoreRef.current)
        onScore(scoreRef.current)
        setCards(done)
        lockRef.current = false
        if (done.every(c => c.st === 'done')) {
          /* nivel completo: bonus por rapidez + nivel siguiente */
          const secs = (Date.now() - startRef.current) / 1000
          const bonus = Math.max(60, Math.round(400 - secs * 8))
          scoreRef.current += bonus
          setScore(scoreRef.current)
          onScore(scoreRef.current)
          setTimeout(() => {
            const nxt = level + 1
            setLevel(nxt)
            deal(nxt)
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
        <span className="gm-chip">{t.points}: <b>{score}</b></span>
        <span className="gm-chip">{t.level}: <b>{level}</b></span>
        <button type="button" className="gm-ghost" onClick={() => { onScore(scoreRef.current); onFinish() }}>
          {t.finish}
        </button>
      </div>
      <div className="gm-board" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10, padding: 14, maxWidth: 460, margin: '0 auto' }}>
        {cards.map((c, i) => (
          <button
            key={`${level}-${c.id}`}
            type="button"
            onClick={() => flip(i)}
            style={{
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
            {c.st !== 'down' && <CuteSvg s={c.s} size={38} />}
          </button>
        ))}
      </div>
      <p className="gm-instr" style={{ opacity: 0.6, textAlign: 'center' }}>
        {t.level} {level} · {pairs * 2} {t.pieces}
      </p>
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
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [popping, setPopping] = useState<Set<number>>(new Set())
  const [flash, setFlash] = useState<string | null>(null)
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
        b[r * X_COLS + c] = { id: nextId.current++, s: Math.floor(Math.random() * X_SHAPES), sp: 0 }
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
      comboRef.current = 1
      setCombo(1)
      setShake(s => s + 1)
      return
    }
    busyRef.current = true
    const mult = Math.min(comboRef.current + 1, 5)
    comboRef.current = mult
    const gain = cross.size * 10 * mult
    scoreRef.current += gain
    setScore(scoreRef.current)
    onScore(scoreRef.current)
    setCombo(mult)
    setPopping(cross)
    setFlash(`+${gain}`)
    await sleep(190)
    setPopping(new Set())
    for (const i of cross) b[i] = null
    applyGravity(b)
    setVer(v => v + 1)
    setFlash(null)
    await sleep(200)
    /* sin cruces posibles: se baraja (nunca se atora, nunca se pierde) */
    if (!anyCross(b)) {
      do {
        for (let i = 0; i < b.length; i++) {
          b[i] = { id: nextId.current++, s: Math.floor(Math.random() * X_SHAPES), sp: 0 }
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
        b[i] = { id: nextId.current++, s: Math.floor(Math.random() * X_SHAPES), sp: 0 }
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
        <span className="gm-chip">{t.points}: <b>{score}</b></span>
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
          role="grid"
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
                <CuteSvg s={tile.s} size={32} />
              </button>
            )
          })}
          {flash && <div className="gm-flash">{flash}</div>}
        </div>
      </div>
      {/* ver: fuerza re-render al cambiar el tablero */}
      <span hidden>{ver}</span>
      <p className="gm-instr" style={{ opacity: 0.6 }}>{t.instructions.cruzada}</p>
    </div>
  )
}

/* ═══════════════ 8. EL HUB ═══════════════ */

export default function GamesHub(props: GamesHubProps) {
  const t = DICTS[props.lang]
  const [tab, setTab] = useState<'games' | 'shop'>('games')
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  const [result, setResult] = useState<{ game: GameId; score: number } | null>(null)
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
    liveRef.current = 0
    setBuyErrorItem(null)
    setResult(null)
    setActiveGame(id)
    setRoundKey(k => k + 1)
  }, [])

  const backToHub = useCallback(() => {
    setBuyErrorItem(null)
    setResult(null)
    setActiveGame(null)
  }, [])

  const handleScore = useCallback((s: number) => {
    liveRef.current = s
  }, [])

  /* Terminar la sesión: manda el puntaje al servidor (10 puntos = 1 moneda)
     y muestra la pantalla de resultado */
  const handleFinish = useCallback(
    (game: GameId) => {
      const score = Math.max(0, Math.round(liveRef.current))
      liveRef.current = 0
      onEarnRef.current(game, score)
      setBests(saveBest(game, score))
      setResult({ game, score })
    },
    [],
  )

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
            <div className="gm-coin-pill">
              <CoinIcon size={14} />
              <span>{props.coinsToday}</span>
              <span className="gm-coin-label">{t.today}</span>
            </div>
          </div>
          <p className="gm-instr" style={{ marginTop: -6 }}>{t.coinRate}</p>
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
              {(['bolitas', 'dulces', 'piezas', 'cruzada'] as GameId[]).map(id => {
                const best = bests[id]
                return (
                  <button key={id} type="button" className="gm-card" onClick={() => openGame(id)}>
                    <span className="gm-card-icon"><GameArtIcon game={id} /></span>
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
                        <span className="gm-sticker"><CuteSvg s={(item.id.length * 3) % CUTE.length} size={30} /></span>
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
            <div className="gm-final-msg">
              <CrownIcon size={26} /> {t.veryGood}
            </div>
            <div className="gm-final-label">
              {t.games[result.game]} · {t.points}
            </div>
            <div className="gm-final-score">{result.score}</div>
            <div className="gm-final-label">
              <CoinIcon size={14} /> ≈ {Math.floor(result.score / 10)} {t.coins}
            </div>
            <div className="gm-final-btns">
              <button type="button" className="gm-btn" onClick={() => openGame(result.game)}>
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
          </div>
          <p className="gm-instr">{t.instructions[activeGame]}</p>
          {activeGame === 'bolitas' && (
            <BolitasGame key={`bolitas-${roundKey}`} t={t} onFinish={() => handleFinish('bolitas')} onScore={handleScore} />
          )}
          {activeGame === 'dulces' && (
            <DulcesGame key={`dulces-${roundKey}`} t={t} onFinish={() => handleFinish('dulces')} onScore={handleScore} coins={props.coins} onSpendCoins={props.onSpendCoins} />
          )}
          {activeGame === 'piezas' && (
            <PiezasGame key={`piezas-${roundKey}`} t={t} onFinish={() => handleFinish('piezas')} onScore={handleScore} />
          )}
          {activeGame === 'cruzada' && (
            <CruzadaGame key={`cruzada-${roundKey}`} t={t} onFinish={() => handleFinish('cruzada')} onScore={handleScore} />
          )}
        </div>
      )}
    </div>
  )
}
