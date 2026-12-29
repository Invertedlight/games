import "./styles.css";
import { RANK_LABEL, isRed, type Card } from "./engine/cards";
import {
  applyKlondikeMove,
  autoCompleteKlondike,
  bestKlondikeDestination,
  canAutoCompleteKlondike,
  cloneKlondike,
  dealKlondike,
  drawKlondike,
  hintKlondike,
  klondikeFoundationTarget,
  type KlondikeSource,
  type KlondikeState,
} from "./engine/klondike";
import {
  applySpiderMove,
  bestSpiderDestination,
  cloneSpider,
  dealSpider,
  dealSpiderStock,
  hintSpider,
  type SpiderState,
} from "./engine/spider";
import {
  bestFreeCellDestination,
  cloneFreeCell,
  dealFreeCell,
  hintFreeCell,
  applyFreeCellAutoMoves,
  playFreeCellMove,
  setFreeCellAutoMove,
  type FreeCellSource,
  type FreeCellState,
} from "./engine/freecell";
import {
  loadSaves,
  loadSettings,
  loadStats,
  recordWin,
  saveSaves,
  saveSettings,
  saveStats,
  type SavedGame,
} from "./engine/storage";
import { winRate, type GameId, type GameStats, type Settings, type ThemeId } from "./engine/types";
import { playSound } from "./ui/audio";
import { foundationOrigins, startWinCelebration, stopWinCelebration } from "./ui/celebrate";
import { suitSvg } from "./ui/suits";

type AnyState = KlondikeState | SpiderState | FreeCellState;

interface Session {
  game: GameId;
  state: AnyState;
  history: AnyState[];
  elapsedMs: number;
  runningSince: number | null;
  counted: boolean;
  wonRecorded: boolean;
}

const app = document.querySelector<HTMLDivElement>("#app")!;
let settings: Settings = loadSettings();
let stats: Record<GameId, GameStats> = loadStats();
let session: Session;
let toastTimer = 0;
let hintTimer = 0;
let winDialogTimer = 0;
let drag: DragState | null = null;
let lastTap = { time: 0, key: "" };

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  source: SourceRef;
  cards: Card[];
  originLeft: number;
  originTop: number;
}

type SourceRef =
  | { game: "klondike"; from: KlondikeSource }
  | { game: "spider"; fromCol: number; index: number }
  | { game: "freecell"; from: FreeCellSource };

function cloneState(state: AnyState): AnyState {
  if (state.game === "klondike") return cloneKlondike(state);
  if (state.game === "spider") return cloneSpider(state);
  return cloneFreeCell(state);
}

function freshState(game: GameId, seed?: number): AnyState {
  if (game === "klondike") return dealKlondike(settings.klondikeDraw, seed);
  if (game === "spider") return dealSpider(settings.spiderSuits, seed);
  return applyFreeCellAutoMoves(dealFreeCell(settings.freecellAutoMove, seed), false);
}

function startSession(game: GameId, state: AnyState, counted: boolean, history: AnyState[] = [], elapsedMs = 0, wonRecorded = false): Session {
  return {
    game,
    state,
    history,
    elapsedMs,
    runningSince: null,
    counted,
    wonRecorded,
  };
}

function currentElapsed(): number {
  if (session.runningSince === null) return session.elapsedMs;
  return session.elapsedMs + (Date.now() - session.runningSince);
}

function ensureTimer(): void {
  if (session.state.won || session.runningSince !== null) return;
  session.runningSince = Date.now();
}

function pauseTimer(): void {
  if (session.runningSince === null) return;
  session.elapsedMs = currentElapsed();
  session.runningSince = null;
}

function persist(): void {
  pauseIfHidden();
  const saves = loadSaves();
  saves.current = session.game;
  saves.games[session.game] = {
    game: session.game,
    state: session.state,
    history: session.history.slice(-200),
    elapsedMs: currentElapsed(),
    counted: session.counted,
  } as SavedGame;
  saveSaves(saves);
  saveSettings(settings);
  saveStats(stats);
}

function pauseIfHidden(): void {
  if (document.hidden) pauseTimer();
}

function markPlayed(): void {
  if (session.counted) return;
  stats[session.game] = { ...stats[session.game], played: stats[session.game].played + 1 };
  session.counted = true;
}

