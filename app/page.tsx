'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   EL LIBRO COMPLETO — TODO EN UN ARCHIVO (app/page.tsx)

   Este es el ÚNICO archivo donde vive todo lo que se ve:
   el fondo espacial, el libro 3D, el volteo suave de páginas, los stickers,
   los iconos y el editor de fotos/textos.

   Mapa para editarlo (busca cada título con Ctrl+F):

     0. IDIOMAS           — los textos de la app en 6 idiomas (es/en/pt/fr/it/de)
     1. TIPOS             — la forma de los datos (texto, foto, sticker, fecha)
     2. ICONOS            — los dibujos SVG de los botones
     3. STICKERS          — los stickers decorativos (agrega los tuyos aquí)
     4. FONDO ESPACIAL    — estrellas, nebulosas y estrellas fugaces (three.js)
     5. VOLTEO SUAVE      — la animación de páginas (estilo PageFlip)
     6. EL LIBRO          — portada, hojas, páginas y contraportada
     7. LA APP            — la pantalla completa: HUD, editor, ajustes, modales

   Los COLORES están aparte, en app/globals.css (primeras líneas, --pink…).
   El SERVIDOR (donde se guardan datos y fotos) está en app/api/[...path]/route.ts.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import GamesHub, { type GameId, type ShopItem } from './games'

/* ═══════════════════════════════════════════════════════════════════════════
   1. TIPOS
   ═══════════════════════════════════════════════════════════════════════════ */

/* Un elemento colocado en una página: puede ser texto, foto, sticker o fecha */
export interface PageEntry {
  id: number
  pageNum: number
  type: string // 'text' | 'photo' | 'sticker' | 'date'
  content: string // el texto, la URL de la foto o el id del sticker
  x: number // posición horizontal en % de la página
  y: number // posición vertical en % de la página
  width: number // ancho en % de la página
  rotation: number // giro en grados
  size: number // tamaño de letra (texto/fecha)
  color: string // 'ink' | 'pink' | 'gold' | un color libre en hex (#rrggbb)
  font?: string // fuente del texto: '' = cursiva | 'serif' | 'hand' | 'sans'
  createdAt?: string
}

/* Los datos globales del libro: título, nombres y fecha de la pareja */
export interface Settings {
  id: number
  title: string
  name1: string
  name2: string
  startDate: string
  totalSheets: number
  palette: string // paleta de colores del libro ('rosa', 'negro', …)
  bgStyle: string // fondo del libro ('estrellas', 'planetas', 'galaxia')
  iconTheme: string // icono de la app ('libro', 'manos')
}

/* La cuenta que está viendo el libro (la devuelve /api/state) */
interface Me {
  username: string
  displayName: string
  bookId: number
  partner: string | null
  inviteCode: string | null
  isOwner: boolean
  coins: number // monedas ganadas en los minijuegos
  owned: string[] // stickers de la tienda ya comprados
  members: string[] // nombres de las personas del libro (pareja o grupo)
}

/* Utilidad compartida: mantiene un número entre un mínimo y un máximo */
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/* ═══════════════════════════════════════════════════════════════════════════
   0. IDIOMAS — todos los textos de la app, en 6 idiomas.
   Español siempre existe (es el original). El usuario elige con el botón
   del globo (arriba a la derecha) y la elección se recuerda en el navegador.
   Si el navegador ya viene en uno de estos idiomas, la app arranca en él.

   PARA AGREGAR UN IDIOMA NUEVO: añade su código a Lang y a LANGS,
   copia el bloque ES, tradúcelo y añádelo a TEXTOS. Si falta una llave,
   el compilador avisa (TypeScript la exige en los 6 paquetes).
   ═══════════════════════════════════════════════════════════════════════════ */

type Lang = 'es' | 'en' | 'pt' | 'fr' | 'it' | 'de'

const LANGS: [Lang, string][] = [
  ['es', 'Español'],
  ['en', 'English'],
  ['pt', 'Português'],
  ['fr', 'Français'],
  ['it', 'Italiano'],
  ['de', 'Deutsch'],
]

const LOCALES: Record<Lang, string> = {
  es: 'es-CO',
  en: 'en-US',
  pt: 'pt-BR',
  fr: 'fr-FR',
  it: 'it-IT',
  de: 'de-DE',
}

const ES = {
  'lang-title': 'Idioma',
  'open-hint': 'Toca el libro para abrirlo',
  'days-pill': '{n} días juntos',
  'months-badge': '{n} meses juntos',
  'since': 'desde el {fecha}',
  'belongs': 'Este libro pertenece a',
  'prev-page': 'Página anterior',
  'next-page': 'Página siguiente',
  't-prev': 'Anterior',
  't-next': 'Siguiente',
  'zoom-out-t': 'Libro más pequeño',
  'zoom-in-t': 'Libro más grande',
  'edit-mode-t': 'Modo edición',
  'new-sheet-t': 'Nueva hoja (se agrega al final)',
  'settings-t': 'Ajustes',
  'edit-text-t': 'Editar texto',
  'delete-t': 'Eliminar',
  'done-t': 'Listo',
  'page-ind-cover': 'Portada',
  'page-ind-back': 'Contraportada',
  'page-ind-sheet': 'Hoja {n} de {m}',
  'empty-hint': 'Página en blanco: toca «+» para agregar recuerdos',
  'add-btn-t': 'Agregar a esta página: texto, foto, sticker o fecha',
  'type-text': 'Texto',
  'type-photo': 'Foto',
  'type-sticker': 'Sticker',
  'type-date': 'Fecha',
  'label-width': 'Ancho',
  'label-rotate': 'Giro',
  'label-size': 'Tamaño',
  'edit-banner': 'Modo edición: toca un elemento para inclinarlo (Giro), cambiar su ancho o borrarlo · el «+» de cada página agrega fotos y textos',
  'uploading': 'Subiendo foto…',
  'write-title': 'Escribe en la página',
  'write-placeholder': 'Un momento, una promesa, un te quiero…',
  'color-ink': 'Tinta',
  'color-pink': 'Rosa',
  'color-gold': 'Dorado',
  'cancel': 'Cancelar',
  'save': 'Guardar',
  'enter': 'Entrar',
  'sticker-title': 'Elige un sticker',
  'settings-title': 'Ajustes del libro',
  'f-title': 'Título',
  'f-name1': 'Nombre 1',
  'f-name2': 'Nombre 2',
  'f-date': 'Fecha en que empezó todo',
  'pwd-title': 'Palabra secreta',
  'pwd-hint': 'Este libro solo lo editan quienes saben la palabra secreta. Todos los demás pueden verlo.',
  'pwd-placeholder': 'Escribe la palabra secreta…',
  'err-pwd-wrong': 'Esa no es la palabra secreta. Intenta otra vez.',
  'err-pwd-changed': 'La palabra no es correcta (o cambió). Escríbela de nuevo.',
  'err-connection': 'No hay conexión. Intenta de nuevo.',
  'err-photo': 'No se pudo subir la foto, intenta de nuevo.',
  'toast-sheet': 'Hoja nueva agregada al final del libro',
  'boot-title': 'Ups… las estrellas se apagaron',
  'boot-body': 'No pudimos cargar el libro. Revisa tu conexión e intenta de nuevo.',
  'retry': 'Reintentar',
  'boot-loading': 'Preparando las estrellas…',
  'default-text': 'Escribe aquí tu recuerdo…',
  'alt-memory': 'Recuerdo',
  'st-heart-pink': 'Corazón rosa',
  'st-heart-deep': 'Corazón vino',
  'st-heart-black': 'Corazón negro',
  'st-heart-gold': 'Corazón dorado',
  'st-heart-white': 'Corazón blanco',
  'st-heart-outline': 'Corazones',
  'st-heart-duo': 'Dúo',
  'st-star-gold': 'Estrella',
  'st-sparkle-pink': 'Destello rosa',
  'st-sparkle-gold': 'Destello dorado',
  'auth-welcome': 'Bienvenidos',
  'auth-sub': 'Este libro es privado: entra con tu cuenta para abrirlo.',
  'tab-login': 'Entrar',
  'tab-register': 'Crear cuenta',
  'auth-user': 'Usuario',
  'auth-pass': 'Contraseña',
  'auth-name': 'Tu nombre (como te verá tu pareja)',
  'auth-code': 'Código de pareja (si ya tienes uno)',
  'auth-login-btn': 'Entrar',
  'auth-register-btn': 'Crear mi cuenta',
  'err-auth': 'Usuario o contraseña incorrectos.',
  'err-auth-exists': 'Ese usuario ya existe. Elige otro.',
  'err-auth-code': 'Ese código no existe o ya fue usado.',
  'err-auth-short': 'La contraseña necesita al menos 6 letras.',
  'err-auth-user': 'El usuario necesita de 3 a 20 letras o números, sin espacios.',
  'err-auth-many': 'Demasiados intentos. Espera unos minutos y prueba otra vez.',
  'auth-or': 'o continúa con',
  'auth-continue': 'Continuar con',
  'err-oauth': 'No se pudo conectar con esa cuenta. Intenta de nuevo.',
  'acct-title': 'Nuestra cuenta',
  'acct-partner-none': 'Todavía sin pareja vinculada',
  'acct-partner-with': 'Viendo el libro con {name}',
  'acct-invite': 'Código de pareja',
  'acct-invite-hint': 'Comparte este código: tu pareja lo escribe en Ajustes › Nuestra cuenta (después de crear la suya) y los dos verán este mismo libro.',
  'acct-invite-new': 'Generar otro código',
  'acct-copied': '¡Código copiado!',
  'logout': 'Salir de la cuenta',
  /* Barra inferior y minijuegos */
  'tab-book': 'Libro',
  'tab-games': 'Juegos',
  'tab-settings': 'Ajustes',
  'coins-earned': '+{n} monedas',
  'bought-toast': '¡Sticker comprado! Ya está en tu lista de stickers.',
  'link-banner': 'Los dos ya tienen cuenta: conéctense para ver el mismo libro',
  /* Apariencia */
  'ap-title': 'Apariencia',
  'ap-bg': 'Fondo',
  'bg-estrellas': 'Estrellas',
  'bg-planetas': 'Planetas',
  'bg-galaxia': 'Universo girando',
  'ap-palette': 'Paleta de colores',
  'pal-rosa': 'Rosa',
  'pal-negro': 'Negro',
  'pal-rojo': 'Rojo',
  'pal-morado': 'Morado',
  'pal-azul': 'Azul',
  'pal-menta': 'Menta',
  'pal-atardecer': 'Atardecer',
  'ap-note': 'El fondo se anima solo: ustedes solo eligen cuál quieren.',
  'ap-icon': 'Icono de la app',
  'ap-icon-libro': 'Libro rosa',
  'ap-icon-manos': 'Apretón de manos',
  'ap-icon-note': 'En el celular con la app instalada cambia el icono real del teléfono; en la web cambia el favicon. Guarda para aplicarlo.',
  /* Tipografía */
  'label-font': 'Tipo de letra',
  'font-cursive': 'Cursiva',
  'font-serif': 'Clásica',
  'font-hand': 'Manuscrita',
  'font-sans': 'Moderna',
  /* Cuenta / pareja / grupo */
  'acct-members': 'Personas en este libro',
  'acct-link-title': 'Unirme al libro de mi pareja',
  'acct-link-ph': 'CÓDIGO',
  'acct-link-btn': 'Unirme',
  'acct-link-ok': '¡Listo! Ya están en el mismo libro.',
  'acct-link-err': 'Ese código no existe o el libro está lleno.',
  'acct-group-invite': 'Invitar amigos al libro (grupo)',
  /* Registro */
  'oauth-missing': '¿No aparece una plataforma? Su llave aún no está configurada en el servidor.',
  'legal-privacy': 'Privacidad',
  'legal-terms': 'Términos',
  'legal-data': 'Borrar datos',
  /* Personas y chat del libro */
  'tab-people': 'Personas',
  'people-title': 'Quiénes están en este libro',
  'people-you': 'Tú',
  'people-total': '{n} personas en este libro',
  'chat-title': 'Conversación del libro',
  'chat-ph': 'Escribe un mensaje…',
  'chat-empty': 'Todavía no hay mensajes. ¡Escribe el primero!',
  'color-free': 'Color libre',
  'font-mono': 'Mecánica',
  'font-black': 'Rotunda',
  'acct-group-close': 'Cerrar grupo (nadie más podrá entrar)',
  'acct-backup': 'Descargar copia del libro',
  'st-zorro': 'Zorro',
  'st-unicornio': 'Unicornio',
  'st-dino': 'Dino',
  'st-pinguino': 'Pingüino',
}

type Key = keyof typeof ES

const EN: Record<Key, string> = {
  'lang-title': 'Language',
  'open-hint': 'Touch the book to open it',
  'days-pill': '{n} days together',
  'months-badge': '{n} months together',
  'since': 'since {fecha}',
  'belongs': 'This book belongs to',
  'prev-page': 'Previous page',
  'next-page': 'Next page',
  't-prev': 'Previous',
  't-next': 'Next',
  'zoom-out-t': 'Make the book smaller',
  'zoom-in-t': 'Make the book bigger',
  'edit-mode-t': 'Edit mode',
  'new-sheet-t': 'New sheet (added at the end)',
  'settings-t': 'Settings',
  'edit-text-t': 'Edit text',
  'delete-t': 'Delete',
  'done-t': 'Done',
  'page-ind-cover': 'Cover',
  'page-ind-back': 'Back cover',
  'page-ind-sheet': 'Sheet {n} of {m}',
  'empty-hint': 'Blank page: tap «+» to add memories',
  'add-btn-t': 'Add to this page: text, photo, sticker or date',
  'type-text': 'Text',
  'type-photo': 'Photo',
  'type-sticker': 'Sticker',
  'type-date': 'Date',
  'label-width': 'Width',
  'label-rotate': 'Tilt',
  'label-size': 'Size',
  'edit-banner': 'Edit mode: tap an item to tilt it (Tilt), resize or delete it · the «+» on each page adds photos and texts',
  'uploading': 'Uploading photo…',
  'write-title': 'Write on the page',
  'write-placeholder': 'A moment, a promise, an I love you…',
  'color-ink': 'Ink',
  'color-pink': 'Pink',
  'color-gold': 'Gold',
  'cancel': 'Cancel',
  'save': 'Save',
  'enter': 'Unlock',
  'sticker-title': 'Choose a sticker',
  'settings-title': 'Book settings',
  'f-title': 'Title',
  'f-name1': 'Name 1',
  'f-name2': 'Name 2',
  'f-date': 'The day it all began',
  'pwd-title': 'Secret word',
  'pwd-hint': 'Only people who know the secret word can edit this book. Everyone else can view it.',
  'pwd-placeholder': 'Type the secret word…',
  'err-pwd-wrong': 'That is not the secret word. Try again.',
  'err-pwd-changed': 'The word is not correct (or it changed). Type it again.',
  'err-connection': 'No connection. Try again.',
  'err-photo': 'The photo could not be uploaded, try again.',
  'toast-sheet': 'New sheet added at the end of the book',
  'boot-title': 'Oops… the stars went out',
  'boot-body': 'We could not load the book. Check your connection and try again.',
  'retry': 'Try again',
  'boot-loading': 'Preparing the stars…',
  'default-text': 'Write your memory here…',
  'alt-memory': 'Memory',
  'st-heart-pink': 'Pink heart',
  'st-heart-deep': 'Burgundy heart',
  'st-heart-black': 'Black heart',
  'st-heart-gold': 'Golden heart',
  'st-heart-white': 'White heart',
  'st-heart-outline': 'Hearts',
  'st-heart-duo': 'Duo',
  'st-star-gold': 'Star',
  'st-sparkle-pink': 'Pink sparkle',
  'st-sparkle-gold': 'Golden sparkle',
  'auth-welcome': 'Welcome',
  'auth-sub': 'This book is private: sign in to open it.',
  'tab-login': 'Sign in',
  'tab-register': 'Create account',
  'auth-user': 'Username',
  'auth-pass': 'Password',
  'auth-name': 'Your name (what your partner sees)',
  'auth-code': 'Partner code (if you have one)',
  'auth-login-btn': 'Sign in',
  'auth-register-btn': 'Create my account',
  'err-auth': 'Wrong username or password.',
  'err-auth-exists': 'That username already exists. Choose another.',
  'err-auth-code': 'That code does not exist or was already used.',
  'err-auth-short': 'The password needs at least 6 characters.',
  'err-auth-user': 'The username needs 3–20 letters or numbers, no spaces.',
  'err-auth-many': 'Too many attempts. Wait a few minutes and try again.',
  'auth-or': 'or continue with',
  'auth-continue': 'Continue with',
  'err-oauth': 'Could not connect to that account. Please try again.',
  'acct-title': 'Our account',
  'acct-partner-none': 'No partner linked yet',
  'acct-partner-with': 'Sharing this book with {name}',
  'acct-invite': 'Partner code',
  'acct-invite-hint': 'Share this code: your partner types it in Settings › Our account (after creating theirs) and you both see the same book.',
  'acct-invite-new': 'Generate another code',
  'acct-copied': 'Code copied!',
  'logout': 'Sign out',
  /* Bottom bar & mini-games */
  'tab-book': 'Book',
  'tab-games': 'Games',
  'tab-settings': 'Settings',
  'coins-earned': '+{n} coins',
  'bought-toast': 'Sticker bought! It is now in your sticker list.',
  'link-banner': 'You both have an account: connect to see the same book',
  'ap-title': 'Appearance',
  'ap-bg': 'Background',
  'bg-estrellas': 'Stars',
  'bg-planetas': 'Planets',
  'bg-galaxia': 'Turning universe',
  'ap-palette': 'Color palette',
  'pal-rosa': 'Pink',
  'pal-negro': 'Black',
  'pal-rojo': 'Red',
  'pal-morado': 'Purple',
  'pal-azul': 'Blue',
  'pal-menta': 'Mint',
  'pal-atardecer': 'Sunset',
  'ap-note': 'The background animates by itself: you just pick one.',
  'ap-icon': 'App icon',
  'ap-icon-libro': 'Pink book',
  'ap-icon-manos': 'Handshake',
  'ap-icon-note': 'In the installed phone app the real launcher icon changes; on the web the favicon changes. Save to apply.',
  'label-font': 'Font',
  'font-cursive': 'Cursive',
  'font-serif': 'Classic',
  'font-hand': 'Handwritten',
  'font-sans': 'Modern',
  'acct-members': 'People in this book',
  'acct-link-title': 'Join your partner’s book',
  'acct-link-ph': 'CODE',
  'acct-link-btn': 'Join',
  'acct-link-ok': 'Done! You are now in the same book.',
  'acct-link-err': 'That code does not exist or the book is full.',
  'acct-group-invite': 'Invite friends to the book (group)',
  'oauth-missing': 'A platform missing? Its key is not set on the server yet.',
  'legal-privacy': 'Privacy',
  'legal-terms': 'Terms',
  'legal-data': 'Delete data',
  'tab-people': 'People',
  'people-title': 'Who is in this book',
  'people-you': 'You',
  'people-total': '{n} people in this book',
  'chat-title': 'Book chat',
  'chat-ph': 'Write a message…',
  'chat-empty': 'No messages yet. Write the first one!',
  'color-free': 'Any color',
  'font-mono': 'Typewriter',
  'font-black': 'Chunky',
  'acct-group-close': 'Close group (no one else can join)',
  'acct-backup': 'Download book copy',
  'st-zorro': 'Fox',
  'st-unicornio': 'Unicorn',
  'st-dino': 'Dino',
  'st-pinguino': 'Penguin',
}

