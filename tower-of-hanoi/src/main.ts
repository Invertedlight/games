import "./styles.css";
import {
  applyMove,
  cloneState,
  createInitialState,
  inspectMove,
  isWon,
  optimalMoveCount,
  topRing,
} from "./engine/hanoi";
import { nextOptimalMove, optimalPath } from "./engine/solver";
import {
  loadSave,
  loadSettings,
  loadStats,
  recordWin,
  saveRound,
  saveSettings,
  saveStats,
} from "./engine/storage";
import {
  MAX_RINGS,
  MIN_RINGS,
  TARGET_PEG,
  type HintMove,
  type HanoiState,
  type PaletteId,
  type PegId,
  type Settings,
  type ThemeId,
} from "./engine/types";
import { playSound } from "./ui/audio";
import { PALETTE_LABELS, THEME_LABELS, ringPaint } from "./ui/palettes";

const PEG_NAMES = ["Peg 1", "Peg 2", "Peg 3 · Goal"];

function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatBestTime(ms: number | null): string {
  return ms === null ? "—" : formatTime(ms);
}

class HanoiApp {
  private root: HTMLElement;
  private settings: Settings = loadSettings();
  private stats = loadStats();
  private state: HanoiState | null = null;
  private history: HanoiState[] = [];
  private selected: PegId | null = null;
  private hint: HintMove | null = null;
  private elapsedMs = 0;
  private timerStarted = false;
  private lastTick = 0;
  private setupOpen = true;
  private statsOpen = false;
  private winOpen = false;
  private draftCount = this.settings.lastRingCount;
  private autoSolving = false;
  private autoPaused = false;
  private autoQueue: HintMove[] = [];
  private autoTimer = 0;
  private pointer: {
    peg: PegId;
    ring: number | null;
    pointerId: number;
    startX: number;
    startY: number;
    dragging: boolean;
  } | null = null;
  private toastTimer = 0;
  private stacking = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.applyTheme();
    const saved = loadSave();
    if (saved && !isWon(saved.state)) {
      this.state = saved.state;
      this.history = saved.history.filter((item) => item.ringCount === saved.state.ringCount);
      this.elapsedMs = saved.elapsedMs;
      this.timerStarted = saved.started;
      this.setupOpen = false;
      this.draftCount = saved.state.ringCount;
    }
    this.render();
    this.bindGlobal();
    this.loop(performance.now());
    if (saved && !this.setupOpen) this.toast("Round resumed");
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        void navigator.serviceWorker.register("./sw.js");
      });
    }
  }

  private applyTheme(): void {
    document.documentElement.dataset.theme = this.settings.theme;
  }

  private persist(): void {
    saveSettings(this.settings);
    saveStats(this.stats);
    if (this.state && !isWon(this.state) && !this.setupOpen) {
      saveRound({
        state: this.state,
        history: this.history,
        elapsedMs: this.elapsedMs,
        started: this.timerStarted,
      });
    } else {
      saveRound(null);
    }
  }

  private bindGlobal(): void {
    window.addEventListener("keydown", (event) => this.onKey(event));
    window.addEventListener("pointermove", (event) => this.onPointerMove(event));
    window.addEventListener("pointerup", (event) => this.onPointerUp(event));
    window.addEventListener("pointercancel", (event) => this.onPointerUp(event));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.lastTick = 0;
    });
    window.addEventListener("resize", () => this.layoutRings());
  }

  private loop(now: number): void {
    if (this.timerStarted && this.state && !isWon(this.state) && !document.hidden && !this.autoPaused) {
      if (this.lastTick) this.elapsedMs += now - this.lastTick;
      this.lastTick = now;
      const timer = this.root.querySelector("[data-timer]");
      if (timer) timer.textContent = formatTime(this.elapsedMs);
    } else {
      this.lastTick = 0;
    }
    window.requestAnimationFrame((t) => this.loop(t));
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === "z") {
      event.preventDefault();
      this.undo();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (this.setupOpen) {
      if (key === "enter") this.startRound();
      return;
    }
    if (key === "h") this.showHint();
    else if (key === "r") this.restartRound();
    else if (key === "n") this.openSetup();
    else if (key === "1" || key === "2" || key === "3") this.tapPeg((Number(key) - 1) as PegId);
    else if (key === "escape") this.selected = null;
    this.renderBoardOnly();
  }

  private startRound(): void {
    this.stopAuto();
    this.settings.lastRingCount = this.draftCount;
    this.state = createInitialState(this.draftCount);
    this.history = [];
    this.selected = null;
    this.hint = null;
    this.elapsedMs = 0;
    this.timerStarted = false;
    this.setupOpen = false;
    this.winOpen = false;
    this.stacking = this.settings.animateStack;
    this.persist();
    this.render();
    if (this.stacking) this.playStackAnimation();
  }

  private playStackAnimation(): void {
    const nodes = [...this.root.querySelectorAll<HTMLElement>(".peg[data-peg='0'] .ring")];
    nodes.forEach((node) => {
      node.style.opacity = "0";
    });
    nodes.forEach((node, index) => {
      window.setTimeout(() => {
        node.style.opacity = "1";
        node.classList.add("entering");
        playSound("stack", this.settings.sound);
        if (index === nodes.length - 1) this.stacking = false;
      }, 90 * index);
    });
  }

  private openSetup(): void {
    this.stopAuto();
    this.setupOpen = true;
    this.winOpen = false;
    this.draftCount = this.state?.ringCount ?? this.settings.lastRingCount;
    this.render();
  }

  private restartRound(): void {
    if (!this.state) return;
    this.draftCount = this.state.ringCount;
    this.startRound();
  }

  private undo(): void {
    if (this.setupOpen || this.history.length === 0) return;
    this.stopAuto();
    this.state = this.history.pop()!;
    this.selected = null;
    this.hint = null;
    this.winOpen = false;
    this.persist();
    this.render();
  }

  private showHint(): void {
    if (!this.state || this.setupOpen || isWon(this.state)) return;
    this.hint = nextOptimalMove(this.state);
    if (!this.hint) return;
    playSound("hint", this.settings.sound);
    this.toast(`Hint: move ring ${this.hint.ring} from Peg ${this.hint.from + 1} to Peg ${this.hint.to + 1}`);
    this.renderBoardOnly();
  }

  private toggleAuto(): void {
    if (!this.state || this.setupOpen || isWon(this.state)) return;
    if (!this.autoSolving) {
      this.autoQueue = optimalPath(this.state);
      this.autoSolving = true;
      this.autoPaused = false;
      this.selected = null;
      this.hint = null;
      this.scheduleAuto();
      this.render();
      return;
    }
    this.autoPaused = !this.autoPaused;
    if (!this.autoPaused) this.scheduleAuto();
    this.render();
  }

  private scheduleAuto(): void {
    window.clearTimeout(this.autoTimer);
    if (!this.autoSolving || this.autoPaused) return;
    this.autoTimer = window.setTimeout(() => this.stepAuto(), 420);
  }

  private stepAuto(): void {
    if (!this.autoSolving || this.autoPaused || !this.state) return;
    const move = this.autoQueue.shift();
    if (!move) {
      this.stopAuto();
      this.render();
      return;
    }
    this.commitMove(move.from, move.to, true);
    if (this.state && isWon(this.state)) {
      this.stopAuto();
      return;
    }
    this.scheduleAuto();
  }

  private stopAuto(): void {
    this.autoSolving = false;
    this.autoPaused = false;
    this.autoQueue = [];
    window.clearTimeout(this.autoTimer);
  }

  private tapPeg(peg: PegId): void {
    if (!this.state || this.setupOpen || this.stacking || isWon(this.state)) return;
    this.stopAuto();
    if (this.selected === null) {
      if (topRing(this.state, peg) === null) {
        this.flashInvalid(peg);
        return;
      }
      this.selected = peg;
      playSound("lift", this.settings.sound);
      this.renderBoardOnly();
      return;
    }
    if (this.selected === peg) {
      this.selected = null;
      this.renderBoardOnly();
      return;
    }
    this.commitMove(this.selected, peg, false);
  }

  private commitMove(from: PegId, to: PegId, fromAuto: boolean): void {
    if (!this.state) return;
    const check = inspectMove(this.state, from, to);
    if (!check.ok) {
      this.selected = null;
      playSound("invalid", this.settings.sound);
      this.renderBoardOnly();
      this.flashInvalid(to);
      return;
    }
    this.history.push(cloneState(this.state));
    const result = applyMove(this.state, from, to);
    this.state = result.state!;
    this.selected = null;
    this.hint = null;
    if (!this.timerStarted) this.timerStarted = true;
    playSound("place", this.settings.sound);
    if (isWon(this.state)) this.finishWin();
    this.persist();
    if (fromAuto) this.renderBoardOnly();
    else this.render();
    this.layoutRings();
  }

  private finishWin(): void {
    if (!this.state) return;
    const perfect = this.state.moves === optimalMoveCount(this.state.ringCount);
    this.stats = recordWin(this.stats, this.state.ringCount, this.state.moves, this.elapsedMs, perfect);
    this.winOpen = true;
    playSound("win", this.settings.sound);
    saveRound(null);
    saveStats(this.stats);
  }

  private flashInvalid(peg: PegId): void {
    const node = this.root.querySelector(`.peg[data-peg="${peg}"]`);
    node?.classList.add("invalid");
    window.setTimeout(() => node?.classList.remove("invalid"), 400);
  }

  private toast(message: string): void {
    this.root.querySelector(".toast")?.remove();
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    this.root.append(el);
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.remove(), 2200);
  }

  private onPointerDown(event: PointerEvent, peg: PegId): void {
    if (!this.state || this.setupOpen || this.stacking || isWon(this.state)) return;
    event.preventDefault();
    this.stopAuto();
    const ring = topRing(this.state, peg);
    this.pointer = {
      peg,
      ring,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.pointer || event.pointerId !== this.pointer.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - this.pointer.startX;
    const dy = event.clientY - this.pointer.startY;
    if (!this.pointer.dragging && this.pointer.ring !== null && Math.hypot(dx, dy) > 8) {
      this.pointer.dragging = true;
      this.selected = this.pointer.peg;
      playSound("lift", this.settings.sound);
      this.renderBoardOnly();
    }
    if (!this.pointer.dragging || this.pointer.ring === null) return;
    this.drawGhost(event.clientX, event.clientY, this.pointer.ring);
    const peg = this.pegFromPoint(event.clientX, event.clientY);
    this.root.querySelectorAll(".peg").forEach((node) => node.classList.remove("drop-ok"));
    if (peg !== null && this.state && inspectMove(this.state, this.pointer.peg, peg).ok) {
      this.root.querySelector(`.peg[data-peg="${peg}"]`)?.classList.add("drop-ok");
    }
  }

  private onPointerUp(event: PointerEvent): void {
    if (!this.pointer || event.pointerId !== this.pointer.pointerId) return;
    const gesture = this.pointer;
    this.pointer = null;
    this.root.querySelector(".drag-ghost")?.remove();
    if (!gesture.dragging) {
      this.tapPeg(gesture.peg);
      return;
    }
    const target = this.pegFromPoint(event.clientX, event.clientY);
    if (target === null || target === gesture.peg) {
      this.selected = gesture.peg;
      this.renderBoardOnly();
      return;
    }
    this.commitMove(gesture.peg, target, false);
  }

  private pegFromPoint(x: number, y: number): PegId | null {
    const el = document.elementFromPoint(x, y)?.closest(".peg") as HTMLElement | null;
    if (!el) return null;
    const peg = Number(el.dataset.peg);
    return peg === 0 || peg === 1 || peg === 2 ? peg : null;
  }

  private drawGhost(x: number, y: number, ring: number): void {
    if (!this.state) return;
    let ghost = this.root.querySelector<HTMLElement>(".drag-ghost");
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.className = "ring drag-ghost";
      this.root.append(ghost);
    }
    const paint = ringPaint(this.settings.palette, ring, this.state.ringCount);
    const width = this.ringWidth(ring);
    ghost.style.width = `${width}px`;
    ghost.style.background = `linear-gradient(180deg, ${paint.fill2}, ${paint.fill})`;
    ghost.style.color = paint.ink;
    ghost.textContent = String(ring);
    ghost.style.left = `${x}px`;
    ghost.style.top = `${y}px`;
  }

  private ringWidth(size: number): number {
    const board = this.root.querySelector(".board");
    const pegWidth = board ? board.clientWidth / 3 - 18 : 110;
    const min = Math.max(34, pegWidth * 0.34);
    const max = Math.max(min + 8, pegWidth * 0.92);
    const n = this.state?.ringCount ?? this.draftCount;
    if (n <= 1) return max;
    return min + ((size - 1) / (n - 1)) * (max - min);
  }

  private layoutRings(): void {
    const board = this.root.querySelector<HTMLElement>(".board");
    if (!board || !this.state) return;
    const available = Math.max(160, board.clientHeight - 92);
    const ringH = Math.max(14, Math.min(30, Math.floor((available - this.state.ringCount * 3) / this.state.ringCount)));
    document.documentElement.style.setProperty("--ring-h", `${ringH}px`);
    this.root.querySelectorAll<HTMLElement>(".ring:not(.drag-ghost)").forEach((node) => {
      const size = Number(node.dataset.size);
      node.style.width = `${this.ringWidth(size)}px`;
    });
  }

  private renderBoardOnly(): void {
    const board = this.root.querySelector(".board-wrap");
    if (!board) {
      this.render();
      return;
    }
    board.replaceWith(this.boardElement());
    this.bindBoard();
    this.layoutRings();
    this.syncHud();
  }

  private syncHud(): void {
    if (!this.state) return;
    const moves = this.root.querySelector("[data-moves]");
    const min = this.root.querySelector("[data-min]");
    if (moves) moves.textContent = String(this.state.moves);
    if (min) min.textContent = String(optimalMoveCount(this.state.ringCount));
  }

  private boardElement(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "board-wrap";
    const board = document.createElement("div");
    board.className = "board";
    const pegs = document.createElement("div");
    pegs.className = "pegs";
    for (let peg = 0; peg < 3; peg += 1) {
      pegs.append(this.pegElement(peg as PegId));
    }
    board.append(pegs);
    wrap.append(board);
    return wrap;
  }

  private pegElement(peg: PegId): HTMLElement {
    const node = document.createElement("div");
    node.className = "peg";
    node.dataset.peg = String(peg);
    if (peg === TARGET_PEG) node.classList.add("goal");
    if (this.selected === peg) node.classList.add("selected");
    if (this.hint?.from === peg) node.classList.add("hint-from");
    if (this.hint?.to === peg) node.classList.add("hint-to");
    const shaft = document.createElement("div");
    shaft.className = "peg-shaft";
    const stack = document.createElement("div");
    stack.className = "stack";
    const rings = this.state?.pegs[peg] ?? [];
    rings.forEach((size, index) => {
      const ring = document.createElement("div");
      ring.className = "ring";
      ring.dataset.size = String(size);
      const paint = ringPaint(this.settings.palette, size, this.state!.ringCount);
      ring.style.background = `linear-gradient(180deg, ${paint.fill2}, ${paint.fill})`;
      ring.style.color = paint.ink;
      ring.textContent = String(size);
      if (this.selected === peg && index === rings.length - 1) ring.classList.add("lifted");
      if (this.hint?.from === peg && this.hint.ring === size) ring.classList.add("hinted");
      stack.append(ring);
    });
    const base = document.createElement("div");
    base.className = "peg-base";
    const label = document.createElement("div");
    label.className = "peg-label";
    label.textContent = PEG_NAMES[peg];
    node.append(shaft, stack, base, label);
    return node;
  }

  private bindBoard(): void {
    this.root.querySelectorAll<HTMLElement>(".peg").forEach((peg) => {
      const id = Number(peg.dataset.peg) as PegId;
      peg.addEventListener("pointerdown", (event) => this.onPointerDown(event, id));
    });
  }

  private render(): void {
    this.applyTheme();
    const minMoves = this.state ? optimalMoveCount(this.state.ringCount) : optimalMoveCount(this.draftCount);
    this.root.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div class="brand">
            <h1>Tower of Hanoi</h1>
            <p>Move the tower to Peg 3. A larger ring never sits on a smaller one.</p>
          </div>
          <div class="top-actions">
            <button class="btn quiet" data-action="stats">Stats</button>
            <button class="btn quiet" data-action="setup">New Round</button>
          </div>
        </header>
        <section class="hud">
          <div class="stat-chip"><span>Moves / Min</span><strong><b data-moves>${this.state?.moves ?? 0}</b> / <b data-min>${minMoves}</b></strong></div>
          <div class="stat-chip"><span>Time</span><strong data-timer>${formatTime(this.elapsedMs)}</strong></div>
          <div class="stat-chip"><span>Rings</span><strong>${this.state?.ringCount ?? this.draftCount}</strong></div>
          <div class="stat-chip"><span>Best</span><strong>${this.stats[String(this.state?.ringCount ?? this.draftCount)]?.bestMoves ?? "—"}</strong></div>
        </section>
        ${this.boardElement().outerHTML}
        <nav class="toolbar">
          <button class="btn" data-action="undo" ${this.history.length ? "" : "disabled"}>Undo</button>
          <button class="btn" data-action="hint">Hint</button>
          <button class="btn" data-action="auto">${this.autoSolving ? (this.autoPaused ? "Resume" : "Pause") : "Auto-Solve"}</button>
          <button class="btn" data-action="restart">Restart</button>
          <button class="btn" data-action="sound">${this.settings.sound ? "Sound On" : "Sound Off"}</button>
        </nav>
      </div>
      ${this.setupOpen ? this.setupMarkup() : ""}
      ${this.statsOpen ? this.statsMarkup() : ""}
      ${this.winOpen ? this.winMarkup() : ""}
    `;
    this.bindChrome();
    this.bindBoard();
    this.layoutRings();
  }

  private setupMarkup(): string {
    const min = optimalMoveCount(this.draftCount);
    const preview = Array.from({ length: this.draftCount }, (_, i) => this.draftCount - i)
      .map((size) => {
        const paint = ringPaint(this.settings.palette, size, this.draftCount);
        const width = 36 + size * 10;
        return `<div class="ring" style="width:${width}px;background:linear-gradient(180deg,${paint.fill2},${paint.fill});color:${paint.ink}">${size}</div>`;
      })
      .join("");
    const presets = Array.from({ length: MAX_RINGS - MIN_RINGS + 1 }, (_, i) => MIN_RINGS + i)
      .map(
        (n) =>
          `<button class="chip ${n === this.draftCount ? "active" : ""}" data-count="${n}">${n} · ${optimalMoveCount(n)}</button>`,
      )
      .join("");
    const palettes = (Object.keys(PALETTE_LABELS) as PaletteId[])
      .map(
        (id) =>
          `<button class="chip ${id === this.settings.palette ? "active" : ""}" data-palette="${id}">${PALETTE_LABELS[id]}</button>`,
      )
      .join("");
    const themes = (Object.keys(THEME_LABELS) as ThemeId[])
      .map(
        (id) =>
          `<button class="chip ${id === this.settings.theme ? "active" : ""}" data-theme="${id}">${THEME_LABELS[id]}</button>`,
      )
      .join("");
    return `
      <div class="overlay" data-overlay="setup">
        <div class="sheet">
          <div class="sheet-body">
            <h2>Create the rings</h2>
            <p class="lead">Choose 3 to 10 rings for this round. The optimal minimum is 2ⁿ − 1 moves.</p>
            <div class="field">
              <div class="label">Ring count</div>
              <div class="stepper">
                <button class="btn" data-step="-1">−</button>
                <div class="count"><strong>${this.draftCount}</strong><span>Min: ${min} moves</span></div>
                <button class="btn" data-step="1">+</button>
              </div>
              <div class="preset-row">${presets}</div>
            </div>
            <div class="field">
              <div class="label">Ring palette</div>
              <div class="choice-row">${palettes}</div>
              <div class="preview-stack">${preview}</div>
            </div>
            <div class="field">
              <div class="label">Theme</div>
              <div class="choice-row">${themes}</div>
            </div>
            <label class="toggle"><span>Stack rings onto Peg 1</span><input type="checkbox" data-animate ${this.settings.animateStack ? "checked" : ""}></label>
            <label class="toggle"><span>Sound effects</span><input type="checkbox" data-sound ${this.settings.sound ? "checked" : ""}></label>
          </div>
          <div class="sheet-footer">
            <button class="btn primary" data-action="start" style="width:100%">Start Round</button>
          </div>
        </div>
      </div>
    `;
  }

  private statsMarkup(): string {
    const rows = Array.from({ length: MAX_RINGS - MIN_RINGS + 1 }, (_, i) => MIN_RINGS + i)
      .map((n) => {
        const row = this.stats[String(n)];
        const perfect = row.perfectSolves > 0 ? `<span class="badge">Perfect ×${row.perfectSolves}</span>` : "—";
        return `<tr><td>${n}</td><td>${optimalMoveCount(n)}</td><td>${row.completed}</td><td>${row.bestMoves ?? "—"}</td><td>${formatBestTime(row.bestTimeMs)}</td><td>${perfect}</td></tr>`;
      })
      .join("");
    return `
      <div class="overlay" data-overlay="stats">
        <div class="sheet">
          <h2>Per-ring statistics</h2>
          <p class="lead">Best moves, best time, and perfect solves for each ring count.</p>
          <table class="stats-table">
            <thead><tr><th>Rings</th><th>Min</th><th>Won</th><th>Best</th><th>Time</th><th>Badge</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <button class="btn primary" data-action="close-stats" style="width:100%;margin-top:12px">Close</button>
        </div>
      </div>
    `;
  }

  private winMarkup(): string {
    if (!this.state) return "";
    const min = optimalMoveCount(this.state.ringCount);
    const perfect = this.state.moves === min;
    return `
      <div class="overlay" data-overlay="win">
        <div class="sheet win-card">
          <h2>Tower complete</h2>
          <p class="lead">All ${this.state.ringCount} rings are stacked on Peg 3.</p>
          <p>Moves: <strong>${this.state.moves}</strong> / Min: <strong>${min}</strong></p>
          <p>Time: <strong>${formatTime(this.elapsedMs)}</strong></p>
          ${perfect ? `<p class="perfect">Perfect solve — you matched the minimum.</p>` : `<p>A perfect solve uses exactly ${min} moves.</p>`}
          <div class="choice-row" style="margin-top:12px">
            <button class="btn" data-action="restart">Play again</button>
            <button class="btn primary" data-action="setup">New Round</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindChrome(): void {
    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.action;
        if (action === "undo") this.undo();
        if (action === "hint") this.showHint();
        if (action === "auto") this.toggleAuto();
        if (action === "restart") this.restartRound();
        if (action === "setup") this.openSetup();
        if (action === "stats") {
          this.statsOpen = true;
          this.render();
        }
        if (action === "close-stats") {
          this.statsOpen = false;
          this.render();
        }
        if (action === "start") this.startRound();
        if (action === "sound") {
          this.settings.sound = !this.settings.sound;
          this.persist();
          this.render();
        }
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-step]").forEach((button) => {
      button.addEventListener("click", () => {
        const next = this.draftCount + Number(button.dataset.step);
        if (next >= MIN_RINGS && next <= MAX_RINGS) {
          this.draftCount = next;
          this.render();
        }
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-count]").forEach((button) => {
      button.addEventListener("click", () => {
        this.draftCount = Number(button.dataset.count);
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-palette]").forEach((button) => {
      button.addEventListener("click", () => {
        this.settings.palette = button.dataset.palette as PaletteId;
        this.persist();
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-theme]").forEach((button) => {
      button.addEventListener("click", () => {
        this.settings.theme = button.dataset.theme as ThemeId;
        this.persist();
        this.render();
      });
    });
    this.root.querySelector<HTMLInputElement>("[data-animate]")?.addEventListener("change", (event) => {
      this.settings.animateStack = (event.target as HTMLInputElement).checked;
      this.persist();
    });
    this.root.querySelector<HTMLInputElement>("[data-sound]")?.addEventListener("change", (event) => {
      this.settings.sound = (event.target as HTMLInputElement).checked;
      this.persist();
    });
  }
}

const root = document.querySelector<HTMLElement>("#app");
if (root) new HanoiApp(root);