function noteWin(): boolean {
  if (!session.state.won || session.wonRecorded) return false;
  pauseTimer();
  stats[session.game] = recordWin(stats[session.game], currentElapsed(), session.state.moves);
  session.wonRecorded = true;
  playSound("win", settings.sound);
  return true;
}

function commit(next: AnyState, sound: "place" | "foundation" | "deal" | "flip" = "place"): void {
  session.history.push(cloneState(session.state));
  session.state = next;
  markPlayed();
  ensureTimer();
  playSound(sound, settings.sound);
  const wonNow = noteWin();
  persist();
  render();
  if (wonNow) celebrate();
}

function stopWinUi(): void {
  window.clearTimeout(winDialogTimer);
  winDialogTimer = 0;
  stopWinCelebration();
}

function newDeal(game = session.game): void {
  stopWinUi();
  closeDialog();
  pauseTimer();
  persist();
  settings.lastGame = game;
  session = startSession(game, freshState(game), false);
  persist();
  render();
}

function restartDeal(): void {
  stopWinUi();
  closeDialog();
  pauseTimer();
  const seed = session.state.seed;
  session = startSession(session.game, freshState(session.game, seed), session.counted);
  persist();
  render();
}

function undo(): void {
  const previous = session.history.pop();
  if (!previous) return;
  stopWinUi();
  closeDialog();
  session.state = previous;
  session.wonRecorded = previous.won;
  persist();
  playSound("flip", settings.sound);
  render();
}

function switchGame(game: GameId): void {
  if (game === session.game) return;
  stopWinUi();
  closeDialog();
  pauseTimer();
  persist();
  settings.lastGame = game;
  const saved = loadSaves().games[game];
  if (saved && saved.game === game) {
    session = startSession(game, saved.state, saved.counted, saved.history as AnyState[], saved.elapsedMs, saved.state.won);
  } else {
    session = startSession(game, freshState(game), false);
  }
  persist();
  render();
}

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function showToast(message: string): void {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2400);
}

function celebrate(): void {
  stopWinUi();
  const kind = startWinCelebration({
    foundations: session.state.foundations,
    origins: foundationOrigins(),
  });
  const delay = kind ? 1400 : 0;
  winDialogTimer = window.setTimeout(() => {
    winDialogTimer = 0;
    showWinDialog();
  }, delay);
}

function showWinDialog(): void {
  openDialog(
    `
    <h2>You won</h2>
    <p>${labelFor(session.game)} cleared in ${formatTime(currentElapsed())} and ${session.state.moves} moves.</p>
    <div class="row-actions">
      <button data-action="new">New Deal</button>
      <button data-action="close-dialog">Keep looking</button>
    </div>
  `,
    "win-overlay",
  );
}

function labelFor(game: GameId): string {
  if (game === "klondike") return "Klondike";
  if (game === "spider") return "Spider";
  return "FreeCell";
}

function cardHtml(card: Card, extra = ""): string {
  if (!card.faceUp) return `<div class="card back ${extra}" data-card="${card.id}"></div>`;
  const color = isRed(card.suit) ? "red" : "black";
  return `<div class="card face ${color} ${extra}" data-card="${card.id}">
    <div class="corner tl"><span class="rank">${RANK_LABEL[card.rank]}</span>${suitSvg(card.suit)}</div>
    <div class="pip">${suitSvg(card.suit)}</div>
    <div class="corner br"><span class="rank">${RANK_LABEL[card.rank]}</span>${suitSvg(card.suit)}</div>
  </div>`;
}

function emptySlot(label: string): string {
  return `<div class="empty-slot">${label}</div>`;
}

function columnsFor(game: GameId): number {
  if (game === "spider") return 10;
  if (game === "freecell") return 8;
  return 7;
}