const PT: Record<Key, string> = {
  'lang-title': 'Idioma',
  'open-hint': 'Toque o livro para abri-lo',
  'days-pill': '{n} dias juntos',
  'months-badge': '{n} meses juntos',
  'since': 'desde {fecha}',
  'belongs': 'Este livro pertence a',
  'prev-page': 'Página anterior',
  'next-page': 'Próxima página',
  't-prev': 'Anterior',
  't-next': 'Próxima',
  'zoom-out-t': 'Livro menor',
  'zoom-in-t': 'Livro maior',
  'edit-mode-t': 'Modo edição',
  'new-sheet-t': 'Nova folha (adicionada ao final)',
  'settings-t': 'Ajustes',
  'edit-text-t': 'Editar texto',
  'delete-t': 'Excluir',
  'done-t': 'Pronto',
  'page-ind-cover': 'Capa',
  'page-ind-back': 'Contracapa',
  'page-ind-sheet': 'Folha {n} de {m}',
  'empty-hint': 'Página em branco: toque em «+» para adicionar memórias',
  'add-btn-t': 'Adicionar a esta página: texto, foto, sticker ou data',
  'type-text': 'Texto',
  'type-photo': 'Foto',
  'type-sticker': 'Sticker',
  'type-date': 'Data',
  'label-width': 'Largura',
  'label-rotate': 'Inclinação',
  'label-size': 'Tamanho',
  'edit-banner': 'Modo edição: toque em um item para incliná-lo (Inclinação), mudar sua largura ou excluí-lo · o «+» de cada página adiciona fotos e textos',
  'uploading': 'Enviando foto…',
  'write-title': 'Escreva na página',
  'write-placeholder': 'Um momento, uma promessa, um eu te amo…',
  'color-ink': 'Tinta',
  'color-pink': 'Rosa',
  'color-gold': 'Dourado',
  'cancel': 'Cancelar',
  'save': 'Salvar',
  'enter': 'Entrar',
  'sticker-title': 'Escolha um sticker',
  'settings-title': 'Ajustes do livro',
  'f-title': 'Título',
  'f-name1': 'Nome 1',
  'f-name2': 'Nome 2',
  'f-date': 'Data em que tudo começou',
  'pwd-title': 'Palavra secreta',
  'pwd-hint': 'Este livro só é editado por quem sabe a palavra secreta. Todos os outros podem vê-lo.',
  'pwd-placeholder': 'Digite a palavra secreta…',
  'err-pwd-wrong': 'Essa não é a palavra secreta. Tente novamente.',
  'err-pwd-changed': 'A palavra não é correta (ou mudou). Digite-a novamente.',
  'err-connection': 'Sem conexão. Tente novamente.',
  'err-photo': 'Não foi possível enviar a foto, tente novamente.',
  'toast-sheet': 'Nova folha adicionada ao final do livro',
  'boot-title': 'Ops… as estrelas se apagaram',
  'boot-body': 'Não foi possível carregar o livro. Verifique sua conexão e tente novamente.',
  'retry': 'Tentar novamente',
  'boot-loading': 'Preparando as estrelas…',
  'default-text': 'Escreva aqui sua memória…',
  'alt-memory': 'Memória',
  'st-heart-pink': 'Coração rosa',
  'st-heart-deep': 'Coração vinho',
  'st-heart-black': 'Coração preto',
  'st-heart-gold': 'Coração dourado',
  'st-heart-white': 'Coração branco',
  'st-heart-outline': 'Corações',
  'st-heart-duo': 'Dupla',
  'st-star-gold': 'Estrela',
  'st-sparkle-pink': 'Brilho rosa',
  'st-sparkle-gold': 'Brilho dourado',
  'auth-welcome': 'Bem-vindos',
  'auth-sub': 'Este livro é privado: entre com a sua conta para abri-lo.',
  'tab-login': 'Entrar',
  'tab-register': 'Criar conta',
  'auth-user': 'Usuário',
  'auth-pass': 'Senha',
  'auth-name': 'Seu nome (como seu par vai ver)',
  'auth-code': 'Código do par (se já tiver um)',
  'auth-login-btn': 'Entrar',
  'auth-register-btn': 'Criar minha conta',
  'err-auth': 'Usuário ou senha incorretos.',
  'err-auth-exists': 'Esse usuário já existe. Escolha outro.',
  'err-auth-code': 'Esse código não existe ou já foi usado.',
  'err-auth-short': 'A senha precisa de pelo menos 6 caracteres.',
  'err-auth-user': 'O usuário precisa de 3 a 20 letras ou números, sem espaços.',
  'err-auth-many': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth-or': 'ou continue com',
  'auth-continue': 'Continuar com',
  'err-oauth': 'Não foi possível conectar com essa conta. Tente de novo.',
  'acct-title': 'Nossa conta',
  'acct-partner-none': 'Ainda sem par vinculado',
  'acct-partner-with': 'Vendo o livro com {name}',
  'acct-invite': 'Código do par',
  'acct-invite-hint': 'Compartilhe este código: seu par digita em Ajustes › Nossa conta (depois de criar a dele) e os dois veem o mesmo livro.',
  'acct-invite-new': 'Gerar outro código',
  'acct-copied': 'Código copiado!',
  'logout': 'Sair da conta',
  'tab-book': 'Livro',
  'tab-games': 'Jogos',
  'tab-settings': 'Ajustes',
  'coins-earned': '+{n} moedas',
  'bought-toast': 'Adesivo comprado! Já está na sua lista de adesivos.',
  'link-banner': 'Vocês dois já têm conta: conectem-se para ver o mesmo livro',
  'ap-title': 'Aparência',
  'ap-bg': 'Fundo',
  'bg-estrellas': 'Estrelas',
  'bg-planetas': 'Planetas',
  'bg-galaxia': 'Universo girando',
  'ap-palette': 'Paleta de cores',
  'pal-rosa': 'Rosa',
  'pal-negro': 'Preto',
  'pal-rojo': 'Vermelho',
  'pal-morado': 'Roxo',
  'pal-azul': 'Azul',
  'pal-menta': 'Menta',
  'pal-atardecer': 'Pôr do sol',
  'ap-note': 'O fundo se move sozinho: vocês só escolhem qual querem.',
  'ap-icon': 'Ícone do app',
  'ap-icon-libro': 'Livro rosa',
  'ap-icon-manos': 'Aperto de mãos',
  'ap-icon-note': 'No celular com o app instalado muda o ícone real; na web muda o favicon. Salve para aplicar.',
  'label-font': 'Tipo de letra',
  'font-cursive': 'Cursiva',
  'font-serif': 'Clássica',
  'font-hand': 'Manuscrita',
  'font-sans': 'Moderna',
  'acct-members': 'Pessoas neste livro',
  'acct-link-title': 'Entrar no livro do meu par',
  'acct-link-ph': 'CÓDIGO',
  'acct-link-btn': 'Entrar',
  'acct-link-ok': 'Pronto! Agora estão no mesmo livro.',
  'acct-link-err': 'Esse código não existe ou o livro está cheio.',
  'acct-group-invite': 'Convidar amigos para o livro (grupo)',
  'oauth-missing': 'Faltou alguma plataforma? A chave dela ainda não está configurada no servidor.',
  'legal-privacy': 'Privacidade',
  'legal-terms': 'Termos',
  'legal-data': 'Apagar dados',
  'tab-people': 'Pessoas',
  'people-title': 'Quem está neste livro',
  'people-you': 'Você',
  'people-total': '{n} pessoas neste livro',
  'chat-title': 'Conversa do livro',
  'chat-ph': 'Escreva uma mensagem…',
  'chat-empty': 'Ainda não há mensagens. Escreva a primeira!',
  'color-free': 'Cor livre',
  'font-mono': 'Mecânica',
  'font-black': 'Pezuda',
  'acct-group-close': 'Fechar grupo (ninguém mais entra)',
  'acct-backup': 'Baixar cópia do livro',
  'st-zorro': 'Raposa',
  'st-unicornio': 'Unicórnio',
  'st-dino': 'Dino',
  'st-pinguino': 'Pinguim',
}

const FR: Record<Key, string> = {
  'lang-title': 'Langue',
  'open-hint': 'Touche le livre pour l’ouvrir',
  'days-pill': '{n} jours ensemble',
  'months-badge': '{n} mois ensemble',
  'since': 'depuis le {fecha}',
  'belongs': 'Ce livre appartient à',
  'prev-page': 'Page précédente',
  'next-page': 'Page suivante',
  't-prev': 'Précédent',
  't-next': 'Suivant',
  'zoom-out-t': 'Réduire le livre',
  'zoom-in-t': 'Agrandir le livre',
  'edit-mode-t': 'Mode édition',
  'new-sheet-t': 'Nouvelle feuille (ajoutée à la fin)',
  'settings-t': 'Réglages',
  'edit-text-t': 'Modifier le texte',
  'delete-t': 'Supprimer',
  'done-t': 'Terminé',
  'page-ind-cover': 'Couverture',
  'page-ind-back': 'Quatrième de couverture',
  'page-ind-sheet': 'Feuille {n} sur {m}',
  'empty-hint': 'Page vide : touche « + » pour ajouter des souvenirs',
  'add-btn-t': 'Ajouter à cette page : texte, photo, sticker ou date',
  'type-text': 'Texte',
  'type-photo': 'Photo',
  'type-sticker': 'Sticker',
  'type-date': 'Date',
  'label-width': 'Largeur',
  'label-rotate': 'Inclinaison',
  'label-size': 'Taille',
  'edit-banner': 'Mode édition : touche un élément pour l’incliner (Inclinaison), changer sa largeur ou le supprimer · le « + » de chaque page ajoute des photos et des textes',
  'uploading': 'Envoi de la photo…',
  'write-title': 'Écris sur la page',
  'write-placeholder': 'Un moment, une promesse, un je t’aime…',
  'color-ink': 'Encre',
  'color-pink': 'Rose',
  'color-gold': 'Doré',
  'cancel': 'Annuler',
  'save': 'Enregistrer',
  'enter': 'Déverrouiller',
  'sticker-title': 'Choisis un sticker',
  'settings-title': 'Réglages du livre',
  'f-title': 'Titre',
  'f-name1': 'Prénom 1',
  'f-name2': 'Prénom 2',
  'f-date': 'Le jour où tout a commencé',
  'pwd-title': 'Mot secret',
  'pwd-hint': 'Ce livre ne peut être modifié que par ceux qui connaissent le mot secret. Tous les autres peuvent le voir.',
  'pwd-placeholder': 'Écris le mot secret…',
  'err-pwd-wrong': 'Ce n’est pas le mot secret. Réessaie.',
  'err-pwd-changed': 'Le mot n’est pas correct (ou il a changé). Écris-le à nouveau.',
  'err-connection': 'Pas de connexion. Réessaie.',
  'err-photo': 'Impossible d’envoyer la photo, réessaie.',
  'toast-sheet': 'Nouvelle feuille ajoutée à la fin du livre',
  'boot-title': 'Oups… les étoiles se sont éteintes',
  'boot-body': 'Impossible de charger le livre. Vérifie ta connexion et réessaie.',
  'retry': 'Réessayer',
  'boot-loading': 'Préparation des étoiles…',
  'default-text': 'Écris ton souvenir ici…',
  'alt-memory': 'Souvenir',
  'st-heart-pink': 'Cœur rose',
  'st-heart-deep': 'Cœur bordeaux',
  'st-heart-black': 'Cœur noir',
  'st-heart-gold': 'Cœur doré',
  'st-heart-white': 'Cœur blanc',
  'st-heart-outline': 'Cœurs',
  'st-heart-duo': 'Duo',
  'st-star-gold': 'Étoile',
  'st-sparkle-pink': 'Éclat rose',
  'st-sparkle-gold': 'Éclat doré',
  'auth-welcome': 'Bienvenue',
  'auth-sub': 'Ce livre est privé : connecte-toi pour l’ouvrir.',
  'tab-login': 'Se connecter',
  'tab-register': 'Créer un compte',
  'auth-user': 'Identifiant',
  'auth-pass': 'Mot de passe',
  'auth-name': 'Ton nom (tel que le verra ton partenaire)',
  'auth-code': 'Code de couple (si tu en as un)',
  'auth-login-btn': 'Se connecter',
  'auth-register-btn': 'Créer mon compte',
  'err-auth': 'Identifiant ou mot de passe incorrect.',
  'err-auth-exists': 'Cet identifiant existe déjà. Choisis-en un autre.',
  'err-auth-code': 'Ce code n’existe pas ou a déjà été utilisé.',
  'err-auth-short': 'Le mot de passe doit avoir au moins 6 caractères.',
  'err-auth-user': 'L’identifiant doit avoir 3 à 20 lettres ou chiffres, sans espaces.',
  'err-auth-many': 'Trop de tentatives. Attends quelques minutes et réessaie.',
  'auth-or': 'ou continuer avec',
  'auth-continue': 'Continuer avec',
  'err-oauth': 'Impossible de se connecter avec ce compte. Réessaie.',
  'acct-title': 'Notre compte',
  'acct-partner-none': 'Pas encore de partenaire lié',
  'acct-partner-with': 'Ce livre est partagé avec {name}',
  'acct-invite': 'Code de couple',
  'acct-invite-hint': 'Partage ce code : ton partenaire l’écrit dans Réglages › Notre compte (après avoir créé le sien) et vous verrez le même livre.',
  'acct-invite-new': 'Générer un autre code',
  'acct-copied': 'Code copié !',
  'logout': 'Se déconnecter',
  'tab-book': 'Livre',
  'tab-games': 'Jeux',
  'tab-settings': 'Réglages',
  'coins-earned': '+{n} pièces',
  'bought-toast': 'Sticker acheté ! Il est dans votre liste de stickers.',
  'link-banner': 'Vous avez tous les deux un compte : connectez-vous pour voir le même livre',
  'ap-title': 'Apparence',
  'ap-bg': 'Fond',
  'bg-estrellas': 'Étoiles',
  'bg-planetas': 'Planètes',
  'bg-galaxia': 'Univers qui tourne',
  'ap-palette': 'Palette de couleurs',
  'pal-rosa': 'Rose',
  'pal-negro': 'Noir',
  'pal-rojo': 'Rouge',
  'pal-morado': 'Violet',
  'pal-azul': 'Bleu',
  'pal-menta': 'Menthe',
  'pal-atardecer': 'Couchant',
  'ap-note': 'Le fond s’anime tout seul : vous choisissez juste lequel.',
  'ap-icon': 'Icône de l’app',
  'ap-icon-libro': 'Livre rose',
  'ap-icon-manos': 'Poignée de main',
  'ap-icon-note': 'Sur l’appli installée, l’icône réelle du téléphone change ; sur le web, c’est la favicon. Enregistrez pour appliquer.',
  'label-font': 'Police',
  'font-cursive': 'Cursive',
  'font-serif': 'Classique',
  'font-hand': 'Manuscrite',
  'font-sans': 'Moderne',
  'acct-members': 'Personnes dans ce livre',
  'acct-link-title': 'Rejoindre le livre de mon partenaire',
  'acct-link-ph': 'CODE',
  'acct-link-btn': 'Rejoindre',
  'acct-link-ok': 'C’est fait ! Vous êtes dans le même livre.',
  'acct-link-err': 'Ce code n’existe pas ou le livre est plein.',
  'acct-group-invite': 'Inviter des amis au livre (groupe)',
  'oauth-missing': 'Une plateforme manque ? Sa clé n’est pas encore configurée sur le serveur.',
  'legal-privacy': 'Confidentialité',
  'legal-terms': 'Conditions',
  'legal-data': 'Supprimer données',
  'tab-people': 'Personnes',
  'people-title': 'Qui est dans ce livre',
  'people-you': 'Vous',
  'people-total': '{n} personnes dans ce livre',
  'chat-title': 'Discussion du livre',
  'chat-ph': 'Écris un message…',
  'chat-empty': 'Pas encore de messages. Écris le premier !',
  'color-free': 'Couleur libre',
  'font-mono': 'Mécanique',
  'font-black': 'Costaud',
  'acct-group-close': 'Fermer le groupe (plus personne ne peut entrer)',
  'acct-backup': 'Télécharger une copie du livre',
  'st-zorro': 'Renard',
  'st-unicornio': 'Licorn',
  'st-dino': 'Dino',
  'st-pinguino': 'Pingouin',
}