function fitCards(): void {
  const board = document.querySelector<HTMLElement>(".board");
  if (!board) return;
  const cols = columnsFor(session.game);
  const narrow = board.clientWidth < 700;
  const gap = narrow ? (cols >= 10 ? 3 : 5) : 10;
  const width = Math.floor((board.clientWidth - gap * (cols + 1)) / cols);
  const maxW = narrow ? 78 : 96;
  const cardW = Math.max(28, Math.min(maxW, width));
  const cardH = Math.round(cardW * 1.42);
  document.documentElement.style.setProperty("--card-w", `${cardW}px`);
  document.documentElement.style.setProperty("--card-h", `${cardH}px`);
  document.documentElement.style.setProperty("--gap", `${gap}px`);
  document.documentElement.style.setProperty("--cols", String(cols));
}

function fanOffsets(pile: Card[], available: number): number[] {
  const cardH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--card-h"));
  const down = Math.max(8, cardH * 0.12);
  let up = Math.max(14, cardH * 0.26);
  const offsets: number[] = [];
  let y = 0;
  pile.forEach((card, index) => {
    offsets.push(y);
    if (index < pile.length - 1) y += card.faceUp ? up : down;
  });
  const needed = y + cardH;
  if (needed > available && pile.length > 1) {
    const scale = Math.max(0.42, (available - cardH) / Math.max(1, y));
    return offsets.map((value) => value * scale);
  }
  return offsets;
}

function renderTableau(piles: Card[][], sourceName: string): string {
  return piles
    .map((pile, col) => {
      const cards = pile
        .map(
          (card, index) =>
            `<div class="tableau-card" data-source="${sourceName}" data-col="${col}" data-index="${index}" style="top:0">${cardHtml(card)}</div>`,
        )
        .join("");
      return `<div class="pile" data-drop="tableau" data-col="${col}">${pile.length ? cards : emptySlot("")}</div>`;
    })
    .join("");
}

function renderBoard(): string {
  const state = session.state;
  if (state.game === "klondike") {
    const wasteCards = state.waste.slice(-Math.max(1, state.drawCount === 3 ? 3 : 1));
    const wasteHtml = state.waste.length
      ? wasteCards
          .map((card, i) => {
            const top = i === wasteCards.length - 1;
            return `<div class="waste-card" data-source="${top ? "waste" : ""}" style="left:${i * 16}px">${cardHtml(card)}</div>`;
          })
          .join("")
      : emptySlot("");
    return `
      <div class="row top-row">
        <div class="slot" data-source="stock">${state.stock.length ? cardHtml({ ...state.stock[state.stock.length - 1], faceUp: false }) : emptySlot("↻")}</div>
        <div class="slot waste-slot" data-drop="waste">${wasteHtml}</div>
        <div></div>
        ${state.foundations
          .map(
            (pile, index) =>
              `<div class="slot" data-drop="foundation" data-foundation="${index}" data-col="${index}" data-source="${pile.length ? "foundation" : ""}" data-index="${index}">${
                pile.length ? cardHtml(pile[pile.length - 1]) : emptySlot("A")
              }</div>`,
          )
          .join("")}
      </div>
      <div class="row tableau-row">${renderTableau(state.tableau, "tableau")}</div>
    `;
  }

  if (state.game === "spider") {
    const foundations = Array.from({ length: 8 }, (_, index) => {
      const pile = state.foundations[index];
      return `<div class="slot" data-foundation="${index}">${pile ? cardHtml(pile[pile.length - 1]) : emptySlot("")}</div>`;
    });
    return `
      <div class="row top-row">
        <div class="slot" data-source="stock">${state.stock.length ? cardHtml({ id: "stock", suit: "spades", rank: 1, faceUp: false }) : emptySlot("")}</div>
        <div></div>
        ${foundations.join("")}
      </div>
      <div class="row tableau-row">${renderTableau(state.tableau, "tableau")}</div>
    `;
  }

  return `
    <div class="row top-row">
      ${state.freeCells
        .map(
          (card, index) =>
            `<div class="slot" data-drop="freecell" data-col="${index}" data-source="${card ? "freecell" : ""}" data-index="${index}">${
              card ? cardHtml(card) : emptySlot("")
            }</div>`,
        )
        .join("")}
      ${state.foundations
        .map(
          (pile, index) =>
            `<div class="slot" data-drop="foundation" data-foundation="${index}" data-col="${index}" data-source="${pile.length ? "foundation" : ""}" data-index="${index}">${
              pile.length ? cardHtml(pile[pile.length - 1]) : emptySlot("A")
            }</div>`,
        )
        .join("")}
    </div>
    <div class="row tableau-row">${renderTableau(state.tableau, "tableau")}</div>
  `;
}

function modeControls(): string {
  if (session.game === "klondike") {
    return `<div class="modes">
      <button data-action="draw-1" class="${settings.klondikeDraw === 1 ? "active" : ""}">Draw 1</button>
      <button data-action="draw-3" class="${settings.klondikeDraw === 3 ? "active" : ""}">Draw 3</button>
    </div>`;
  }
  if (session.game === "spider") {
    return `<div class="modes">
      <button data-action="suits-1" class="${settings.spiderSuits === 1 ? "active" : ""}">1 Suit</button>
      <button data-action="suits-2" class="${settings.spiderSuits === 2 ? "active" : ""}">2 Suit</button>
      <button data-action="suits-4" class="${settings.spiderSuits === 4 ? "active" : ""}">4 Suit</button>
    </div>`;
  }
  const on = session.state.game === "freecell" ? session.state.autoMove : settings.freecellAutoMove;
  return `<div class="modes"><button data-action="automove" class="${on ? "active" : ""}">Safe auto-move ${on ? "on" : "off"}</button></div>`;
}

function render(): void {
  document.documentElement.dataset.theme = settings.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--felt").trim() || "#0d5c3d");

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand"><strong>Solitaire</strong><span>Klondike · Spider · FreeCell</span></div>
        <div class="switcher">
          <button data-action="game-klondike" class="${session.game === "klondike" ? "active" : ""}">Klondike</button>
          <button data-action="game-spider" class="${session.game === "spider" ? "active" : ""}">Spider</button>
          <button data-action="game-freecell" class="${session.game === "freecell" ? "active" : ""}">FreeCell</button>
        </div>
        ${modeControls()}
        <button data-action="stats">Stats</button>
        <button data-action="settings">Table</button>
      </header>
      <div class="toolbar">
        <div class="actions">
          <button data-action="undo" ${session.history.length ? "" : "disabled"}>Undo</button>
          <button data-action="hint">Hint</button>
          <button data-action="restart">Restart</button>
          <button data-action="new">New Deal</button>
        </div>
        <div class="meters"><span>Moves ${session.state.moves}</span><span id="timer">${formatTime(currentElapsed())}</span></div>
      </div>
      <main class="board">${renderBoard()}${
        session.state.game === "klondike" && canAutoCompleteKlondike(session.state)
          ? `<div class="banner"><span>Ready to finish</span><button data-action="autocomplete">Auto-complete</button></div>`
          : ""
      }</main>
    </div>
  `;
  fitCards();
  positionTableau();
  bindBoard();
}

function positionTableau(): void {
  const board = document.querySelector<HTMLElement>(".board");
  const row = document.querySelector<HTMLElement>(".tableau-row");
  if (!board || !row) return;
  const available = row.clientHeight;
  const piles =
    session.state.game === "klondike" || session.state.game === "spider" || session.state.game === "freecell"
      ? session.state.tableau
      : [];
  row.querySelectorAll<HTMLElement>(".pile").forEach((pileEl, col) => {
    const offsets = fanOffsets(piles[col] ?? [], available);
    pileEl.querySelectorAll<HTMLElement>(".tableau-card").forEach((cardEl, index) => {
      cardEl.style.position = "absolute";
      cardEl.style.top = `${offsets[index] ?? 0}px`;
      cardEl.style.left = "0";
      const inner = cardEl.querySelector<HTMLElement>(".card");
      if (inner) {
        inner.style.position = "relative";
      }
    });
  });
}

function sourceFromElement(el: HTMLElement): SourceRef | null {
  const host = el.closest<HTMLElement>("[data-source]");
  if (!host || !host.dataset.source) return null;
  const source = host.dataset.source;
  if (session.game === "klondike") {
    if (source === "waste") return { game: "klondike", from: { pile: "waste" } };
    if (source === "foundation") return { game: "klondike", from: { pile: "foundation", index: Number(host.dataset.index ?? host.dataset.col) } };
    if (source === "tableau") return { game: "klondike", from: { pile: "tableau", col: Number(host.dataset.col), index: Number(host.dataset.index) } };
  }
  if (session.game === "spider" && source === "tableau") {
    return { game: "spider", fromCol: Number(host.dataset.col), index: Number(host.dataset.index) };
  }
  if (session.game === "freecell") {
    if (source === "freecell") return { game: "freecell", from: { pile: "freecell", index: Number(host.dataset.index ?? host.dataset.col) } };
    if (source === "foundation") return { game: "freecell", from: { pile: "foundation", index: Number(host.dataset.index ?? host.dataset.col) } };
    if (source === "tableau") return { game: "freecell", from: { pile: "tableau", col: Number(host.dataset.col), index: Number(host.dataset.index) } };
  }
  return null;
}

function cardsForSource(source: SourceRef): Card[] {
  const state = session.state;
  if (source.game === "klondike" && state.game === "klondike") {
    if (source.from.pile === "waste") return state.waste.slice(-1);
    if (source.from.pile === "foundation") return state.foundations[source.from.index].slice(-1);
    return state.tableau[source.from.col].slice(source.from.index);
  }
  if (source.game === "spider" && state.game === "spider") return state.tableau[source.fromCol].slice(source.index);
  if (source.game === "freecell" && state.game === "freecell") {
    if (source.from.pile === "freecell") {
      const card = state.freeCells[source.from.index];
      return card ? [card] : [];
    }
    if (source.from.pile === "foundation") return state.foundations[source.from.index].slice(-1);
    return state.tableau[source.from.col].slice(source.from.index);
  }
  return [];
}

function tryMove(source: SourceRef, drop: HTMLElement | null): boolean {
  const state = session.state;
  if (source.game === "klondike" && state.game === "klondike") {
    if (!drop) return false;
    if (drop.dataset.drop === "foundation") {
      const next = applyKlondikeMove(state, { from: source.from, to: { pile: "foundation", index: Number(drop.dataset.col) } });
      if (!next) return false;
      commit(next, "foundation");
      return true;
    }
    if (drop.dataset.drop === "tableau") {
      const next = applyKlondikeMove(state, { from: source.from, to: { pile: "tableau", col: Number(drop.dataset.col) } });
      if (!next) return false;
      commit(next, "place");
      return true;
    }
    return false;
  }
  if (source.game === "spider" && state.game === "spider") {
    if (!drop || drop.dataset.drop !== "tableau") return false;
    const next = applySpiderMove(state, { fromCol: source.fromCol, index: source.index, toCol: Number(drop.dataset.col) });
    if (!next) return false;
    commit(next, next.foundations.length > state.foundations.length ? "foundation" : "place");
    return true;
  }
  if (source.game === "freecell" && state.game === "freecell") {
    if (!drop) return false;
    let to: { pile: "tableau"; col: number } | { pile: "freecell"; index: number } | { pile: "foundation"; index: number } | null = null;
    if (drop.dataset.drop === "tableau") to = { pile: "tableau", col: Number(drop.dataset.col) };
    if (drop.dataset.drop === "freecell") to = { pile: "freecell", index: Number(drop.dataset.col) };
    if (drop.dataset.drop === "foundation") to = { pile: "foundation", index: Number(drop.dataset.col) };
    if (!to) return false;
    const next = playFreeCellMove(state, { from: source.from, to });
    if (!next) return false;
    commit(next, to.pile === "foundation" ? "foundation" : "place");
    return true;
  }
  return false;
}

function smartMove(source: SourceRef): boolean {
  const state = session.state;
  if (source.game === "klondike" && state.game === "klondike") {
    const dest = bestKlondikeDestination(state, source.from);
    if (!dest) return false;
    const next = applyKlondikeMove(state, { from: source.from, to: dest });
    if (!next) return false;
    commit(next, dest.pile === "foundation" ? "foundation" : "place");
    return true;
  }
  if (source.game === "spider" && state.game === "spider") {
    const toCol = bestSpiderDestination(state, source.fromCol, source.index);
    if (toCol === null) return false;
    const next = applySpiderMove(state, { fromCol: source.fromCol, index: source.index, toCol });
    if (!next) return false;
    commit(next, next.foundations.length > state.foundations.length ? "foundation" : "place");
    return true;
  }
  if (source.game === "freecell" && state.game === "freecell") {
    const dest = bestFreeCellDestination(state, source.from);
    if (!dest) return false;
    const next = playFreeCellMove(state, { from: source.from, to: dest });
    if (!next) return false;
    commit(next, dest.pile === "foundation" ? "foundation" : "place");
    return true;
  }
  return false;
}

function sendToFoundation(source: SourceRef): boolean {
  const state = session.state;
  const cards = cardsForSource(source);
  if (cards.length !== 1) return false;
  if (source.game === "klondike" && state.game === "klondike") {
    const index = klondikeFoundationTarget(state, cards[0]);
    if (index === null) return false;
    const next = applyKlondikeMove(state, { from: source.from, to: { pile: "foundation", index } });
    if (!next) return false;
    commit(next, "foundation");
    return true;
  }
  if (source.game === "freecell" && state.game === "freecell") {
    const index = ["spades", "hearts", "diamonds", "clubs"].indexOf(cards[0].suit);
    const next = playFreeCellMove(state, { from: source.from, to: { pile: "foundation", index } });
    if (!next) return false;
    commit(next, "foundation");
    return true;
  }
  return false;
}

function handleStock(): void {
  const state = session.state;
  if (state.game === "klondike") {
    const next = drawKlondike(state);
    if (!next) {
      playSound("invalid", settings.sound);
      return;
    }
    commit(next, "deal");
    return;
  }
  if (state.game === "spider") {
    const result = dealSpiderStock(state);
    if ("error" in result) {
      showToast(result.error);
      playSound("invalid", settings.sound);
      return;
    }
    commit(result, "deal");
  }
}

function showHint(): void {
  document.querySelectorAll(".hint").forEach((el) => el.classList.remove("hint"));
  const state = session.state;
  if (state.game === "klondike") {
    const hint = hintKlondike(state);
    if (!hint) return showToast("No hint available.");
    if (hint === "draw") {
      document.querySelector("[data-source=stock]")?.classList.add("hint");
    } else {
      highlightKlondike(hint.from, hint.to);
    }
  } else if (state.game === "spider") {
    const hint = hintSpider(state);
    if (!hint) return showToast("No hint available.");
    if (hint === "deal") document.querySelector("[data-source=stock]")?.classList.add("hint");
    else {
      document.querySelector(`.tableau-card[data-col="${hint.fromCol}"][data-index="${hint.index}"]`)?.classList.add("hint");
      document.querySelector(`.pile[data-col="${hint.toCol}"]`)?.classList.add("hint");
    }
  } else {
    const hint = hintFreeCell(state);
    if (!hint) return showToast("No hint available.");
    highlightFreeCell(hint.from, hint.to);
  }
  window.clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => document.querySelectorAll(".hint").forEach((el) => el.classList.remove("hint")), 1800);
}

function highlightKlondike(from: KlondikeSource, to: { pile: string; col?: number; index?: number }): void {
  if (from.pile === "waste") document.querySelector(".waste-slot")?.classList.add("hint");
  if (from.pile === "tableau") document.querySelector(`.tableau-card[data-col="${from.col}"][data-index="${from.index}"]`)?.classList.add("hint");
  if (from.pile === "foundation") document.querySelector(`.slot[data-drop="foundation"][data-col="${from.index}"]`)?.classList.add("hint");
  if (to.pile === "tableau") document.querySelector(`.pile[data-col="${to.col}"]`)?.classList.add("hint");
  if (to.pile === "foundation") document.querySelector(`.slot[data-drop="foundation"][data-col="${to.index}"]`)?.classList.add("hint");
}

function highlightFreeCell(from: FreeCellSource, to: { pile: string; col?: number; index?: number }): void {
  if (from.pile === "tableau") document.querySelector(`.tableau-card[data-col="${from.col}"][data-index="${from.index}"]`)?.classList.add("hint");
  if (from.pile === "freecell") document.querySelector(`.slot[data-drop="freecell"][data-col="${from.index}"]`)?.classList.add("hint");
  if (to.pile === "tableau") document.querySelector(`.pile[data-col="${to.col}"]`)?.classList.add("hint");
  if (to.pile === "foundation") document.querySelector(`.slot[data-drop="foundation"][data-col="${to.index}"]`)?.classList.add("hint");
  if (to.pile === "freecell") document.querySelector(`.slot[data-drop="freecell"][data-col="${to.index}"]`)?.classList.add("hint");
}

function bindBoard(): void {
  const board = document.querySelector<HTMLElement>(".board");
  if (!board) return;
  board.addEventListener("pointerdown", onPointerDown);
}

function onPointerDown(event: PointerEvent): void {
  const target = event.target as HTMLElement;
  if (target.closest("button")) return;
  const stock = target.closest<HTMLElement>("[data-source=stock]");
  if (stock) {
    handleStock();
    return;
  }
  const source = sourceFromElement(target);
  if (!source) return;
  const cards = cardsForSource(source);
  if (!cards.length || cards.some((card) => !card.faceUp)) return;
  const cardEl = target.closest<HTMLElement>(".card") ?? target;
  const rect = cardEl.getBoundingClientRect();
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    source,
    cards,
    originLeft: rect.left,
    originTop: rect.top,
  };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  event.preventDefault();
}

function onPointerMove(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 7) return;
  if (!drag.moved) {
    drag.moved = true;
    beginDragVisual();
  }
  const layer = document.querySelector<HTMLElement>(".drag-layer");
  if (!layer) return;
  layer.querySelectorAll<HTMLElement>(".card").forEach((card, index) => {
    card.style.left = `${drag!.originLeft + dx}px`;
    card.style.top = `${drag!.originTop + dy + index * 18}px`;
  });
  event.preventDefault();
}

function beginDragVisual(): void {
  if (!drag) return;
  document.querySelector(".drag-layer")?.remove();
  const layer = document.createElement("div");
  layer.className = "drag-layer";
  drag.cards.forEach((card, index) => {
    const wrap = document.createElement("div");
    wrap.innerHTML = cardHtml(card);
    const el = wrap.firstElementChild as HTMLElement;
    el.style.left = `${drag!.originLeft}px`;
    el.style.top = `${drag!.originTop + index * 18}px`;
    layer.appendChild(el);
  });
  document.body.appendChild(layer);
  document.querySelectorAll<HTMLElement>("[data-card]").forEach((el) => {
    if (drag!.cards.some((card) => card.id === el.dataset.card)) el.style.opacity = "0.25";
  });
}

function onPointerUp(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const current = drag;
  drag = null;
  document.querySelector(".drag-layer")?.remove();
  document.querySelectorAll<HTMLElement>("[data-card]").forEach((el) => {
    el.style.opacity = "";
  });
  if (current.moved) {
    const drop = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-drop]") ?? null;
    if (!tryMove(current.source, drop)) playSound("invalid", settings.sound);
    return;
  }
  const key = JSON.stringify(current.source);
  const now = Date.now();
  if (now - lastTap.time < 320 && lastTap.key === key) {
    lastTap = { time: 0, key: "" };
    if (!sendToFoundation(current.source) && session.game !== "spider") playSound("invalid", settings.sound);
    else if (session.game === "spider") smartMove(current.source);
    return;
  }
  lastTap = { time: now, key };
  window.setTimeout(() => {
    if (lastTap.key !== key || lastTap.time !== now) return;
    if (!smartMove(current.source)) playSound("invalid", settings.sound);
  }, 280);
}

function onAction(action: string): void {
  if (action === "undo") undo();
  else if (action === "hint") showHint();
  else if (action === "restart") restartDeal();
  else if (action === "new") newDeal();
  else if (action === "game-klondike") switchGame("klondike");
  else if (action === "game-spider") switchGame("spider");
  else if (action === "game-freecell") switchGame("freecell");
  else if (action === "draw-1" || action === "draw-3") {
    settings.klondikeDraw = action === "draw-3" ? 3 : 1;
    newDeal("klondike");
  } else if (action === "suits-1" || action === "suits-2" || action === "suits-4") {
    settings.spiderSuits = action === "suits-4" ? 4 : action === "suits-2" ? 2 : 1;
    newDeal("spider");
  } else if (action === "automove" && session.state.game === "freecell") {
    settings.freecellAutoMove = !session.state.autoMove;
    session.state = setFreeCellAutoMove(session.state, settings.freecellAutoMove);
    persist();
    render();
  } else if (action === "autocomplete" && session.state.game === "klondike") {
    const next = autoCompleteKlondike(session.state);
    if (next) commit(next, "foundation");
  } else if (action === "stats") openStats();
  else if (action === "settings") openSettings();
  else if (action === "close-dialog") closeDialog();
}

function openDialog(html: string, extraClass = ""): void {
  closeDialog();
  const overlay = document.createElement("div");
  overlay.className = extraClass ? `overlay ${extraClass}` : "overlay";
  overlay.innerHTML = `<div class="dialog">${html}</div>`;
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeDialog();
  });
  document.body.appendChild(overlay);
}

function closeDialog(): void {
  const hadWinDialog = Boolean(document.querySelector(".overlay.win-overlay"));
  document.querySelector(".overlay")?.remove();
  if (hadWinDialog) stopWinUi();
}

function openStats(): void {
  const block = (game: GameId) => {
    const item = stats[game];
    return `<h3>${labelFor(game)}</h3>
      <div class="stats-grid">
        <div class="stat"><b>${item.played}</b><span>Played</span></div>
        <div class="stat"><b>${item.won}</b><span>Won</span></div>
        <div class="stat"><b>${winRate(item)}%</b><span>Win rate</span></div>
        <div class="stat"><b>${item.bestTimeMs === null ? "—" : formatTime(item.bestTimeMs)}</b><span>Best time</span></div>
        <div class="stat"><b>${item.fewestMoves ?? "—"}</b><span>Fewest moves</span></div>
      </div>`;
  };
  openDialog(`${block("klondike")}${block("spider")}${block("freecell")}<div class="row-actions"><button data-action="close-dialog">Close</button></div>`);
}

function openSettings(): void {
  const themes: { id: ThemeId; label: string }[] = [
    { id: "casino", label: "Classic Casino" },
    { id: "emerald", label: "Emerald Felt" },
    { id: "midnight", label: "Midnight Blue" },
    { id: "slate", label: "Warm Slate" },
  ];
  openDialog(`
    <h2>Table</h2>
    <p>Choose a felt and sound.</p>
    <div class="row-actions">
      ${themes.map((theme) => `<button data-theme-pick="${theme.id}" class="${settings.theme === theme.id ? "active" : ""}">${theme.label}</button>`).join("")}
    </div>
    <div class="row-actions">
      <button data-action="toggle-sound">${settings.sound ? "Sound on" : "Sound off"}</button>
      <button data-action="close-dialog">Done</button>
    </div>
  `);
}

function boot(): void {
  const saves = loadSaves();
  const game = settings.lastGame ?? saves.current ?? "klondike";
  const saved = saves.games[game];
  if (saved && saved.game === game && !saved.state.won) {
    session = startSession(game, saved.state, saved.counted, saved.history as AnyState[], saved.elapsedMs, false);
  } else {
    session = startSession(game, freshState(game), false);
  }
  render();
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
  if (action) onAction(action);
  const theme = target.closest<HTMLElement>("[data-theme-pick]")?.dataset.themePick as ThemeId | undefined;
  if (theme) {
    settings.theme = theme;
    persist();
    render();
    openSettings();
  }
  if (action === "toggle-sound") {
    settings.sound = !settings.sound;
    persist();
    openSettings();
  }
});

document.addEventListener("pointermove", onPointerMove, { passive: false });
document.addEventListener("pointerup", onPointerUp);
document.addEventListener("pointercancel", onPointerUp);
document.addEventListener(
  "touchmove",
  (event) => {
    if (drag) event.preventDefault();
  },
  { passive: false },
);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && key === "z") {
    event.preventDefault();
    undo();
  } else if (!event.metaKey && !event.ctrlKey && key === "h") {
    showHint();
  } else if (!event.metaKey && !event.ctrlKey && key === "n") {
    newDeal();
  }
});

window.addEventListener("resize", () => {
  stopWinCelebration();
  fitCards();
  positionTableau();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pauseTimer();
    persist();
  }
});

window.setInterval(() => {
  const timer = document.querySelector("#timer");
  if (timer) timer.textContent = formatTime(currentElapsed());
}, 500);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}

boot();