const IT: Record<Key, string> = {
  'lang-title': 'Lingua',
  'open-hint': 'Tocca il libro per aprirlo',
  'days-pill': '{n} giorni insieme',
  'months-badge': '{n} mesi insieme',
  'since': 'dal {fecha}',
  'belongs': 'Questo libro appartiene a',
  'prev-page': 'Pagina precedente',
  'next-page': 'Pagina successiva',
  't-prev': 'Precedente',
  't-next': 'Successiva',
  'zoom-out-t': 'Ridurre il libro',
  'zoom-in-t': 'Ingrandire il libro',
  'edit-mode-t': 'Modalità modifica',
  'new-sheet-t': 'Nuovo foglio (aggiunto alla fine)',
  'settings-t': 'Impostazioni',
  'edit-text-t': 'Modifica testo',
  'delete-t': 'Elimina',
  'done-t': 'Fatto',
  'page-ind-cover': 'Copertina',
  'page-ind-back': 'Quarta di copertina',
  'page-ind-sheet': 'Foglio {n} di {m}',
  'empty-hint': 'Pagina vuota: tocca «+» per aggiungere ricordi',
  'add-btn-t': 'Aggiungi a questa pagina: testo, foto, sticker o data',
  'type-text': 'Testo',
  'type-photo': 'Foto',
  'type-sticker': 'Sticker',
  'type-date': 'Data',
  'label-width': 'Larghezza',
  'label-rotate': 'Inclinazione',
  'label-size': 'Dimensione',
  'edit-banner': 'Modalità modifica: tocca un elemento per inclinarlo (Inclinazione), cambiarne la larghezza o eliminarlo · il «+» di ogni pagina aggiunge foto e testi',
  'uploading': 'Caricamento foto…',
  'write-title': 'Scrivi sulla pagina',
  'write-placeholder': 'Un momento, una promessa, un ti voglio bene…',
  'color-ink': 'Inchiostro',
  'color-pink': 'Rosa',
  'color-gold': 'Oro',
  'cancel': 'Annulla',
  'save': 'Salva',
  'enter': 'Sblocca',
  'sticker-title': 'Scegli uno sticker',
  'settings-title': 'Impostazioni del libro',
  'f-title': 'Titolo',
  'f-name1': 'Nome 1',
  'f-name2': 'Nome 2',
  'f-date': 'Il giorno in cui è iniziato tutto',
  'pwd-title': 'Parola segreta',
  'pwd-hint': 'Questo libro può essere modificato solo da chi conosce la parola segreta. Tutti gli altri possono vederlo.',
  'pwd-placeholder': 'Scrivi la parola segreta…',
  'err-pwd-wrong': 'Non è la parola segreta. Riprova.',
  'err-pwd-changed': 'La parola non è corretta (o è cambiata). Riscrivila.',
  'err-connection': 'Nessuna connessione. Riprova.',
  'err-photo': 'Impossibile caricare la foto, riprova.',
  'toast-sheet': 'Nuovo foglio aggiunto alla fine del libro',
  'boot-title': 'Ops… le stelle si sono spente',
  'boot-body': 'Non abbiamo potuto caricare il libro. Controlla la connessione e riprova.',
  'retry': 'Riprova',
  'boot-loading': 'Preparando le stelle…',
  'default-text': 'Scrivi qui il tuo ricordo…',
  'alt-memory': 'Ricordo',
  'st-heart-pink': 'Cuore rosa',
  'st-heart-deep': 'Cuore bordeaux',
  'st-heart-black': 'Cuore nero',
  'st-heart-gold': 'Cuore dorato',
  'st-heart-white': 'Cuore bianco',
  'st-heart-outline': 'Cuori',
  'st-heart-duo': 'Duo',
  'st-star-gold': 'Stella',
  'st-sparkle-pink': 'Scintilla rosa',
  'st-sparkle-gold': 'Scintilla dorata',
  'auth-welcome': 'Benvenuti',
  'auth-sub': 'Questo libro è privato: accedi con il tuo account per aprirlo.',
  'tab-login': 'Accedi',
  'tab-register': 'Crea account',
  'auth-user': 'Nome utente',
  'auth-pass': 'Password',
  'auth-name': 'Il tuo nome (come ti vedrà il partner)',
  'auth-code': 'Codice di coppia (se ne hai uno)',
  'auth-login-btn': 'Accedi',
  'auth-register-btn': 'Crea il mio account',
  'err-auth': 'Nome utente o password errati.',
  'err-auth-exists': 'Questo nome utente esiste già. Scegline un altro.',
  'err-auth-code': 'Questo codice non esiste o è già stato usato.',
  'err-auth-short': 'La password deve avere almeno 6 caratteri.',
  'err-auth-user': 'Il nome utente deve avere da 3 a 20 lettere o numeri, senza spazi.',
  'err-auth-many': 'Troppi tentativi. Attendi qualche minuto e riprova.',
  'auth-or': 'oppure continua con',
  'auth-continue': 'Continua con',
  'err-oauth': 'Impossibile connettersi a questo account. Riprova.',
  'acct-title': 'Il nostro account',
  'acct-partner-none': 'Ancora nessun partner collegato',
  'acct-partner-with': 'Stai guardando il libro con {name}',
  'acct-invite': 'Codice di coppia',
  'acct-invite-hint': 'Condividi questo codice: il partner lo scrive in Impostazioni › Il nostro account (dopo aver creato il suo) e entrambi vedrete lo stesso libro.',
  'acct-invite-new': 'Genera un altro codice',
  'acct-copied': 'Codice copiato!',
  'logout': 'Esci dall’account',
  'tab-book': 'Libro',
  'tab-games': 'Giochi',
  'tab-settings': 'Impostazioni',
  'coins-earned': '+{n} monete',
  'bought-toast': 'Sticker comprato! Ora è nella tua lista di sticker.',
  'link-banner': 'Avete entrambi un account: collegatevi per vedere lo stesso libro',
  'ap-title': 'Aspetto',
  'ap-bg': 'Sfondo',
  'bg-estrellas': 'Stelle',
  'bg-planetas': 'Pianeti',
  'bg-galaxia': 'Universo che gira',
  'ap-palette': 'Tavolozza dei colori',
  'pal-rosa': 'Rosa',
  'pal-negro': 'Nero',
  'pal-rojo': 'Rosso',
  'pal-morado': 'Viola',
  'pal-azul': 'Blu',
  'pal-menta': 'Menta',
  'pal-atardecer': 'Tramonto',
  'ap-note': 'Lo sfondo si anima da solo: voi scegliete solo quale.',
  'ap-icon': 'Icona dell’app',
  'ap-icon-libro': 'Libro rosa',
  'ap-icon-manos': 'Stretta di mano',
  'ap-icon-note': 'Nell’app del telefono cambia l’icona vera; sul web cambia la favicon. Salva per applicare.',
  'label-font': 'Carattere',
  'font-cursive': 'Corsivo',
  'font-serif': 'Classico',
  'font-hand': 'Manoscritto',
  'font-sans': 'Moderno',
  'acct-members': 'Persone in questo libro',
  'acct-link-title': 'Unisciti al libro del partner',
  'acct-link-ph': 'CODICE',
  'acct-link-btn': 'Unisciti',
  'acct-link-ok': 'Fatto! Ora siete nello stesso libro.',
  'acct-link-err': 'Quel codice non esiste o il libro è pieno.',
  'acct-group-invite': 'Invita amici nel libro (gruppo)',
  'oauth-missing': 'Manca una piattaforma? La sua chiave non è ancora configurata sul server.',
  'legal-privacy': 'Privacy',
  'legal-terms': 'Termini',
  'legal-data': 'Cancella dati',
  'tab-people': 'Persone',
  'people-title': 'Chi è in questo libro',
  'people-you': 'Tu',
  'people-total': '{n} persone in questo libro',
  'chat-title': 'Conversazione del libro',
  'chat-ph': 'Scrivi un messaggio…',
  'chat-empty': 'Ancora nessun messaggio. Scrivi il primo!',
  'color-free': 'Colore libero',
  'font-mono': 'Meccanica',
  'font-black': 'Robusta',
  'acct-group-close': 'Chiudi gruppo (nessun altro può entrare)',
  'acct-backup': 'Scarica copia del libro',
  'st-zorro': 'Volpe',
  'st-unicornio': 'Unicorno',
  'st-dino': 'Dino',
  'st-pinguino': 'Pinguino',
}

const DE: Record<Key, string> = {
  'lang-title': 'Sprache',
  'open-hint': 'Berühre das Buch, um es zu öffnen',
  'days-pill': '{n} Tage zusammen',
  'months-badge': '{n} Monate zusammen',
  'since': 'seit dem {fecha}',
  'belongs': 'Dieses Buch gehört',
  'prev-page': 'Vorherige Seite',
  'next-page': 'Nächste Seite',
  't-prev': 'Zurück',
  't-next': 'Weiter',
  'zoom-out-t': 'Buch kleiner machen',
  'zoom-in-t': 'Buch größer machen',
  'edit-mode-t': 'Bearbeitungsmodus',
  'new-sheet-t': 'Neues Blatt (wird am Ende hinzugefügt)',
  'settings-t': 'Einstellungen',
  'edit-text-t': 'Text bearbeiten',
  'delete-t': 'Löschen',
  'done-t': 'Fertig',
  'page-ind-cover': 'Titelseite',
  'page-ind-back': 'Rückseite',
  'page-ind-sheet': 'Blatt {n} von {m}',
  'empty-hint': 'Leere Seite: tippe auf «+», um Erinnerungen hinzuzufügen',
  'add-btn-t': 'Zu dieser Seite hinzufügen: Text, Foto, Sticker oder Datum',
  'type-text': 'Text',
  'type-photo': 'Foto',
  'type-sticker': 'Sticker',
  'type-date': 'Datum',
  'label-width': 'Breite',
  'label-rotate': 'Neigung',
  'label-size': 'Größe',
  'edit-banner': 'Bearbeitungsmodus: tippe auf ein Element, um es zu neigen (Neigung), die Breite zu ändern oder es zu löschen · das «+» auf jeder Seite fügt Fotos und Texte hinzu',
  'uploading': 'Foto wird hochgeladen…',
  'write-title': 'Schreibe auf die Seite',
  'write-placeholder': 'Ein Moment, ein Versprechen, ein Ich-liebe-dich…',
  'color-ink': 'Tinte',
  'color-pink': 'Rosa',
  'color-gold': 'Gold',
  'cancel': 'Abbrechen',
  'save': 'Speichern',
  'enter': 'Entsperren',
  'sticker-title': 'Wähle einen Sticker',
  'settings-title': 'Bucheinstellungen',
  'f-title': 'Titel',
  'f-name1': 'Name 1',
  'f-name2': 'Name 2',
  'f-date': 'Der Tag, an dem alles begann',
  'pwd-title': 'Geheimwort',
  'pwd-hint': 'Dieses Buch können nur Personen bearbeiten, die das Geheimwort kennen. Alle anderen können es ansehen.',
  'pwd-placeholder': 'Geheimwort eingeben…',
  'err-pwd-wrong': 'Das ist nicht das Geheimwort. Versuche es erneut.',
  'err-pwd-changed': 'Das Wort ist nicht korrekt (oder es hat sich geändert). Schreibe es erneut.',
  'err-connection': 'Keine Verbindung. Versuche es erneut.',
  'err-photo': 'Das Foto konnte nicht hochgeladen werden, versuche es erneut.',
  'toast-sheet': 'Neues Blatt am Ende des Buchs hinzugefügt',
  'boot-title': 'Ups… die Sterne sind ausgegangen',
  'boot-body': 'Das Buch konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.',
  'retry': 'Erneut versuchen',
  'boot-loading': 'Sterne werden vorbereitet…',
  'default-text': 'Schreibe hier deine Erinnerung…',
  'alt-memory': 'Erinnerung',
  'st-heart-pink': 'Rosa Herz',
  'st-heart-deep': 'Bordeauxrotes Herz',
  'st-heart-black': 'Schwarzes Herz',
  'st-heart-gold': 'Goldenes Herz',
  'st-heart-white': 'Weißes Herz',
  'st-heart-outline': 'Herzen',
  'st-heart-duo': 'Duett',
  'st-star-gold': 'Stern',
  'st-sparkle-pink': 'Rosa Funkeln',
  'st-sparkle-gold': 'Goldenes Funkeln',
  'auth-welcome': 'Willkommen',
  'auth-sub': 'Dieses Buch ist privat: Melde dich an, um es zu öffnen.',
  'tab-login': 'Anmelden',
  'tab-register': 'Konto erstellen',
  'auth-user': 'Benutzername',
  'auth-pass': 'Passwort',
  'auth-name': 'Dein Name (so sieht dich dein Schatz)',
  'auth-code': 'Paar-Code (falls du einen hast)',
  'auth-login-btn': 'Anmelden',
  'auth-register-btn': 'Mein Konto erstellen',
  'err-auth': 'Benutzername oder Passwort falsch.',
  'err-auth-exists': 'Dieser Benutzername existiert schon. Wähle einen anderen.',
  'err-auth-code': 'Dieser Code existiert nicht oder wurde schon benutzt.',
  'err-auth-short': 'Das Passwort braucht mindestens 6 Zeichen.',
  'err-auth-user': 'Der Benutzername braucht 3–20 Buchstaben oder Zahlen, ohne Leerzeichen.',
  'err-auth-many': 'Zu viele Versuche. Warte ein paar Minuten und versuche es erneut.',
  'auth-or': 'oder weiter mit',
  'auth-continue': 'Weiter mit',
  'err-oauth': 'Verbindung mit diesem Konto nicht möglich. Versuche es erneut.',
  'acct-title': 'Unser Konto',
  'acct-partner-none': 'Noch ohne verknüpften Schatz',
  'acct-partner-with': 'Dieses Buch zusammen mit {name}',
  'acct-invite': 'Paar-Code',
  'acct-invite-hint': 'Teile diesen Code: dein Schatz schreibt ihn unter Einstellungen › Unser Konto (nachdem er seins erstellt hat), dann seht ihr beide dasselbe Buch.',
  'acct-invite-new': 'Anderen Code erzeugen',
  'acct-copied': 'Code kopiert!',
  'logout': 'Abmelden',
  'tab-book': 'Buch',
  'tab-games': 'Spiele',
  'tab-settings': 'Einstellungen',
  'coins-earned': '+{n} Münzen',
  'bought-toast': 'Sticker gekauft! Er ist jetzt in deiner Sticker-Liste.',
  'link-banner': 'Ihr habt beide ein Konto: verbindet euch, um dasselbe Buch zu sehen',
  'ap-title': 'Aussehen',
  'ap-bg': 'Hintergrund',
  'bg-estrellas': 'Sterne',
  'bg-planetas': 'Planeten',
  'bg-galaxia': 'Drehendes Universum',
  'ap-palette': 'Farbpalette',
  'pal-rosa': 'Rosa',
  'pal-negro': 'Schwarz',
  'pal-rojo': 'Rot',
  'pal-morado': 'Lila',
  'pal-azul': 'Blau',
  'pal-menta': 'Mint',
  'pal-atardecer': 'Abendrot',
  'ap-note': 'Der Hintergrund bewegt sich von allein: ihr wählt nur aus, welchen.',
  'ap-icon': 'App-Symbol',
  'ap-icon-libro': 'Rosa Buch',
  'ap-icon-manos': 'Händedruck',
  'ap-icon-note': 'In der installierten Handy-App ändert sich das echte Symbol; im Web das Favicon. Speichern zum Anwenden.',
  'label-font': 'Schrift',
  'font-cursive': 'Schreibschrift',
  'font-serif': 'Klassisch',
  'font-hand': 'Handschrift',
  'font-sans': 'Modern',
  'acct-members': 'Personen in diesem Buch',
  'acct-link-title': 'Dem Buch meines Partners beitreten',
  'acct-link-ph': 'CODE',
  'acct-link-btn': 'Beitreten',
  'acct-link-ok': 'Fertig! Ihr seid jetzt im selben Buch.',
  'acct-link-err': 'Dieser Code existiert nicht oder das Buch ist voll.',
  'acct-group-invite': 'Freunde ins Buch einladen (Gruppe)',
  'oauth-missing': 'Fehlt eine Plattform? Ihr Schlüssel ist auf dem Server noch nicht konfiguriert.',
  'legal-privacy': 'Datenschutz',
  'legal-terms': 'Nutzungsbedingungen',
  'legal-data': 'Daten löschen',
  'tab-people': 'Personen',
  'people-title': 'Wer ist in diesem Buch',
  'people-you': 'Du',
  'people-total': '{n} Personen in diesem Buch',
  'chat-title': 'Buch-Chat',
  'chat-ph': 'Schreibe eine Nachricht…',
  'chat-empty': 'Noch keine Nachrichten. Schreib die erste!',
  'color-free': 'Freie Farbe',
  'font-mono': 'Schreibmaschine',
  'font-black': 'Dicke Schrift',
  'acct-group-close': 'Gruppe schließen (keiner kommt mehr rein)',
  'acct-backup': 'Buch-Kopie herunterladen',
  'st-zorro': 'Fuchs',
  'st-unicornio': 'Einhorn',
  'st-dino': 'Dino',
  'st-pinguino': 'Pinguin',
}

const TEXTOS: Record<Lang, Record<Key, string>> = { es: ES, en: EN, pt: PT, fr: FR, it: IT, de: DE }

/* El idioma activo vive fuera de React (los componentes lo leen al renderizar);
   el cambio avisa a la app con un «tick» para que todo se vuelva a dibujar. */
let LANG: Lang = 'es'
const langListeners = new Set<() => void>()

function t(key: Key, vars?: Record<string, string | number>): string {
  let s: string = (TEXTOS[LANG] ?? ES)[key] ?? ES[key]
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  }
  return s
}

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('libro-idioma') as Lang | null
    if (saved && TEXTOS[saved]) return saved
  } catch {
    /* sin localStorage: seguimos con la detección del navegador */
  }
  if (typeof navigator !== 'undefined') {
    const pref = (navigator.language || 'es').slice(0, 2).toLowerCase() as Lang
    if (TEXTOS[pref]) return pref
  }
  return 'es'
}

/* Fechas en el idioma activo: «14 de marzo de 2025» / «March 14, 2025»… */
function fmtDate(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString(LOCALES[LANG], { day: 'numeric', month: 'long', year: 'numeric' })
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. ICONOS (SVG de los botones)
   ═══════════════════════════════════════════════════════════════════════════ */

export const Heart = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
)

const ChevronLeft = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
  </svg>
)

const ChevronRight = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
  </svg>
)

const Pencil = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
)

const Plus = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
  </svg>
)

const Gear = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19.14 12.94a7.07 7.07 0 000-1.88l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.61-.22l-2.39.96a7.03 7.03 0 00-1.62-.94l-.36-2.54a.5.5 0 00-.5-.42h-3.84a.5.5 0 00-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 00-.61.22L2.65 8.84a.5.5 0 00.12.64l2.03 1.58a7.07 7.07 0 000 1.88L2.77 14.52a.5.5 0 00-.12.64l1.92 3.32c.13.23.41.32.61.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.2.1.48.01.61-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z" />
  </svg>
)

const ZoomOut = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM7 9h5v1H7z" />
  </svg>
)

const ZoomIn = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2V7z" />
  </svg>
)

const Trash = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M6 19c0 1.1.9 2 2 2h8a2 2 0 002-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
  </svg>
)

const Close = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
  </svg>
)

const ImageIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
  </svg>
)

const Calendar = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM5 8V6h14v2H5z" />
  </svg>
)

const Globe = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.7 2.6 4.1 5.6 4.1 9S14.7 18.4 12 21c-2.7-2.6-4.1-5.6-4.1-9S9.3 5.6 12 3z" />
  </svg>
)

/* ═══════════════════════════════════════════════════════════════════════════
   3. STICKERS — los dibujos que puedes pegar en las páginas.
   Para agregar uno nuevo: crea una función svg() aquí y añade una línea
   al objeto STICKERS con su nombre; aparecerá solo en el selector.
   ═══════════════════════════════════════════════════════════════════════════ */

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'

function heart(fill: string, key?: string) {
  return (
    <svg key={key} viewBox="0 0 24 24" fill={fill}>
      <path d={HEART_PATH} />
    </svg>
  )
}

function outlineHeart() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <path d={HEART_PATH} stroke="#ff4f8b" strokeWidth={1.6} />
      <path d={HEART_PATH} stroke="#ffd166" strokeWidth={0.9} fill="none" transform="translate(9.5 7.5) scale(0.42)" />
    </svg>
  )
}

function duo() {
  return (
    <svg viewBox="0 0 24 24">
      {heart('#ff4f8b', 'a')}
      <g transform="translate(8.6 6.4) scale(0.55)">{heart('#ffd166', 'b')}</g>
    </svg>
  )
}

function star(fill: string) {
  return (
    <svg viewBox="0 0 24 24" fill={fill}>
      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
    </svg>
  )
}

function sparkle(fill: string) {
  return (
    <svg viewBox="0 0 24 24" fill={fill}>
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
      <circle cx="19" cy="5" r="1.4" />
      <circle cx="5" cy="19" r="1.1" />
    </svg>
  )
}

/* ---------- Mascotas originales (sin copyright) ----------
   Caritas planas y tiernas dibujadas con SVG, para la tienda de stickers. */
function mascota(node: ReactNode): { label: Key; node: ReactNode } {
  return { label: 'type-sticker', node }
}

const FACE_STROKE = '#2d1b2e'

function gatoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M15 24 L11 8 L27 16 Z" fill="#9b8aa0" />
      <path d="M49 24 L53 8 L37 16 Z" fill="#9b8aa0" />
      <circle cx="32" cy="37" r="20" fill="#b3a1c2" />
      <circle cx="25" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="34" r="2.7" fill={FACE_STROKE} />
      <path d="M31 37 h2 l-1 2.4 Z" fill="#ff7fa8" />
      <path d="M28 43 Q32 46.5 36 43" stroke={FACE_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function ranaSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <circle cx="22" cy="18" r="8" fill="#5cc98a" />
      <circle cx="42" cy="18" r="8" fill="#5cc98a" />
      <circle cx="22" cy="18" r="3.2" fill={FACE_STROKE} />
      <circle cx="42" cy="18" r="3.2" fill={FACE_STROKE} />
      <circle cx="32" cy="40" r="20" fill="#7fe0a5" />
      <circle cx="25" cy="37" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="37" r="2.7" fill={FACE_STROKE} />
      <path d="M25 45 Q32 50 39 45" stroke={FACE_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function patoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <circle cx="32" cy="36" r="20" fill="#ffd94f" />
      <ellipse cx="40" cy="42" rx="9" ry="5" fill="#ff9d3b" />
      <circle cx="25" cy="31" r="2.7" fill={FACE_STROKE} />
      <circle cx="37" cy="31" r="2.7" fill={FACE_STROKE} />
      <path d="M22 20 Q27 15 31 20" stroke="#e6b32c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function conejoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <ellipse cx="24" cy="14" rx="5.5" ry="12" fill="#f6eef2" />
      <ellipse cx="40" cy="14" rx="5.5" ry="12" fill="#f6eef2" />
      <ellipse cx="24" cy="15" rx="2.6" ry="8" fill="#ff9fbf" />
      <ellipse cx="40" cy="15" rx="2.6" ry="8" fill="#ff9fbf" />
      <circle cx="32" cy="38" r="19" fill="#f6eef2" />
      <circle cx="25" cy="35" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="35" r="2.7" fill={FACE_STROKE} />
      <path d="M29 45 Q32 48.5 35 45" stroke={FACE_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function osoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <circle cx="17" cy="18" r="8" fill="#a9744f" />
      <circle cx="47" cy="18" r="8" fill="#a9744f" />
      <circle cx="17" cy="18" r="4" fill="#d9a877" />
      <circle cx="47" cy="18" r="4" fill="#d9a877" />
      <circle cx="32" cy="38" r="20" fill="#c78d5f" />
      <circle cx="25" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="34" r="2.7" fill={FACE_STROKE} />
      <ellipse cx="32" cy="44" rx="6.5" ry="5" fill="#a9744f" />
    </svg>
  )
}

function cerdoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M14 24 Q11 13 20 17" stroke="#f3a7bb" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="37" r="20" fill="#ffb3c8" />
      <circle cx="25" cy="33" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="33" r="2.7" fill={FACE_STROKE} />
      <ellipse cx="32" cy="43" rx="8" ry="5.6" fill="#e88aa8" />
      <circle cx="29" cy="43" r="1.6" fill={FACE_STROKE} />
      <circle cx="35" cy="43" r="1.6" fill={FACE_STROKE} />
    </svg>
  )
}

function pandaSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <circle cx="17" cy="17" r="8.5" fill="#2b2b31" />
      <circle cx="47" cy="17" r="8.5" fill="#2b2b31" />
      <circle cx="32" cy="37" r="20" fill="#f7f5f2" />
      <ellipse cx="24" cy="33" rx="6" ry="7" fill="#2b2b31" transform="rotate(-12 24 33)" />
      <ellipse cx="40" cy="33" rx="6" ry="7" fill="#2b2b31" transform="rotate(12 40 33)" />
      <circle cx="24.5" cy="34" r="2.2" fill="#fff" />
      <circle cx="39.5" cy="34" r="2.2" fill="#fff" />
      <ellipse cx="32" cy="44" rx="5.5" ry="4.4" fill="#2b2b31" />
    </svg>
  )
}

function koalaSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <circle cx="13" cy="24" r="10" fill="#8fa0a8" />
      <circle cx="51" cy="24" r="10" fill="#8fa0a8" />
      <circle cx="13" cy="24" r="5" fill="#d8b8c8" />
      <circle cx="51" cy="24" r="5" fill="#d8b8c8" />
      <circle cx="32" cy="37" r="18" fill="#a7b6bd" />
      <ellipse cx="24" cy="32" rx="5.5" ry="6" fill="#2d1b2e" />
      <ellipse cx="40" cy="32" rx="5.5" ry="6" fill="#2d1b2e" />
      <ellipse cx="32" cy="43" rx="6" ry="4.8" fill="#3a2533" />
    </svg>
  )
}

function fantasmaSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M32 8 a17 17 0 0 1 17 17 v22 q-4.5 -4 -8.5 0 q-4 -4 -8.5 0 q-4.5 -4 -8.5 0 q-4.2 -4 -8.5 0 v-22 a17 17 0 0 1 17 -17 Z" fill="#f3eff6" />
      <circle cx="26" cy="28" r="3" fill={FACE_STROKE} />
      <circle cx="38" cy="28" r="3" fill={FACE_STROKE} />
      <ellipse cx="32" cy="36" rx="4" ry="3" fill="#ff9fbf" />
    </svg>
  )
}

function robotSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M32 6 v6" stroke="#9aa7d0" strokeWidth="2.6" />
      <circle cx="32" cy="6" r="3" fill="#ff6f9d" />
      <rect x="12" y="14" width="40" height="34" rx="8" fill="#b9c2e0" />
      <rect x="18" y="22" width="28" height="12" rx="6" fill="#20263e" />
      <circle cx="26" cy="28" r="3.2" fill="#7fe0ff" />
      <circle cx="38" cy="28" r="3.2" fill="#7fe0ff" />
      <path d="M25 40 h14" stroke="#20263e" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

function ovniSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M18 34 a14 9 0 0 1 28 0 Z" fill="#bfe3ff" />
      <ellipse cx="32" cy="36" rx="24" ry="8" fill="#c6d2ec" />
      <ellipse cx="32" cy="39" rx="24" ry="8" fill="#a9b6d8" />
      <circle cx="16" cy="37" r="2.2" fill="#ffd166" />
      <circle cx="27" cy="40" r="2.2" fill="#ffd166" />
      <circle cx="38" cy="40" r="2.2" fill="#ffd166" />
      <circle cx="48" cy="37" r="2.2" fill="#ffd166" />
      <path d="M24 48 L20 60 M40 48 L44 60 M32 49 v12" stroke="#ffe9a8" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  )
}

/* Mascotas nuevas (también sin copyright) */
function zorroSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M14 26 L10 9 L27 18 Z" fill="#e8743b" />
      <path d="M50 26 L54 9 L37 18 Z" fill="#e8743b" />
      <path d="M16 24 L13 13 L24 19 Z" fill="#f6eef2" />
      <path d="M48 24 L51 13 L40 19 Z" fill="#f6eef2" />
      <circle cx="32" cy="38" r="20" fill="#f08a4b" />
      <path d="M32 38 Q26 38 26 44 Q26 49 32 49 Q38 49 38 44 Q38 38 32 38 Z" fill="#f6eef2" />
      <circle cx="25" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="32" cy="43" r="2" fill={FACE_STROKE} />
    </svg>
  )
}

function unicornioSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M32 8 L36 22 L28 22 Z" fill="#ffd166" />
      <circle cx="32" cy="38" r="20" fill="#f6f0fa" />
      <path d="M14 26 Q10 18 18 16" stroke="#d8b8e8" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="25" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="39" cy="34" r="2.7" fill={FACE_STROKE} />
      <circle cx="27.5" cy="41" r="2.2" fill="#ff9fbf" />
      <circle cx="36.5" cy="41" r="2.2" fill="#ff9fbf" />
      <path d="M30 46 Q32 48 34 46" stroke={FACE_STROKE} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function dinoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <path d="M20 30 Q14 24 16 14" stroke="#3aa864" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="40" r="19" fill="#5cc98a" />
      <path d="M40 26 Q50 22 52 28 Q54 33 46 33" fill="#3aa864" />
      <path d="M22 22 L26 27 L18 28 Z" fill="#3aa864" />
      <path d="M30 18 L34 23 L26 24 Z" fill="#3aa864" />
      <circle cx="27" cy="36" r="2.7" fill={FACE_STROKE} />
      <circle cx="37" cy="36" r="2.7" fill={FACE_STROKE} />
      <path d="M28 44 Q32 47 36 44" stroke={FACE_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function pinguinoSvg() {
  return (
    <svg viewBox="0 0 64 64">
      <ellipse cx="32" cy="38" rx="17" ry="20" fill="#2b2b31" />
      <ellipse cx="32" cy="42" rx="11" ry="14" fill="#f7f5f2" />
      <circle cx="26" cy="30" r="2.7" fill={FACE_STROKE} />
      <circle cx="38" cy="30" r="2.7" fill={FACE_STROKE} />
      <path d="M28 34 L36 34 L32 40 Z" fill="#ff9d3b" />
      <path d="M22 50 L18 58 M42 50 L46 58" stroke="#ff9d3b" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  )
}

const STICKERS: Record<string, { label: Key; node: React.ReactNode }> = {
  'heart-pink': { label: 'st-heart-pink', node: heart('#ff4f8b') },
  'heart-deep': { label: 'st-heart-deep', node: heart('#c22b62') },
  'heart-black': { label: 'st-heart-black', node: heart('#1c0a12') },
  'heart-gold': { label: 'st-heart-gold', node: heart('#ffd166') },
  'heart-white': { label: 'st-heart-white', node: heart('#fff5f8') },
  'heart-outline': { label: 'st-heart-outline', node: outlineHeart() },
  'heart-duo': { label: 'st-heart-duo', node: duo() },
  'star-gold': { label: 'st-star-gold', node: star('#ffd166') },
  'sparkle-pink': { label: 'st-sparkle-pink', node: sparkle('#ff87b0') },
  'sparkle-gold': { label: 'st-sparkle-gold', node: sparkle('#ffd166') },
  /* Mascotas originales (sin copyright) — se compran en la tienda con monedas */
  gato: mascota(gatoSvg()),
  rana: mascota(ranaSvg()),
  pato: mascota(patoSvg()),
  conejo: mascota(conejoSvg()),
  oso: mascota(osoSvg()),
  cerdo: mascota(cerdoSvg()),
  panda: mascota(pandaSvg()),
  koala: mascota(koalaSvg()),
  fantasma: mascota(fantasmaSvg()),
  robot: mascota(robotSvg()),
  ovni: mascota(ovniSvg()),
  zorro: mascota(zorroSvg()),
  unicornio: mascota(unicornioSvg()),
  dino: mascota(dinoSvg()),
  pinguino: mascota(pinguinoSvg()),
}

function StickerArt({ id }: { id: string }) {
  const s = STICKERS[id] ?? STICKERS['heart-pink']
  return <div className="sticker-art">{s.node}</div>
}

/* Mascotas de la tienda: id = precio (el mismo catálogo que guarda el servidor) */
const MASCOT_COST: Record<string, number> = {
  gato: 120, rana: 120, pato: 120,
  conejo: 180, oso: 180, cerdo: 180,
  panda: 250, koala: 250,
  fantasma: 300, robot: 300, ovni: 400,
  zorro: 250, unicornio: 400, dino: 300, pinguino: 180,
}
const MASCOT_IDS = Object.keys(MASCOT_COST)
const SHOP_ITEMS: ShopItem[] = Object.entries(MASCOT_COST).map(([id, cost]) => ({ id, cost, stickerId: id }))

/* Paletas y fondos que ofrece Ajustes (los colores reales viven en el CSS,
   para que cambiar de paleta sea instantáneo y sin recargar) */
const PAL_CHOICES: [string, string, string][] = [
  ['rosa', '#ff4f8b', '#ff87b0'],
  ['negro', '#9a9aa8', '#26262c'],
  ['rojo', '#e23b3b', '#ff8a5a'],
  ['morado', '#8b5cf6', '#d46fd4'],
  ['azul', '#3b82f6', '#67d4ff'],
  ['menta', '#34c98e', '#a9f0d4'],
  ['atardecer', '#ff9d3b', '#ff5f6d'],
]
const BG_CHOICES: [string, Key, string][] = [
  ['estrellas', 'bg-estrellas', 'bg-chip-stars'],
  ['planetas', 'bg-planetas', 'bg-chip-planets'],
  ['galaxia', 'bg-galaxia', 'bg-chip-galaxy'],
]

/* ═══════════════════════════════════════════════════════════════════
   Icono de la app (como WhatsApp: se puede cambiar cuando quieran).
   Dos diseños: 'libro' (el libro rosa con corazón) y 'manos'
   (el apretón de manos). En el celular con la app instalada cambia
   el icono REAL del lanzador (plugin nativo); en la web cambia el
   favicon y el icono de instalación. Guardado en los ajustes del
   servidor + localStorage para que la pantalla de carga lo muestre.
   ═══════════════════════════════════════════════════════════════════ */
type IconTheme = 'libro' | 'manos'

function iconFile(id: IconTheme, size: 192 | 512 = 192): string {
  return id === 'manos' ? `/icons/icon-manos-${size}.png` : `/icons/icon-${size}.png`
}

function localIcon(): IconTheme {
  try {
    return localStorage.getItem('nh-icon-theme') === 'manos' ? 'manos' : 'libro'
  } catch {
    return 'libro'
  }
}

function applyIconTheme(id: IconTheme) {
  try {
    localStorage.setItem('nh-icon-theme', id)
  } catch {}
  /* En la app nativa (APK/IPA): cambiar el icono REAL del lanzador */
  const plug = (window as { Capacitor?: { Plugins?: { IconSwitch?: { setIcon?: (o: { name: string }) => void } } } })
    ?.Capacitor?.Plugins?.IconSwitch
  if (plug?.setIcon) {
    try {
      plug.setIcon({ name: id })
    } catch {}
  }
  /* En la web: favicon, apple-touch y manifest en vivo */
  try {
    const small = iconFile(id, 192)
    const big = iconFile(id, 512)
    const touch = id === 'manos' ? '/apple-touch-icon-manos.png' : '/apple-touch-icon.png'
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => {
      l.href = l.getAttribute('sizes') === '512x512' ? big : small
    })
    document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]').forEach((l) => {
      l.href = touch
    })
    document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]').forEach((l) => {
      l.href = id === 'manos' ? '/manifest-manos.json' : '/manifest.json'
    })
  } catch {}
}

function StickerGrid({ onPick, owned }: { onPick: (id: string) => void; owned?: string[] }) {
  return (
    <div className="sticker-grid">
      {Object.entries(STICKERS).map(([id, s]) => {
        /* Las mascotas solo aparecen en la lista si ya se compraron */
        if (MASCOT_IDS.includes(id) && !(owned ?? []).includes(id)) return null
        return (
          <button key={id} type="button" title={t(s.label)} onClick={() => onPick(id)}>
            {s.node}
          </button>
        )
      })}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. FONDO ESPACIAL — estrellas, nebulosas de colores y estrellas fugaces.
   PARA EDITAR: cambia «count» en las líneas StarLayer (1700 / 520 / 240)
   para tener más o menos estrellas, o los «color» de las Nebula.
   ═══════════════════════════════════════════════════════════════════════════ */

function glowTexture(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

function streakTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 32
  const g2d = c.getContext('2d')!
  const grad = g2d.createLinearGradient(0, 0, 256, 0)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.6, 'rgba(255,205,235,0.55)')
  grad.addColorStop(0.92, 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g2d.fillStyle = grad
  g2d.fillRect(0, 0, 256, 32)
  return new THREE.CanvasTexture(c)
}

function StarLayer({
  count,
  color,
  size,
  opacity = 0.9,
  rMin,
  rMax,
  speed = 0.004,
}: {
  count: number
  color: string
  size: number
  opacity?: number
  rMin: number
  rMax: number
  speed?: number
}) {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, z = 0
      do {
        const r = rMin + Math.random() * (rMax - rMin)
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        x = r * Math.sin(ph) * Math.cos(th)
        y = r * Math.sin(ph) * Math.sin(th) * 0.62
        z = r * Math.cos(ph) - 30
      } while (z > 8) // evita estrellas demasiado cerca de la cámara
      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [count, rMin, rMax])

  useFrame((_, dt) => {
    ref.current.rotation.y += dt * speed
  })

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function Nebula({
  position,
  scale,
  color,
  opacity,
}: {
  position: [number, number, number]
  scale: number
  color: string
  opacity: number
}) {
  const ref = useRef<THREE.Sprite>(null!)
  const tex = useMemo(() => glowTexture(color), [color])
  useFrame((_, dt) => {
    ref.current.material.rotation += dt * 0.02
  })
  return (
    <sprite ref={ref} position={position} scale={[scale, scale, 1]}>
      <spriteMaterial
        map={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  )
}

function ShootingStar() {
  const ref = useRef<THREE.Mesh>(null!)
  const tex = useMemo(() => streakTexture(), [])
  const st = useRef({
    t: 2,
    wait: 1.5,
    dur: 1.2,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
  })
  const dir = useMemo(() => new THREE.Vector3(), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  useFrame((_, dt) => {
    const s = st.current
    const mat = ref.current.material as THREE.MeshBasicMaterial
    if (s.wait > 0) {
      s.wait -= dt
      mat.opacity = 0
      return
    }
    if (s.t >= 1) {
      s.t = 0
      s.dur = 0.9 + Math.random() * 0.9
      const slope = 0.55 + Math.random() * 0.5 // pendiente descendente
      s.from.set((Math.random() * 2 - 1) * 34, 10 + Math.random() * 14, -48 - Math.random() * 22)
      const len = 24 + Math.random() * 14
      s.to.set(s.from.x - len, s.from.y - len * slope, s.from.z)
      dir.copy(s.to).sub(s.from).normalize()
    }
    s.t += dt / s.dur
    const p = Math.min(1, s.t)
    mat.opacity = Math.sin(p * Math.PI) * 0.95
    ref.current.position.lerpVectors(s.from, s.to, p)
    ref.current.quaternion.setFromUnitVectors(xAxis, dir)
    if (s.t >= 1) s.wait = 3 + Math.random() * 6
  })

  return (
    <mesh ref={ref} frustumCulled={false}>
      <planeGeometry args={[9, 0.55]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame((state, dt) => {
    const k = Math.min(1, dt * 3)
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, state.pointer.x * 0.12, k)
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -state.pointer.y * 0.07, k)
  })
  return <group ref={ref}>{children}</group>
}

/* El canvas 3D se monta solo en el navegador (nunca en el servidor) */
function SpaceBackground() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  if (!mounted) return null
  return (
    <div className="space-canvas" aria-hidden>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 16], fov: 55 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <Rig>
          <Nebula position={[-20, 9, -62]} scale={58} color="rgba(255,79,139,0.5)" opacity={0.17} />
          <Nebula position={[22, -7, -72]} scale={64} color="rgba(122,43,255,0.45)" opacity={0.14} />
          <Nebula position={[2, 20, -82]} scale={74} color="rgba(64,110,255,0.4)" opacity={0.11} />
          <Nebula position={[-32, -16, -66]} scale={48} color="rgba(255,143,183,0.45)" opacity={0.13} />
          <Nebula position={[30, 16, -70]} scale={40} color="rgba(255,209,102,0.35)" opacity={0.09} />
          <StarLayer count={1700} color="#ffffff" size={0.42} rMin={40} rMax={95} speed={0.0045} />
          <StarLayer count={520} color="#ffc7e0" size={0.72} opacity={0.85} rMin={45} rMax={90} speed={0.006} />
          <StarLayer count={240} color="#ffe9b8" size={0.9} opacity={0.8} rMin={48} rMax={88} speed={0.008} />
          <ShootingStar />
        </Rig>
      </Canvas>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. VOLTEO SUAVE DE PÁGINAS (estilo PageFlip).
   La hoja se divide en N franjas articuladas: cada franja rota un poco más
   que la anterior, así el papel se dobla como papel real en vez de girar
   rígido. Todo se calcula por requestAnimationFrame a 60 fps.

   PARA EDITAR: N = número de franjas (más = curva más suave, más trabajo
   para el móvil). BMAX = curvatura máxima en grados.
   ═══════════════════════════════════════════════════════════════════════════ */

const N = 6 // franjas por hoja
const BMAX = 46 // curvatura máxima en grados

function FlipStrips({
  dir,
  flipMs,
  front,
  back,
}: {
  dir: 1 | -1
  flipMs: number
  front: ReactNode
  back: ReactNode
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const strips = useRef<(HTMLDivElement | null)[]>([])
  const shades = useRef<(HTMLDivElement | null)[]>([])
  /* Ventanas frontal/trasera de cada franja: Safari no cumple el
     backface-visibility de estos recortes, así que la cara que no mira al
     espectador se apaga a mano (ver «Anti-espejo en Safari/iPad» en el CSS) */
  const frWins = useRef<(HTMLDivElement | null)[]>([])
  const bkWins = useRef<(HTMLDivElement | null)[]>([])
  const [w, setW] = useState(0)

  function setSideVis(i: number, frontVisible: boolean) {
    const fr = frWins.current[i]
    const bk = bkWins.current[i]
    if (fr) fr.style.visibility = frontVisible ? 'visible' : 'hidden'
    if (bk) bk.style.visibility = frontVisible ? 'hidden' : 'visible'
  }

  // Medir el ancho real de la hoja antes del primer paint
  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setW(Math.max(60, r.width))
    // Estado inicial ANTES del primer paint: si la hoja arranca desde la
    // izquierda (dir=-1, ya girada 180°) la ventana frontal debe empezar
    // apagada, o Safari pintaría su contenido en espejo un instante
    for (let i = 0; i < N; i++) setSideVis(i, dir === 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!w) return
    let raf = 0
    const t0 = performance.now()
    const DUR = Math.max(240, flipMs - 80) // termina un pelito antes de desmontar
    const sw = w / N
    // El contenedor de las franjas es la propia hoja (.sheet): ahí se aplica
    // el ángulo global A; las franjas solo añaden la curvatura local.
    const sheetEl = hostRef.current?.parentElement ?? null
    const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

    function frame(now: number) {
      const p = clamp((now - t0) / DUR, 0, 1)
      const e = ease(p)
      // Ángulo global de la hoja: 0 → -180 (adelante) o -180 → 0 (atrás)
      const A = dir === 1 ? -180 * e : -180 * (1 - e)
      if (sheetEl) sheetEl.style.transform = `rotateY(${A.toFixed(2)}deg) translateZ(0px)`
      // Curvatura: nace rápido (la hoja «se levanta») y se disuelve al aterrizar
      const bend = BMAX * Math.sin(Math.PI * Math.pow(p, 0.85))
      const fold = Math.sin(Math.PI * p) // intensidad de la sombra del pliegue

      let x = 0
      let z = 0
      for (let i = 0; i < N; i++) {
        const u = Math.pow(i / (N - 1), 1.35)
        const u2 = Math.pow((i + 1) / (N - 1), 1.35)
        // Ángulo MUNDIAL deseado de la franja (el borde libre se adelanta;
        // al llegar al plano se «apoya», clamp entre 0 y -180)
        const worldTh = clamp(A - dir * bend * u, -180, 0)
        // Al cruzar los 90° la franja muestra su otra cara: se cambia a mano
        setSideVis(i, worldTh > -90)
        // La franja vive DENTRO del contenedor (que ya rota A): su ángulo local
        // es la diferencia. La cadena se encadena con ángulos locales.
        const th = worldTh - A
        const el = strips.current[i]
        if (el) el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${th.toFixed(2)}deg)`
        const sh = shades.current[i]
        if (sh) {
          const a1 = 0.34 * fold * Math.pow(1 - u, 1.6)
          const a2 = 0.34 * fold * Math.pow(1 - u2, 1.6)
          sh.style.background = `linear-gradient(90deg, rgba(28,10,18,${a1.toFixed(3)}), rgba(28,10,18,${a2.toFixed(3)}))`
        }
        // Avanzar al origen de la siguiente franja (cadena articulada, marco local)
        x += sw * Math.cos((th * Math.PI) / 180)
        z -= sw * Math.sin((th * Math.PI) / 180)
      }
      if (p < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [w, dir, flipMs])

  const sw = w / N

  return (
    <div
      ref={hostRef}
      className="flip-strips"
      style={{ ['--sw' as string]: `${sw.toFixed(2)}px` } as CSSProperties}
      aria-hidden
    >
      {Array.from({ length: N }, (_, i) => (
        <div
          key={i}
          ref={el => {
            strips.current[i] = el
          }}
          className="strip"
        >
          <div
            className="strip-win fr"
            ref={el => {
              frWins.current[i] = el
            }}
          >
            <div className="strip-content" style={{ left: `${(-i * sw).toFixed(2)}px` }}>
              {front}
            </div>
          </div>
          <div
            className="strip-win bk"
            ref={el => {
              bkWins.current[i] = el
            }}
          >
            <div className="strip-content" style={{ left: `${(-(N - 1 - i) * sw).toFixed(2)}px` }}>
              {back}
            </div>
          </div>
          <div
            ref={el => {
              shades.current[i] = el
            }}
            className="strip-shade"
          />
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. EL LIBRO — portada, hojas, páginas y contraportada.

   PARA EDITAR:
   - FLIP_MS: duración del volteo en milisegundos (1250 = suave y natural).
     También puedes probar en el navegador con ?flipms=2500 en la URL.
   - TH: grosor visual de cada hoja (efecto de pila de papel).
   - Textos de la portada: se cambian desde la web (botón del engranaje),
     no en el código.
   ═══════════════════════════════════════════════════════════════════════════ */

/* DURACIÓN DEL VOLTEO (ms). Súbelo a 2000 si lo quieres más pausado */
const FLIP_MS = 1250

function flipDuration(): number {
  if (typeof window === 'undefined') return FLIP_MS
  const q = new URLSearchParams(window.location.search).get('flipms')
  const v = q ? Number(q) : NaN
  return Number.isFinite(v) && v >= 300 ? Math.min(8000, v) : FLIP_MS
}

const TH = 1.15 // grosor de cada hoja (px)

type FlipState = { sheet: number; dir: 1 | -1 } | null

interface BookProps {
  settings: Settings
  entries: PageEntry[]
  f: number
  flipping: FlipState
  editMode: boolean
  selectedId: number | null
  openAddFor: number | null
  onOpenAdd: (pageNum: number, rect: DOMRect) => void
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onAddEntry: (pageNum: number, type: string) => void
  onPhotoPick: (pageNum: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
  onCoverClick: () => void
  onFlipPage: (dir: 1 | -1) => void
  singlePage: boolean
}

/* ---------- Un elemento dentro de la página (texto/foto/sticker/fecha) ---------- */
function EntryView({
  e,
  editMode,
  selected,
  onSelect,
  onPatchLocal,
  onSaveEntry,
  onOpenTextEditor,
  onOpenPhoto,
}: {
  e: PageEntry
  editMode: boolean
  selected: boolean
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const press = useRef<{ x: number; y: number } | null>(null)
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean; w: number; h: number } | null>(null)

  function down(ev: React.PointerEvent) {
    if (ev.button !== 0) return
    if (!editMode) {
      /* Fuera del modo edición actuamos al SOLTAR y solo si el dedo no se
         movió: así un deslizamiento accidental ya no abre fotos de golpe */
      press.current = { x: ev.clientX, y: ev.clientY }
      return
    }
    ev.stopPropagation()
    onSelect(e.id)
    const face = ref.current?.parentElement
    if (!face) return
    const rect = face.getBoundingClientRect()
    drag.current = { sx: ev.clientX, sy: ev.clientY, ox: e.x, oy: e.y, moved: false, w: rect.width, h: rect.height }
    ref.current!.setPointerCapture(ev.pointerId)
  }

  function move(ev: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const dx = ev.clientX - d.sx
    const dy = ev.clientY - d.sy
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    onPatchLocal(e.id, {
      x: clamp(d.ox + (dx / d.w) * 100, 3, 97),
      y: clamp(d.oy + (dy / d.h) * 100, 4, 96),
    })
  }

  function up(ev: React.PointerEvent) {
    if (!editMode && press.current) {
      const p = press.current
      press.current = null
      if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < 10) {
        if (e.type === 'photo') {
          /* La foto grande solo se abre si el toque cayó SOBRE la imagen,
             no sobre el marco blanco de la polaroid: así tocar una esquina
             "vacía" del marco ya no dispara una foto de golpe. Y se abre con
             un pequeño respiro para que el «click» que sigue al toque no le
             llegue por encima a la ventana grande y la cierre de inmediato. */
          const el = ev.target as HTMLElement | null
          if (el && el.tagName === 'IMG') {
            window.setTimeout(() => onOpenPhoto(e.content), 250)
          }
        } else {
          onSelect(e.id)
        }
      }
      return
    }
    press.current = null
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) onSaveEntry(e.id)
    else if (editMode && (e.type === 'text' || e.type === 'date')) onOpenTextEditor(e.id)
  }

  return (
    <div
      ref={ref}
      className={`entry entry-${e.type} color-${e.color} ${editMode ? 'editing' : ''} ${selected ? 'selected' : ''}`}
      style={{
        left: `${e.x}%`,
        top: `${e.y}%`,
        width: `${e.width}%`,
        transform: `translate(-50%, -50%) rotate(${e.rotation}deg)`,
        /* El tamaño de letra viaja como variable: el CSS la aplica con cqw
           y, si el navegador es viejo (sin container queries), con un
           respaldo en px calculado con --bw. Así las letras nunca se rompen. */
        ['--efs' as string]: String(e.size),
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
    >
      {e.type === 'text' && (
        <div
          className={`entry-text ${e.font && e.font !== 'cursive' ? `ef-${e.font}` : ''}`}
          style={e.color && e.color.startsWith('#') ? { color: e.color } : undefined}
        >
          {e.content}
        </div>
      )}
      {e.type === 'photo' && (
        <div className="entry-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.content} alt={t('alt-memory')} draggable={false} />
        </div>
      )}
      {e.type === 'sticker' && <StickerArt id={e.content} />}
      {e.type === 'date' && (
        <span className="entry-date">
          <Heart className="ed-heart" /> {fmtDate(e.content)}
        </span>
      )}
    </div>
  )
}

/* ---------- Una cara de página ---------- */
function PageFace(props: {
  pageNum: number
  side: 'front' | 'back'
  interactive: boolean
  pageEntries: PageEntry[]
  editMode: boolean
  selectedId: number | null
  openAddFor: number | null
  onOpenAdd: (pageNum: number, rect: DOMRect) => void
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onAddEntry: (pageNum: number, type: string) => void
  onPhotoPick: (pageNum: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
  onTapPage: (side: 'front' | 'back') => void
}) {
  const { pageNum, side, pageEntries, editMode, interactive } = props
  /* Toque en zona vacía de la página (fuera del modo edición) = pasar página,
     como en un libro de verdad: lado derecho avanza, lado izquierdo retrocede.
     No se dispara si el toque cayó sobre un elemento (texto/foto/sticker). */
  function pageTap(ev: React.PointerEvent) {
    if (editMode || !interactive || !props.onTapPage) return
    const el = ev.target as HTMLElement | null
    if (el && el.closest && el.closest('.entry, .add-wrap')) return
    if (ev.button !== 0) return
    props.onTapPage(side)
  }
  return (
    <div
      className={`face ${side}`}
      /* Las caras que no miran al espectador (espalda de hojas apiladas)
         no reciben clics: sin esto, Chrome deja "tocar" botones invisibles
         proyectados sobre la página visible */
      style={interactive ? undefined : { pointerEvents: 'none' }}
      onPointerUp={pageTap}
    >
      {pageEntries.map(e => (
        <EntryView
          key={e.id}
          e={e}
          editMode={editMode}
          selected={props.selectedId === e.id}
          onSelect={props.onSelect}
          onPatchLocal={props.onPatchLocal}
          onSaveEntry={props.onSaveEntry}
          onOpenTextEditor={props.onOpenTextEditor}
          onOpenPhoto={props.onOpenPhoto}
        />
      ))}

      {editMode && pageEntries.length === 0 && (
        <div className="empty-hint">
          <Heart className="eh-icon" />
          <span>{t('empty-hint')}</span>
        </div>
      )}

      {editMode && (
        <div className="add-wrap" onClick={ev => ev.stopPropagation()}>
          <button
            className={`add-btn ${props.openAddFor === pageNum ? 'open' : ''}`}
            title={t('add-btn-t')}
            onClick={ev => props.onOpenAdd(pageNum, ev.currentTarget.getBoundingClientRect())}
          >
            <Plus />
          </button>
        </div>
      )}

      <span className="page-num">{pageNum + 1}</span>
      <div className="under-shadow" aria-hidden />
    </div>
  )
}

/* ---------- El libro ---------- */
function Book(props: BookProps) {
  const { settings, entries, f, flipping, editMode, singlePage } = props
  const S = settings.totalSheets
  /* Toque en la página (zona vacía): en modo página única SIEMPRE avanza
     (la página siguiente vive en la otra mitad del pliego); en modo
     pliego, cara frontal = avanzar y trasera = retroceder */
  const tapPage = (side: 'front' | 'back') => {
    if (flipping) return
    props.onFlipPage(singlePage ? 1 : side === 'front' ? 1 : -1)
  }
  const sheets: number[] = []
  for (let k = 0; k <= S; k++) sheets.push(k) // k = 0 es la portada

  // Respeto a usuarios con movimiento reducido: volteo simple sin doblar
  const reduced = useRef(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ).current

  /* En iPhone/iPad (WebKit) el volteo flexible (franjas curvas) se ve mal:
     ahí usamos el volteo rígido, que sí va limpio y parejo. */
  const iosLike = useRef(
    typeof window !== 'undefined' &&
      (/iP(hone|ad|od)/.test(window.navigator.userAgent) ||
        (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1))
  ).current

  /* Sombras proyectadas por la hoja que vuela: la hoja de donde despega
     (cast-src) y la hoja sobre la que aterriza (cast-dst). */
  let castSrc: number | 'back' | null = null
  let castDst: number | 'back' | null = null
  if (flipping) {
    const k = flipping.sheet
    castSrc = flipping.dir === 1 ? (k + 1 <= S ? k + 1 : 'back') : k - 1 >= 0 ? k - 1 : null
    castDst = flipping.dir === 1 ? (k - 1 >= 0 ? k - 1 : null) : k + 1 <= S ? k + 1 : 'back'
  }

  function sheetTransform(k: number): string {
    const isFlippingNow = flipping !== null && flipping.sheet === k
    const rot = isFlippingNow ? (flipping!.dir === 1 ? -180 : 0) : k < f ? -180 : 0
    // Profundidad: las hojas sin voltear se apilan hacia atrás a la derecha;
    // las volteadas a la izquierda (el eje Z local se invierte al girar 180°,
    // por eso el signo positivo apila hacia el fondo en el mundo).
    let t: number
    if (k >= f) t = -(k - f) * TH
    else t = (f - k - 1) * TH
    return `rotateY(${rot}deg) translateZ(${t.toFixed(2)}px)`
  }

  const startISO = typeof settings.startDate === 'string' ? settings.startDate.slice(0, 10) : ''
  const days = startISO ? Math.max(1, Math.floor((Date.now() - new Date(`${startISO}T12:00:00`).getTime()) / 86400000)) : 1
  const months = Math.max(1, Math.round(days / 30.44))

  return (
    <div className={`book ${f === 0 ? 'closed' : ''}`}>
      {/* Contraportada (se ve al pasar la última hoja) */}
      <div
        className={`back-cover ${castSrc === 'back' ? 'cast-src' : ''} ${castDst === 'back' ? 'cast-dst' : ''}`}
        style={{ transform: `translateZ(${(-(S + 1) * TH - 0.6).toFixed(2)}px)` }}
      >
        <div className="under-shadow" aria-hidden />
        <div className="bc-inner">
          <Heart className="bc-heart" />
          <span className="cursive">{settings.title}</span>
        </div>
      </div>

      {sheets.map(k => {
        const isCover = k === 0
        const flippingNow = flipping !== null && flipping.sheet === k
        // Solo las hojas de contenido se doblan; la portada es rígida (tapa dura)
        const bending = flippingNow && !isCover && !reduced && !iosLike
        const frontFace = (
          <PageFace side="front" pageNum={2 * (k - 1)} interactive={k === f} pageEntries={entries.filter(e => e.pageNum === 2 * (k - 1))} onTapPage={tapPage} {...props} />
        )
        const backFace = (
          <PageFace side="back" pageNum={2 * (k - 1) + 1} interactive={k === f - 1} pageEntries={entries.filter(e => e.pageNum === 2 * (k - 1) + 1)} onTapPage={tapPage} {...props} />
        )
        return (
          <div
            key={k}
            className={`sheet ${isCover ? 'sheet-cover' : ''} ${
              flippingNow ? (bending ? 'bending' : `flipping ${flipping!.dir === 1 ? 'fwd' : 'bwd'}`) : ''
            } ${k < f ? 'sheet-flipped' : ''} ${castSrc === k ? 'cast-src' : ''} ${castDst === k ? 'cast-dst' : ''}`}
            style={{
              // Mientras dobla, el transform lo maneja el rAF; partimos de la pose inicial
              transform: bending && flipping ? `rotateY(${flipping.dir === 1 ? 0 : -180}deg) translateZ(0px)` : sheetTransform(k),
            }}
          >
            {isCover ? (
              <>
                <div
                  className="face front cover-front"
                  onClick={f === 0 && !flipping ? props.onCoverClick : undefined}
                >
                  <div className="cover-inner">
                    <Heart className="cover-heart" />
                    <h2 className="cover-title cursive">{settings.title}</h2>
                    <div className="cover-names">
                      {settings.name1} <span className="amp">&</span> {settings.name2}
                    </div>
                    <div className="cover-badge">{t('months-badge', { n: months })}</div>
                    <div className="cover-since">{t('since', { fecha: fmtDate(startISO) })}</div>
                  </div>
                  <div className="fold-shade" aria-hidden />
                </div>
                <div className="face back cover-back">
                  <div className="inside-cover">
                    <span className="ic-label">{t('belongs')}</span>
                    <span className="ic-names cursive">
                      {settings.name1} & {settings.name2}
                    </span>
                    <Heart className="ic-heart" />
                  </div>
                  <div className="fold-shade" aria-hidden />
                </div>
              </>
            ) : (
              <>
                {frontFace}
                {backFace}
                {bending && flipping && (
                  <FlipStrips dir={flipping.dir} flipMs={flipDuration()} front={frontFace} back={backFace} />
                )}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ---------- Pantalla de entrar / crear cuenta (el registro) ----------
   Se muestra cuando el servidor responde «needAuth»: sin cuenta no se ve
   nada del libro. Quien crea la PRIMERA cuenta hereda el libro que ya
   existía; quien trae un código de pareja entra al libro de su pareja. */
/* Los escudos oficiales de las plataformas (SVG pequeños, sin imágenes externas) */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.58.12 2.78.75 3.57 1.9-3.28 1.97-2.49 6.3.71 7.52-.66 1.7-1.51 3.36-2.93 3.59zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  )
}
function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.7 4.53-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.1 24 12.07z" />
    </svg>
  )
}

function AuthScreen({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  /* ¿Qué plataformas de ingreso hay activas? Depende de las llaves que
     estén definidas en el servidor; sin llaves, los botones no aparecen */
  const [providers, setProviders] = useState<{ google: boolean; apple: boolean; facebook: boolean } | null>(null)

  const ERRORES: Record<string, Key> = {
    'auth-bad': 'err-auth',
    'user-exists': 'err-auth-exists',
    'code-bad': 'err-auth-code',
    'code-used': 'err-auth-code',
    'pass-short': 'err-auth-short',
    'user-invalid': 'err-auth-user',
    'too-many': 'err-auth-many',
  }
  /* Errores que llegan de vuelta de la plataforma (?autherror=…) */
  const ERRORES_OAUTH: Record<string, Key> = {
    oauth: 'err-oauth',
    noauth: 'err-oauth',
    state: 'err-oauth',
    'code-bad': 'err-auth-code',
    'code-used': 'err-auth-code',
  }

  useEffect(() => {
    fetch('/api/auth/providers')
      .then(r => r.json())
      .then(j =>
        setProviders({
          google: Boolean(j?.google),
          apple: Boolean(j?.apple),
          facebook: Boolean(j?.facebook),
        })
      )
      .catch(() => setProviders(null))
    /* Si la plataforma devolvió un error, mostrarlo aquí y limpiar la URL */
    try {
      const q = new URLSearchParams(window.location.search)
      const e = q.get('autherror')
      if (e) {
        setErr(t(ERRORES_OAUTH[e] ?? 'err-oauth'))
        q.delete('autherror')
        const rest = q.toString()
        window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : ''))
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    if (busy) return
    setErr('')
    setBusy(true)
    try {
      const r = await fetch(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          mode === 'login'
            ? { username, password }
            : { username, password, displayName }
        ),
      })
      if (r.ok) {
        onDone()
        return
      }
      const j = await r.json().catch(() => null)
      const e = typeof j?.error === 'string' ? j.error : ''
      setErr(e && ERRORES[e] ? t(ERRORES[e]) : t('err-connection'))
    } finally {
      setBusy(false)
    }
  }

  /* La unión de parejas/grupos ahora es DESPUÉS de crear las cuentas:
     dentro de la app, en Ajustes › Nuestra cuenta. Aquí ya no se pide código. */
  const anyProvider = providers && (providers.google || providers.apple || providers.facebook)

  return (
    <div className="boot">
      <div className="boot-inner">
        <div className="boot-heart">
          <img src={iconFile(localIcon())} alt="" draggable={false} />
        </div>
        <h2 className="cursive auth-title">{t('auth-welcome')}</h2>
        <p className="auth-sub">{t('auth-sub')}</p>
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-tabs">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr('') }}>
              {t('tab-login')}
            </button>
            <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setErr('') }}>
              {t('tab-register')}
            </button>
          </div>
          <label className="field">
            {t('auth-user')}
            <input
              value={username}
              autoCapitalize="none"
              autoComplete="username"
              onChange={ev => setUsername(ev.target.value)}
              required
            />
          </label>
          <label className="field">
            {t('auth-pass')}
            <input
              type="password"
              value={password}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              onChange={ev => setPassword(ev.target.value)}
              required
            />
          </label>
          {mode === 'register' && (
            <label className="field">
              {t('auth-name')}
              <input value={displayName} onChange={ev => setDisplayName(ev.target.value)} />
            </label>
          )}
          {err && <p className="auth-err">{err}</p>}
          <button className="btn-primary auth-btn" disabled={busy}>
            {busy ? '…' : mode === 'login' ? t('auth-login-btn') : t('auth-register-btn')}
          </button>
          {anyProvider && (
            <div className="oauth-block">
              <div className="oauth-div"><span>{t('auth-or')}</span></div>
              {providers!.google && (
                <a className="oauth-btn" href="/api/auth/oauth/google">
                  <GoogleIcon /> {t('auth-continue')} Google
                </a>
              )}
              {providers!.apple && (
                <a className="oauth-btn apple" href="/api/auth/oauth/apple">
                  <AppleIcon /> {t('auth-continue')} Apple
                </a>
              )}
              {providers!.facebook && (
                <a className="oauth-btn" href="/api/auth/oauth/facebook">
                  <FacebookIcon /> {t('auth-continue')} Facebook
                </a>
              )}
            </div>
          )}
          {providers && !anyProvider && <p className="oauth-missing">{t('oauth-missing')}</p>}
        </form>
        <div className="legal-links">
          <a href="/privacidad" target="_blank" rel="noreferrer">{t('legal-privacy')}</a>
          <a href="/terminos" target="_blank" rel="noreferrer">{t('legal-terms')}</a>
          <a href="/borrar-datos" target="_blank" rel="noreferrer">{t('legal-data')}</a>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. LA APP — la pantalla completa: carga de datos, HUD, navegación,
   modo edición, modales de texto/stickers/ajustes y subida de fotos.
   ═══════════════════════════════════════════════════════════════════════════ */

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* Reduce y comprime la foto en el propio móvil/PC antes de enviarla
   (máximo 1200 px, JPEG calidad 0.85) para que suba rápido y ocupe poco */
function resizeImage(file: File, max = 1200, q = 0.85): Promise<Blob> {
  return new Promise((res, rej) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * scale))
      c.height = Math.max(1, Math.round(img.height * scale))
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob(b => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', q)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rej(new Error('image load failed'))
    }
    img.src = url
  })
}

export default function Home() {
  const [settings, setSettings] = useState<Settings | null>(null)
  /* La cuenta que está viendo el libro (viene con /api/state) */
  const [me, setMe] = useState<Me | null>(null)
  const [needAuth, setNeedAuth] = useState(false)
  const [entries, setEntries] = useState<PageEntry[]>([])
  const [error, setError] = useState(false)
  const [bootKey, setBootKey] = useState(0)
  const [f, setF] = useState(0)
  const [flipping, setFlipping] = useState<FlipState>(null)
  /* Modo PÁGINA ÚNICA (móvil vertical, ≤640px): en vez del pliego abierto
     (2 páginas juntas, que en el teléfono se veía chiquito), una sola
     página llena la pantalla. El libro 3D es el mismo, solo que se
     desplaza para mostrar la mitad derecha o izquierda según la página.
     spSide = mitad visible ('R' derecha / 'L' izquierda); panning marca
     los pasos que solo desplazan la vista (sin voltear hoja). */
  const [singlePage, setSinglePage] = useState(false)
  const [spSide, setSpSide] = useState<'L' | 'R'>('R')
  const [panning, setPanning] = useState(false)
  const panTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [openAddFor, setOpenAddFor] = useState<{ pageNum: number; x: number; y: number } | null>(null)
  const [textEdit, setTextEdit] = useState<{ id: number; content: string; size: number; color: string; font: string } | null>(null)
  const [stickerFor, setStickerFor] = useState<number | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState<{ title: string; name1: string; name2: string; startDate: string; palette: string; bgStyle: string; iconTheme: IconTheme } | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)
  /* Monedas, stickers comprados y pestaña activa (libro o juegos) */
  const [coins, setCoins] = useState(0)
  const [owned, setOwned] = useState<string[]>([])
  const [tab, setTab] = useState<'libro' | 'juegos' | 'personas'>('libro')
  /* Chat del libro (pestaña Personas): mensajes y borrador */
  const [chatMsgs, setChatMsgs] = useState<{ id: number; name: string; text: string; mine: boolean }[]>([])
  const [chatText, setChatText] = useState('')
  const chatScroll = useRef<HTMLDivElement>(null)

  /* ¿Toca modo página única? Pantallas angostas (teléfono en vertical).
     Con useLayoutEffect se decide ANTES del primer pintado, sin parpadeo. */
  useLayoutEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const upd = () => setSinglePage(mq.matches)
    upd()
    mq.addEventListener ? mq.addEventListener('change', upd) : mq.addListener(upd)
    return () => {
      mq.removeEventListener ? mq.removeEventListener('change', upd) : mq.removeListener(upd)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (panTimer.current) clearTimeout(panTimer.current)
    }
  }, [])
  const [linkCode, setLinkCode] = useState('')
  const [linkMsg, setLinkMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* ---- Idioma ----
     Arranca en el idioma guardado en este navegador (o en el del propio
     navegador) y se puede cambiar con el botón del globo. El «tick» fuerza
     a redibujar todo: los componentes leen t() al renderizar. */
  const [lang, setLang] = useState<Lang>('es')
  const [langOpen, setLangOpen] = useState(false)
  const [, setLangTick] = useState(0)
  useEffect(() => {
    const fn = () => setLangTick(x => x + 1)
    langListeners.add(fn)
    return () => {
      langListeners.delete(fn)
    }
  }, [])
  useEffect(() => {
    const l = detectLang()
    LANG = l
    setLang(l)
    document.documentElement.lang = l
  }, [])
  function pickLang(l: Lang) {
    LANG = l
    setLang(l)
    try {
      localStorage.setItem('libro-idioma', l)
    } catch {
      /* sin espacio o sin permiso: el idioma solo no se recuerda */
    }
    document.documentElement.lang = l
  }

  /* Aviso flotante corto (p. ej. «hoja nueva agregada») */
  function showToast(msg: string) {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }

  /* El menú «+» abre como ventana FIJA sobre el libro, nunca dentro del
     contexto 3D ni debajo de las zonas de volteo: así los clics siempre
     le llegan al menú (Chrome, Safari y celular) */
  function openAddMenu(pageNum: number, rect: DOMRect) {
    if (openAddFor && openAddFor.pageNum === pageNum) {
      setOpenAddFor(null)
      return
    }
    const mw = 148
    const mh = 168
    const vw = window.innerWidth
    const vh = window.innerHeight
    let x = rect.left + rect.width / 2 - mw / 2
    x = Math.min(Math.max(8, x), vw - mw - 8)
    let y = rect.bottom + 8
    if (y + mh > vh - 76) y = Math.max(76, rect.top - mh - 8)
    setOpenAddFor({ pageNum, x, y })
  }

  /* ---- Tamaño del libro (zoom) ----
     Los botones de lupa del pie agrandan o achican el libro (70%…200%),
     y también funcionan las teclas «+» y «-». Tu tamaño preferido se
     recuerda en este navegador, así no lo tocas cada vez. */
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    const z = Number(localStorage.getItem('libro-zoom'))
    if (Number.isFinite(z) && z >= 0.7 && z <= 2) setZoom(z)
  }, [])
  useEffect(() => {
    document.documentElement.style.setProperty('--zoom', zoom.toFixed(2))
    try {
      localStorage.setItem('libro-zoom', zoom.toFixed(2))
    } catch {
      /* sin espacio o sin permiso: no pasa nada, el zoom solo no se recuerda */
    }
  }, [zoom])
  const setZoomClamped = (v: number) => setZoom(Math.min(2, Math.max(0.7, Math.round(v * 10) / 10)))

  /* ---- Palabra secreta para editar ----
     Si el dueño del libro definió EDIT_PASSWORD, el modo edición pide una
     palabra secreta. Se guarda en este navegador (libro-clave) para no
     preguntar cada vez. Quien no la sepa puede VER el libro, pero no editar. */
  const [editLocked, setEditLocked] = useState(false)
  const [pwdAsk, setPwdAsk] = useState<{ intent: 'edit' | 'settings' | 'sheet'; error?: string } | null>(null)
  const [pwdValue, setPwdValue] = useState('')

  function savedClave(): string {
    try {
      return localStorage.getItem('libro-clave') ?? ''
    } catch {
      return ''
    }
  }

  /* Todas las acciones que MODIFICAN el libro pasan por aquí: agregan la
     palabra secreta a la petición y, si el servidor la rechaza, la vuelve
     a preguntar. Ver el libro no necesita palabra. */
  async function apiFetch(url: string, opts: RequestInit = {}): Promise<Response> {
    const r = await fetch(url, {
      ...opts,
      headers: { ...(opts.headers ?? {}), 'x-edit-password': savedClave() },
    })
    if (r.status === 401) {
      /* 401 por sesión terminada ≠ 401 por palabra secreta: se distingue
         por el cuerpo {needAuth:true} del servidor */
      const j = await r.clone().json().catch(() => null)
      if (j && j.needAuth) {
        setNeedAuth(true)
        return r
      }
      try {
        localStorage.removeItem('libro-clave')
      } catch {}
      setEditMode(false)
      setSelectedId(null)
      setOpenAddFor(null)
      setPwdAsk({ intent: 'edit', error: t('err-pwd-changed') })
    }
    return r
  }

  function runIntent(intent: 'edit' | 'settings' | 'sheet') {
    if (intent === 'edit') {
      setEditMode(v => !v)
      setSelectedId(null)
      setOpenAddFor(null)
    } else if (intent === 'settings') {
      openSettings()
    } else {
      addSheet()
    }
  }

  /* Puerta con cerradura: si el libro no pide palabra, entra directo;
     si la pide y ya está guardada en este navegador, la valida en silencio;
     si no, muestra la ventana de la palabra secreta */
  async function guardAndDo(intent: 'edit' | 'settings' | 'sheet') {
    if (intent === 'edit' && editMode) {
      setEditMode(false)
      setSelectedId(null)
      setOpenAddFor(null)
      return
    }
    if (!editLocked) return runIntent(intent)
    const saved = savedClave()
    if (!saved) {
      setPwdAsk({ intent })
      return
    }
    try {
      const r = await fetch('/api/checkpwd', { headers: { 'x-edit-password': saved } })
      const d = await r.json()
      if (d.ok) return runIntent(intent)
    } catch {}
    try {
      localStorage.removeItem('libro-clave')
    } catch {}
    setPwdAsk({ intent })
  }

  async function submitPwd() {
    if (!pwdAsk) return
    const intent = pwdAsk.intent
    const v = pwdValue
    if (!v) return
    try {
      const r = await fetch('/api/checkpwd', { headers: { 'x-edit-password': v } })
      const d = await r.json()
      if (!d.ok) {
        setPwdAsk({ intent, error: t('err-pwd-wrong') })
        return
      }
      try {
        localStorage.setItem('libro-clave', v)
      } catch {}
      setPwdAsk(null)
      setPwdValue('')
      runIntent(intent)
    } catch {
      setPwdAsk({ intent, error: t('err-connection') })
    }
  }

  // El ref es la fuente de verdad sincrónica: los eventos pointer (drag) pueden
  // llegar antes de que React haga flush del render, así que guardamos aquí
  // siempre primero y derivamos el estado.
  const entriesRef = useRef(entries)
  function updateEntries(fn: (v: PageEntry[]) => PageEntry[]) {
    entriesRef.current = fn(entriesRef.current)
    setEntries(entriesRef.current)
  }
  const flipTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingPage = useRef<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const hexRef = useRef<HTMLInputElement>(null)

  const S = settings?.totalSheets ?? 3

  /* ---- Paso de páginas ---- */
  const flipTo = useCallback(
    (dir: 1 | -1) => {
      if (flipping) return
      if (dir === 1 && f > S) return
      if (dir === -1 && f === 0) return
      /* Al pasar de página, el menú «+» y el panel del elemento seleccionado
         se cierran: antes quedaban flotando sobre la página nueva y podían
         confundir (agregaban o editaban en la página anterior) */
      setOpenAddFor(null)
      setSelectedId(null)

      /* --- Modo página única (móvil): la vista alterna entre la mitad
         derecha e izquierda del pliego. Pasos alternos voltean la hoja
         (la mitad se agotó) y solo desplazan la cámara (la siguiente
         página ya está en la otra mitad, como un libro de verdad). --- */
      if (singlePage) {
        if (dir === 1) {
          if (f === 0) {
            /* Abrir la portada: la página 0 queda a la derecha */
            setFlipping({ sheet: 0, dir: 1 })
            setF(1)
          } else if (spSide === 'R') {
            if (f > S) return
            /* La mitad derecha se agotó: voltear la hoja y mirar a la izquierda */
            setFlipping({ sheet: f, dir: 1 })
            setF(v => v + 1)
            setSpSide('L')
          } else {
            /* Solo desplazar a la página derecha (mismo pliego, sin voltear) */
            setSpSide('R')
            setPanning(true)
            if (panTimer.current) clearTimeout(panTimer.current)
            panTimer.current = setTimeout(() => setPanning(false), 900)
          }
        } else {
          if (spSide === 'L') {
            if (f === 1) {
              /* Cerrar el libro */
              setFlipping({ sheet: 0, dir: -1 })
              setF(0)
            } else {
              setFlipping({ sheet: f - 1, dir: -1 })
              setF(v => v - 1)
              setSpSide('R')
            }
          } else {
            setSpSide('L')
            setPanning(true)
            if (panTimer.current) clearTimeout(panTimer.current)
            panTimer.current = setTimeout(() => setPanning(false), 900)
          }
        }
        if (flipTimer.current) clearTimeout(flipTimer.current)
        flipTimer.current = setTimeout(() => setFlipping(null), flipDuration())
        return
      }

      setFlipping({ sheet: dir === 1 ? f : f - 1, dir })
      setF(v => v + dir)
      if (flipTimer.current) clearTimeout(flipTimer.current)
      flipTimer.current = setTimeout(() => setFlipping(null), flipDuration())
    },
    [f, flipping, S, singlePage, spSide]
  )

  useEffect(() => {
    return () => {
      if (flipTimer.current) clearTimeout(flipTimer.current)
    }
  }, [])

  /* Sincroniza la duración CSS del volteo con la de JS (si abres la app con
     ?flipms=2500, la transición, las sombras y el cambio de caras duran
     exactamente lo mismo que la animación de las franjas) */
  useEffect(() => {
    document.documentElement.style.setProperty('--flip-dur', `${flipDuration()}ms`)
  }, [])

  /* ---- Carga inicial ---- */
  useEffect(() => {
    setError(false)
    fetch('/api/state')
      .then(async r => {
        if (r.status === 401) {
          /* Sin sesión: la pantalla de entrar/crear cuenta manda */
          setNeedAuth(true)
          return
        }
        const d = await r.json()
        setSettings(d.settings)
        applyIconTheme(d.settings?.iconTheme === 'manos' ? 'manos' : 'libro')
        entriesRef.current = d.entries
        setEntries(d.entries)
        setEditLocked(Boolean(d.editLocked))
        setMe(d.me ?? null)
        setCoins(Number(d.me?.coins) || 0)
        setOwned(Array.isArray(d.me?.owned) ? d.me.owned : [])
        setNeedAuth(false)
      })
      .catch(() => setError(true))
  }, [bootKey])

  /* ---- Teclado ---- */
  useEffect(() => {
    function onKey(ev: KeyboardEvent) {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return
      if (textEdit || stickerFor !== null || settingsOpen || lightbox) return
      if (ev.key === 'ArrowRight') flipTo(1)
      if (ev.key === 'ArrowLeft') flipTo(-1)
      if (ev.key === '+' || ev.key === '=') setZoomClamped(zoom + 0.1)
      if (ev.key === '-' || ev.key === '_') setZoomClamped(zoom - 0.1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipTo, textEdit, stickerFor, settingsOpen, lightbox, zoom])

  /* ---- Cerrar menú «+» al hacer clic afuera ---- */
  useEffect(() => {
    if (openAddFor === null) return
    function onDoc(ev: MouseEvent) {
      const t = ev.target as Element | null
      if (t && t.closest && t.closest('.add-btn, .add-menu')) return
      setOpenAddFor(null)
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [openAddFor])

  /* ---- Cerrar el selector de idioma al hacer clic afuera ---- */
  useEffect(() => {
    if (!langOpen) return
    function onDoc(ev: MouseEvent) {
      const el = ev.target as Element | null
      if (el && el.closest && el.closest('.lang-btn, .lang-menu')) return
      setLangOpen(false)
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [langOpen])

  /* ---- CRUD de elementos ---- */
  function patchLocal(id: number, patch: Partial<PageEntry>) {
    updateEntries(v => v.map(e => (e.id === id ? { ...e, ...patch } : e)))
  }

  async function saveEntry(id: number) {
    const e = entriesRef.current.find(x => x.id === id)
    if (!e) return
    await apiFetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: e.content, x: e.x, y: e.y, width: e.width, rotation: e.rotation, size: e.size, color: e.color }),
    })
  }

  async function addEntry(pageNum: number, type: string) {
    setOpenAddFor(null)
    if (type === 'sticker') {
      setStickerFor(pageNum)
      return
    }
    const body = {
      pageNum,
      type,
      content: type === 'text' ? t('default-text') : type === 'date' ? todayISO() : '',
      x: 50,
      y: 50,
      width: type === 'text' ? 64 : type === 'photo' ? 55 : 44,
      rotation: 0,
      size: type === 'text' ? 4 : 2.8,
      color: type === 'text' ? 'ink' : 'default',
    }
    const r = await apiFetch('/api/entries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const e: PageEntry = await r.json()
    updateEntries(v => [...v, e])
    setSelectedId(e.id)
    if (type === 'text') setTextEdit({ id: e.id, content: e.content, size: e.size, color: e.color, font: '' })
  }

  async function pickSticker(id: string) {
    const pageNum = stickerFor
    setStickerFor(null)
    if (pageNum === null) return
    const r = await apiFetch('/api/entries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pageNum, type: 'sticker', content: id, x: 50, y: 50, width: 16, rotation: 0, size: 1, color: 'default' }),
    })
    const e: PageEntry = await r.json()
    updateEntries(v => [...v, e])
    setSelectedId(e.id)
  }

  async function deleteEntry(id: number) {
    updateEntries(v => v.filter(e => e.id !== id))
    setSelectedId(null)
    setTextEdit(null)
    await apiFetch(`/api/entries/${id}`, { method: 'DELETE' })
  }

  function onPhotoPick(pageNum: number) {
    setOpenAddFor(null)
    pendingPage.current = pageNum
    fileRef.current?.click()
  }

  async function onPhotoFile(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    const pageNum = pendingPage.current
    if (!file || pageNum === null) return
    setUploading(true)
    try {
      const blob = await resizeImage(file)
      const fd = new FormData()
      fd.append('file', new File([blob], 'foto.jpg', { type: 'image/jpeg' }))
      const up = await apiFetch('/api/upload', { method: 'POST', body: fd })
      const { url } = await up.json()
      const r = await apiFetch('/api/entries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pageNum, type: 'photo', content: url, x: 50, y: 45, width: 55, rotation: 0, size: 1, color: 'default' }),
      })
      const e: PageEntry = await r.json()
      updateEntries(v => [...v, e])
      setSelectedId(e.id)
    } catch {
      alert(t('err-photo'))
    } finally {
      setUploading(false)
    }
  }

  function openTextEditor(id: number) {
    const e = entriesRef.current.find(x => x.id === id)
    if (!e) return
    setTextEdit({ id, content: e.content, size: e.size, color: e.color, font: e.font ?? '' })
  }

  async function saveTextEdit() {
    if (!textEdit) return
    const { id, content, size, color, font } = textEdit
    patchLocal(id, { content, size, color, font })
    await apiFetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, size, color, font }),
    })
    setTextEdit(null)
  }

  async function addSheet() {
    if (!settings) return
    const r = await apiFetch('/api/sheets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'add' }),
    })
    const s: Settings = await r.json()
    setSettings(s)
    setSelectedId(null)
    /* Nos quedamos en la página actual: antes saltaba al final y parecía
       que «la página se cambia sola» */
    showToast(t('toast-sheet'))
  }

  function openSettings() {
    if (!settings) return
    setSettingsDraft({
      title: settings.title,
      name1: settings.name1,
      name2: settings.name2,
      startDate: typeof settings.startDate === 'string' ? settings.startDate.slice(0, 10) : '',
      palette: settings.palette || 'rosa',
      bgStyle: settings.bgStyle || 'estrellas',
      iconTheme: settings.iconTheme === 'manos' ? 'manos' : 'libro',
    })
    setSettingsOpen(true)
  }

  async function saveSettings() {
    if (!settingsDraft) return
    const r = await apiFetch('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(settingsDraft),
    })
    const s: Settings = await r.json()
    setSettings(s)
    applyIconTheme(s.iconTheme === 'manos' ? 'manos' : 'libro')
    setSettingsOpen(false)
  }

  /* ---- La cuenta: código de pareja y salir ---- */
  async function regenInvite() {
    const r = await apiFetch('/api/auth/invite', { method: 'POST' })
    if (!r.ok) return
    const j = await r.json()
    setMe(m => (m ? { ...m, inviteCode: typeof j.inviteCode === 'string' ? j.inviteCode : null } : m))
  }

  /* Cerrar el grupo: el código deja de funcionar y desaparece de la app */
  async function closeGroup() {
    const r = await apiFetch('/api/auth/group-close', { method: 'POST' })
    if (!r.ok) return
    setMe(m => (m ? { ...m, inviteCode: null } : m))
    showToast(t('acct-link-ok'))
  }

  /* ---- Chat del libro ----
     Mientras la pestaña Personas esté abierta, pregunta cada 4 s si hay
     mensajes nuevos. Enviar no necesita palabra secreta: es solo conversar. */
  async function loadChat() {
    try {
      const r = await apiFetch('/api/chat')
      if (!r.ok) return
      const j = await r.json()
      if (Array.isArray(j.messages)) {
        setChatMsgs(
          j.messages.map((m: { id: number; name: string; text: string; mine: boolean }) => ({
            id: m.id,
            name: m.name,
            text: m.text,
            mine: Boolean(m.mine),
          }))
        )
      }
    } catch {
      /* sin conexión: se reintenta en el siguiente ciclo */
    }
  }

  async function sendChat() {
    const text = chatText.trim()
    if (!text) return
    setChatText('')
    try {
      const r = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (r.ok) await loadChat()
    } catch {
      /* el mensaje se pierde si no hay red; no rompe la app */
    }
  }

  useEffect(() => {
    if (tab !== 'personas') return
    loadChat()
    const iv = setInterval(loadChat, 4000)
    return () => clearInterval(iv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, bootKey])

  useEffect(() => {
    const el = chatScroll.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chatMsgs])

  /* Ganar monedas al terminar un minijuego (el servidor calcula y guarda) */
  async function earnCoins(game: GameId, score: number) {
    try {
      const r = await apiFetch('/api/games/score', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ game, score }),
      })
      if (!r.ok) return
      const j = await r.json()
      if (typeof j?.total === 'number') setCoins(j.total)
      if (typeof j?.coins === 'number' && j.coins > 0) showToast(t('coins-earned', { n: j.coins }))
    } catch {
      /* sin conexión: el puntaje se pierde pero la app sigue */
    }
  }

  /* Comprar un sticker de la tienda con monedas. Devuelve true si quedó */
  async function buyItem(itemId: string): Promise<boolean> {
    try {
      const r = await apiFetch('/api/shop/buy', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itemId }),
      })
      if (!r.ok) return false
      const j = await r.json()
      if (typeof j?.total === 'number') setCoins(j.total)
      setOwned(o => (o.includes(itemId) ? o : [...o, itemId]))
      if (!j?.already) showToast(t('bought-toast'))
      return true
    } catch {
      return false
    }
  }

  /* Unirse al libro de la pareja con su código (ahora es DESPUÉS de
     registrarse, no en el registro) */
  async function doLink() {
    const code = linkCode.trim().toUpperCase()
    if (!code) return
    try {
      const r = await apiFetch('/api/auth/link', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const j = await r.json().catch(() => null)
      if (r.ok && j?.ok) {
        setLinkMsg({ ok: true, text: t('acct-link-ok') })
        setLinkCode('')
        showToast(t('acct-link-ok'))
        setSettingsOpen(false)
        setBootKey(k => k + 1) // recarga el libro ya unido
      } else {
        setLinkMsg({ ok: false, text: t('acct-link-err') })
      }
    } catch {
      setLinkMsg({ ok: false, text: t('acct-link-err') })
    }
  }

  async function doLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {}
    setMe(null)
    setSettings(null)
    setEntries([])
    setEditMode(false)
    setSelectedId(null)
    setSettingsOpen(false)
    setNeedAuth(true)
  }

  /* ---- Corazones flotantes decorativos ---- */
  const hearts = useMemo(
    () =>
      Array.from({ length: 14 }, () => ({
        left: Math.random() * 100,
        size: 10 + Math.random() * 14,
        dur: 12 + Math.random() * 10,
        delay: -Math.random() * 20,
        op: 0.2 + Math.random() * 0.35,
      })),
    []
  )

  if (needAuth) {
    return <AuthScreen onDone={() => setBootKey(k => k + 1)} />
  }

  if (error) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="boot-heart">
            <img src={iconFile(localIcon())} alt="" draggable={false} />
          </div>
          <p className="cursive">{t('boot-title')}</p>
          <p className="err">{t('boot-body')}</p>
          <button className="btn-primary" onClick={() => setBootKey(k => k + 1)}>
            {t('retry')}
          </button>
        </div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="boot-heart">
            <img src={iconFile(localIcon())} alt="" draggable={false} />
          </div>
          <p className="cursive">{t('boot-loading')}</p>
        </div>
      </div>
    )
  }

  const days = Math.max(1, Math.floor((Date.now() - new Date(settings.startDate).getTime()) / 86400000))
  const selected = entries.find(e => e.id === selectedId) ?? null

  return (
    <div className="app-root" data-pal={settings.palette || 'rosa'}>
      <SpaceBackground />

      {/* Fondos extra: planetas flotando o el universo girando (elegidos en Ajustes).
          El movimiento es CSS puro: nadie tiene que crear las animaciones a mano. */}
      {settings.bgStyle && settings.bgStyle !== 'estrellas' && (
        <div className={`bg-extra bg-${settings.bgStyle}`} aria-hidden>
          {settings.bgStyle === 'planetas' ? (
            <>
              <span className="planet p1" />
              <span className="planet p2" />
              <span className="planet p3" />
              <span className="planet p4" />
            </>
          ) : (
            <>
              <span className="galaxy-core" />
              <span className="galaxy-spiral s1" />
              <span className="galaxy-spiral s2" />
            </>
          )}
        </div>
      )}

      {/* Botón del idioma (globo): visible siempre, también con el libro cerrado */}
      <div className="lang-wrap">
        <button className="lang-btn" onClick={() => setLangOpen(v => !v)} title={t('lang-title')} aria-label={t('lang-title')}>
          <Globe />
        </button>
        {langOpen && (
          <div className="lang-menu" role="menu">
            {LANGS.map(([code, name]) => (
              <button
                key={code}
                className={lang === code ? 'on' : ''}
                onClick={() => {
                  pickLang(code)
                  setLangOpen(false)
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="hearts-layer" aria-hidden>
        {hearts.map((h, i) => (
          <div
            key={i}
            className="float-heart"
            style={{
              left: `${h.left}%`,
              width: h.size,
              height: h.size,
              animationDuration: `${h.dur}s`,
              animationDelay: `${h.delay}s`,
              ['--op' as string]: h.op,
            }}
          >
            <Heart />
          </div>
        ))}
      </div>

      <header className="hud hud-top">
        <h1 className="hud-title cursive">{settings.title}</h1>
        <div className="hud-names">
          {settings.name1} &nbsp;&amp;&nbsp; {settings.name2}
        </div>
        <div className="day-pill">
          <Heart className="dp-heart" /> {t('days-pill', { n: days })}
        </div>
        {editMode && <div className="edit-banner">{t('edit-banner')}</div>}
      </header>

      {/* Aviso para conectar a la pareja DESPUÉS de que ambos crearon cuenta */}
      {me && !me.partner && (
        <div className="link-banner">
          <span>{t('link-banner')}</span>
          <button onClick={() => { setLinkMsg(null); setSettingsOpen(true) }}>{t('acct-link-btn')}</button>
        </div>
      )}

      {tab === 'libro' ? (
        <main className="stage">
        {/* Envoltura del vaivén: la animación vive FUERA del mundo 3D.
          En el iPad (Safari) una animación de transform sobre la cadena
          preserve-3d aplasta el orden de profundidad y las letras de las
          páginas escondidas se "saltan" encima de la página visible. */}
        <div className="scene-float">
        <div className={`scene ${singlePage ? (spSide === 'L' ? 'scene-sp-l' : 'scene-sp-r') : f === 0 ? 'scene-closed' : ''} ${panning ? 'scene-pan' : ''}`}>
          <div className="book-glow" aria-hidden />
          <div className="book-float">
            <Book
              settings={settings}
              entries={entries}
              f={f}
              flipping={flipping}
              editMode={editMode}
              selectedId={selectedId}
              openAddFor={openAddFor ? openAddFor.pageNum : null}
              onOpenAdd={openAddMenu}
              onSelect={setSelectedId}
              onPatchLocal={patchLocal}
              onSaveEntry={saveEntry}
              onAddEntry={addEntry}
              onPhotoPick={onPhotoPick}
              onOpenTextEditor={openTextEditor}
              onOpenPhoto={setLightbox}
              onCoverClick={() => flipTo(1)}
              onFlipPage={flipTo}
              singlePage={singlePage}
            />
          </div>
          <div className="book-shadow" aria-hidden />
        </div>
        </div>
      {tab === 'libro' && f > 0 && (
        <>
          <button
            className={`flip-zone left ${f === 0 || flipping ? 'off' : ''}`}
              onClick={() => flipTo(-1)}
              aria-label={t('prev-page')}
            >
              <ChevronLeft />
            </button>
            <button
              className={`flip-zone right ${f > S || flipping ? 'off' : ''}`}
              onClick={() => flipTo(1)}
              aria-label={t('next-page')}
            >
              <ChevronRight />
            </button>
          </>
        )}
        </main>
      ) : tab === 'juegos' ? (
        <main className="games-stage">
          <GamesHub lang={lang} coins={coins} owned={owned} shopItems={SHOP_ITEMS} onEarn={earnCoins} onBuy={buyItem} />
        </main>
      ) : (
        <main className="people-stage">
          <div className="people-card">
            <h3 className="cursive">{t('people-title')}</h3>
            {(me?.members ?? []).map((n, i) => (
              <div className="member-row" key={i}>
                <span className="m-avatar">{n.slice(0, 1).toUpperCase()}</span>
                <span className="m-name">{n}</span>
                {me && n === me.displayName && <span className="m-you">{t('people-you')}</span>}
              </div>
            ))}
            <p className="people-total">{t('people-total', { n: (me?.members ?? []).length })}</p>
          </div>
          <div className="people-card chat-box">
            <h3 className="cursive">{t('chat-title')}</h3>
            <div className="chat-msgs" ref={chatScroll}>
              {chatMsgs.length === 0 ? (
                <p className="chat-empty">{t('chat-empty')}</p>
              ) : (
                chatMsgs.map(m => (
                  <div key={m.id} className={`chat-msg ${m.mine ? 'mine' : ''}`}>
                    <span className="cm-name">{m.name}</span>
                    <span className="cm-text">{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <div className="chat-input-row">
              <input
                value={chatText}
                placeholder={t('chat-ph')}
                maxLength={500}
                onChange={ev => setChatText(ev.target.value)}
                onKeyDown={ev => {
                  if (ev.key === 'Enter' && !ev.shiftKey) {
                    ev.preventDefault()
                    sendChat()
                  }
                }}
              />
              <button className="chat-send" disabled={!chatText.trim()} onClick={sendChat} title={t('chat-title')} aria-label={t('chat-title')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13" />
                  <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* Barra inferior con secciones, como las apps: Libro · Juegos · Ajustes */}
      {!editMode && (
        <nav className="tabbar" aria-label="Secciones">
          <button className={tab === 'libro' ? 'on' : ''} onClick={() => setTab('libro')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 5h6a4 4 0 0 1 4 4v11a3.5 3.5 0 0 0-3.5-3H2z" />
              <path d="M22 5h-6a4 4 0 0 0-4 4" />
              <path d="M22 5v12l-6 0" />
            </svg>
            <span>{t('tab-book')}</span>
          </button>
          <button className={tab === 'juegos' ? 'on' : ''} onClick={() => setTab('juegos')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2.5" y="7.5" width="19" height="10" rx="5" />
              <path d="M8 11v3M6.5 12.5h3" />
              <circle cx="15.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
              <circle cx="17.8" cy="14" r="1.1" fill="currentColor" stroke="none" />
            </svg>
            <span>{t('tab-games')}</span>
          </button>
          <button className={tab === 'personas' ? 'on' : ''} onClick={() => setTab('personas')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="8" r="3.4" />
              <path d="M2.8 20c.6-3.6 3.1-5.6 6.2-5.6s5.6 2 6.2 5.6" />
              <circle cx="17.4" cy="9.4" r="2.6" />
              <path d="M15.6 14.9c2.9-.3 5.3 1.3 5.9 4.4" />
            </svg>
            <span>{t('tab-people')}</span>
          </button>
          <button onClick={() => guardAndDo('settings')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.1 2.1M16.9 16.9L19 19M19 5l-2.1 2.1M7.1 16.9L5 19" />
            </svg>
            <span>{t('tab-settings')}</span>
          </button>
        </nav>
      )}

      {tab === 'libro' && f === 0 && !flipping && <div className="open-hint cursive">{t('open-hint')}</div>
      }

      {tab === 'libro' && f > 0 && (
        <footer className="hud hud-bottom">
          <button className="tb-btn" disabled={f === 0 || !!flipping} onClick={() => flipTo(-1)} title={t('t-prev')}>
            <ChevronLeft />
          </button>
          <span className="page-ind">{f === 0 ? t('page-ind-cover') : f === S + 1 ? t('page-ind-back') : t('page-ind-sheet', { n: f, m: S + 1 })}</span>
          <button className="tb-btn" disabled={f > S || !!flipping} onClick={() => flipTo(1)} title={t('t-next')}>
            <ChevronRight />
          </button>
          <span className="tb-sep" />
          <button className="tb-btn" onClick={() => setZoomClamped(zoom - 0.1)} title={t('zoom-out-t')}>
            <ZoomOut />
          </button>
          <span className="zoom-val">{Math.round(zoom * 100)}%</span>
          <button className="tb-btn" onClick={() => setZoomClamped(zoom + 0.1)} title={t('zoom-in-t')}>
            <ZoomIn />
          </button>
          <span className="tb-sep" />
          <button
            className={`tb-btn ${editMode ? 'active' : ''}`}
            onClick={() => guardAndDo('edit')}
            title={t('edit-mode-t')}
          >
            <Pencil />
          </button>
          <button className="tb-btn" onClick={() => guardAndDo('sheet')} title={t('new-sheet-t')}>
            <Plus />
          </button>
          <button className="tb-btn" onClick={() => guardAndDo('settings')} title={t('settings-t')}>
            <Gear />
          </button>
        </footer>
      )}

      {selected && editMode && (
        <div className="sel-panel">
          <span className="sel-label">
            {selected.type === 'text' ? t('type-text') : selected.type === 'photo' ? t('type-photo') : selected.type === 'sticker' ? t('type-sticker') : t('type-date')}
          </span>
          {selected.type === 'text' && (
            <button className="tb-btn small" onClick={() => openTextEditor(selected.id)} title={t('edit-text-t')}>
              <Pencil />
            </button>
          )}
          <label className="sel-slider">
            {t('label-width')}
            <input
              type="range"
              min={8}
              max={95}
              value={selected.width}
              onChange={ev => patchLocal(selected.id, { width: Number(ev.target.value) })}
              onPointerUp={() => saveEntry(selected.id)}
              onBlur={() => saveEntry(selected.id)}
            />
          </label>
          <label className="sel-slider">
            {t('label-rotate')}
            <input
              type="range"
              min={-45}
              max={45}
              value={selected.rotation}
              onChange={ev => patchLocal(selected.id, { rotation: Number(ev.target.value) })}
              onPointerUp={() => saveEntry(selected.id)}
              onBlur={() => saveEntry(selected.id)}
            />
          </label>
          {(selected.type === 'text' || selected.type === 'date') && (
            <label className="sel-slider">
              {t('label-size')}
              <input
                type="range"
                min={2}
                max={8}
                step={0.2}
                value={selected.size}
                onChange={ev => patchLocal(selected.id, { size: Number(ev.target.value) })}
                onPointerUp={() => saveEntry(selected.id)}
                onBlur={() => saveEntry(selected.id)}
              />
            </label>
          )}
          <button className="tb-btn danger" onClick={() => deleteEntry(selected.id)} title={t('delete-t')}>
            <Trash />
          </button>
          <button className="tb-btn" onClick={() => setSelectedId(null)} title={t('done-t')}>
            <Close />
          </button>
        </div>
      )}

      {openAddFor && (
        <div
          className="add-menu"
          style={{ left: openAddFor.x, top: openAddFor.y }}
          onClick={ev => ev.stopPropagation()}
        >
          <button onClick={() => addEntry(openAddFor.pageNum, 'text')}>
            <Pencil /> {t('type-text')}
          </button>
          <button onClick={() => onPhotoPick(openAddFor.pageNum)}>
            <ImageIcon /> {t('type-photo')}
          </button>
          <button onClick={() => addEntry(openAddFor.pageNum, 'sticker')}>
            <Heart /> {t('type-sticker')}
          </button>
          <button onClick={() => addEntry(openAddFor.pageNum, 'date')}>
            <Calendar /> {t('type-date')}
          </button>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onPhotoFile} />
      {uploading && <div className="uploading-pill">{t('uploading')}</div>}
      {toast && <div className="uploading-pill">{toast}</div>}

      {textEdit && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setTextEdit(null) }}>
          <div className="modal">
            <h3 className="cursive">{t('write-title')}</h3>
            <textarea
              rows={5}
              value={textEdit.content}
              onChange={ev => setTextEdit({ ...textEdit, content: ev.target.value })}
              placeholder={t('write-placeholder')}
            />
            <label className="sel-slider" style={{ marginTop: 12 }}>
              {t('label-size')}
              <input
                type="range"
                min={2}
                max={8}
                step={0.2}
                value={textEdit.size}
                onChange={ev => setTextEdit({ ...textEdit, size: Number(ev.target.value) })}
              />
            </label>
            <div className="style-row">
              {[
                ['ink', 'color-ink'],
                ['pink', 'color-pink'],
                ['gold', 'color-gold'],
              ].map(([c, key]) => (
                <button key={c} className={`style-chip ${textEdit.color === c ? 'on' : ''}`} onClick={() => setTextEdit({ ...textEdit, color: c })}>
                  {t(key as Key)}
                </button>
              ))}
              {/* Color libre: el que ustedes quieran (rueda de color del móvil/PC) */}
              <button
                type="button"
                className={`style-chip has-hex ${textEdit.color.startsWith('#') ? 'on' : ''}`}
                style={{ ['--hex' as string]: textEdit.color.startsWith('#') ? textEdit.color : '#ffffff' }}
                onClick={() => (hexRef.current as HTMLInputElement | null)?.click()}
              >
                {t('color-free')}
                <input
                  ref={hexRef}
                  type="color"
                  value={textEdit.color.startsWith('#') ? textEdit.color : '#ff4f8b'}
                  onChange={ev => setTextEdit({ ...textEdit, color: ev.target.value })}
                  style={{ position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none' }}
                />
              </button>
            </div>
            {/* Tipo de letra: 6 estilos para los textos de las páginas */}
            <label className="sel-label" style={{ marginTop: 12 }}>
              {t('label-font')}
            </label>
            <div className="style-row">
              {([
                ['', 'font-cursive'],
                ['serif', 'font-serif'],
                ['hand', 'font-hand'],
                ['sans', 'font-sans'],
                ['mono', 'font-mono'],
                ['black', 'font-black'],
              ] as [string, Key][]).map(([f, key]) => (
                <button
                  key={key}
                  type="button"
                  className={`style-chip ${(textEdit.font || '') === f ? 'on' : ''}`}
                  onClick={() => setTextEdit({ ...textEdit, font: f })}
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setTextEdit(null)}>
                {t('cancel')}
              </button>
              <button className="btn-primary" onClick={saveTextEdit}>
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {stickerFor !== null && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setStickerFor(null) }}>
          <div className="modal">
            <h3 className="cursive">{t('sticker-title')}</h3>
            <StickerGrid onPick={pickSticker} />
          </div>
        </div>
      )}

      {settingsOpen && settingsDraft && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setSettingsOpen(false) }}>
          <div className="modal">
            <h3 className="cursive">{t('settings-title')}</h3>
            <label className="field">
              {t('f-title')}
              <input value={settingsDraft.title} onChange={ev => setSettingsDraft({ ...settingsDraft, title: ev.target.value })} />
            </label>
            <div className="field-row">
              <label className="field">
                {t('f-name1')}
                <input value={settingsDraft.name1} onChange={ev => setSettingsDraft({ ...settingsDraft, name1: ev.target.value })} />
              </label>
              <label className="field">
                {t('f-name2')}
                <input value={settingsDraft.name2} onChange={ev => setSettingsDraft({ ...settingsDraft, name2: ev.target.value })} />
              </label>
            </div>
            <label className="field">
              {t('f-date')}
              <input type="date" value={settingsDraft.startDate} onChange={ev => setSettingsDraft({ ...settingsDraft, startDate: ev.target.value })} />
            </label>

            {/* ---- Apariencia: fondo y paleta (se aplican al guardar) ---- */}
            <div className="ap-block">
              <h4>{t('ap-title')}</h4>
              <div className="chip-row">
                {BG_CHOICES.map(([id, label, chip]) => (
                  <button
                    key={id}
                    type="button"
                    title={t(label)}
                    aria-label={t(label)}
                    className={`ap-chip ${chip} ${settingsDraft.bgStyle === id ? 'on' : ''}`}
                    onClick={() => setSettingsDraft({ ...settingsDraft, bgStyle: id })}
                  />
                ))}
              </div>
              <h4>{t('ap-palette')}</h4>
              <div className="chip-row">
                {PAL_CHOICES.map(([id, c1, c2]) => (
                  <button
                    key={id}
                    type="button"
                    title={t(`pal-${id}` as Key)}
                    aria-label={t(`pal-${id}` as Key)}
                    data-palid={id}
                    className={`ap-chip ${settingsDraft.palette === id ? 'on' : ''}`}
                    onClick={() => setSettingsDraft({ ...settingsDraft, palette: id })}
                  >
                    <span className="pal-dot" style={{ background: `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)` }} />
                  </button>
                ))}
              </div>
              <h4>{t('ap-icon')}</h4>
              <div className="chip-row icon-row">
                {(['libro', 'manos'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    title={t(id === 'manos' ? 'ap-icon-manos' : 'ap-icon-libro')}
                    aria-label={t(id === 'manos' ? 'ap-icon-manos' : 'ap-icon-libro')}
                    className={`icon-chip ${settingsDraft.iconTheme === id ? 'on' : ''}`}
                    onClick={() => setSettingsDraft({ ...settingsDraft, iconTheme: id })}
                  >
                    <img src={iconFile(id)} alt="" draggable={false} />
                  </button>
                ))}
              </div>
              <p className="ap-note">{t('ap-icon-note')}</p>
              <p className="ap-note">{t('ap-note')}</p>
            </div>

            {me && (
              <div className="acct">
                <div className="acct-divider" />
                <h4 className="acct-h">{t('acct-title')}</h4>
                <p className="acct-line">
                  <span className="acct-user-chip">{me.displayName}</span>
                  <span className="acct-username">@{me.username}</span>
                </p>
                <p className="acct-partner">
                  {me.partner ? t('acct-partner-with', { name: me.partner }) : t('acct-partner-none')}
                </p>
                {/* Código propio: se ve mientras la pareja no esté completa,
                    o mientras el grupo de amigos esté abierto (máx. 4) */}
                {me.inviteCode && (
                  <div className="acct-invite">
                    <span className="acct-invite-label">
                      {(me.members?.length ?? 0) >= 2 ? t('acct-group-invite') : t('acct-invite')}
                    </span>
                    <button
                      type="button"
                      className="code-pill"
                      title={t('acct-invite-hint')}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(me.inviteCode ?? '')
                        } catch {}
                        showToast(t('acct-copied'))
                      }}
                    >
                      {me.inviteCode}
                    </button>
                    <p className="acct-invite-hint">{t('acct-invite-hint')}</p>
                    {(me.members?.length ?? 0) >= 2 && (
                      <button type="button" className="btn-ghost acct-btn" onClick={closeGroup}>
                        {t('acct-group-close')}
                      </button>
                    )}
                  </div>
                )}
                {/* Unirse con el código del otro: DESPUÉS de crear la cuenta */}
                {!me.partner && (
                  <div className="acct-invite">
                    <span className="acct-invite-label">{t('acct-link-title')}</span>
                    <div className="acct-link-row">
                      <input
                        value={linkCode}
                        autoCapitalize="characters"
                        placeholder={t('acct-link-ph')}
                        onChange={ev => setLinkCode(ev.target.value.toUpperCase())}
                      />
                      <button type="button" className="btn-ghost acct-btn" onClick={doLink}>
                        {t('acct-link-btn')}
                      </button>
                    </div>
                    {linkMsg && <p className={linkMsg.ok ? 'acct-link-okmsg' : 'auth-err'}>{linkMsg.text}</p>}
                  </div>
                )}
                {/* Con pareja ya vinculada: invitar amigos al grupo (si cabe) */}
                {me.partner && (me.members?.length ?? 0) < 4 && !me.inviteCode && (
                  <button type="button" className="btn-ghost acct-btn" onClick={regenInvite}>
                    {t('acct-group-invite')}
                  </button>
                )}
                <a className="btn-ghost acct-btn" href="/api/backup" download>
                  {t('acct-backup')}
                </a>
                <button type="button" className="btn-ghost acct-btn acct-logout" onClick={doLogout}>
                  {t('logout')}
                </button>
              </div>
            )}

            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setSettingsOpen(false)}>
                {t('cancel')}
              </button>
              <button className="btn-primary" onClick={saveSettings}>
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {pwdAsk && (
        <div
          className="modal-overlay"
          onMouseDown={ev => {
            if (ev.target === ev.currentTarget) {
              setPwdAsk(null)
              setPwdValue('')
            }
          }}
        >
          <div className="modal">
            <h3 className="cursive">{t('pwd-title')}</h3>
            <p className="pwd-hint">{t('pwd-hint')}</p>
            <input
              type="password"
              value={pwdValue}
              autoFocus
              placeholder={t('pwd-placeholder')}
              onChange={ev => setPwdValue(ev.target.value)}
              onKeyDown={ev => {
                if (ev.key === 'Enter') submitPwd()
              }}
            />
            {pwdAsk.error && <p className="pwd-error">{pwdAsk.error}</p>}
            <div className="modal-actions">
              <button
                className="btn-ghost"
                onClick={() => {
                  setPwdAsk(null)
                  setPwdValue('')
                }}
              >
                {t('cancel')}
              </button>
              <button className="btn-primary" onClick={submitPwd}>
                {t('enter')}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        /* Solo se cierra si el toque cae en el fondo oscuro, no en la foto.
           Antes, el «click» que sigue al «pointerup» del toque que ABRÍA la
           foto llegaba aquí y la cerraba al instante: la foto aparecía y
           desaparecía en un parpadeo (parecía que no pasaba nada). */
        <div
          className="modal-overlay lightbox"
          onClick={ev => {
            if (ev.target === ev.currentTarget) setLightbox(null)
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt={t('alt-memory')} />
        </div>
      )}
    </div>
  )
}
