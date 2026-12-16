// Lantern Harbor game logic and rendering: two panels, one harbour, and a
// list of differences hiding between them. Click either panel to mark a
// difference; wrong clicks cost time, hints cost score, and the clock is
// always ticking. Three levels, dusk to storm.

import { buildLevel, LEVELS } from "./scenes.js";
import { paintScene, cloneElements, PANEL_W, PANEL_H } from "./paint.js";
import * as sfx from "./audio.js";

export const VIEW_W = 1280;
export const VIEW_H = 800;
const PANEL_Y = 108;
const PANEL_X = [28, 662];
const FONT = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Verdana, Geneva, sans-serif";

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, { font = `20px ${SANS}`, fill = "#f4ead2", align = "left", alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
  ctx.restore();
}

export class LanternHarbor {
  constructor(seed) {
    this.seed = seed;
    this.state = "title"; // title | playing | paused | levelClear | win | lose
    this.levelIndex = 0;
    this.score = 0;
    this.totalMistakes = 0;
    this.totalHints = 0;
    this.message = "";
    this.messageAt = -10;
    this.buttons = [];
    this.loadLevel(0);
  }

  loadLevel(index) {
    this.levelIndex = index;
    const { spec, elements, diffs } = buildLevel(index, this.seed);
    this.spec = spec;
    this.leftScene = elements;
    this.rightScene = cloneElements(elements);
    this.diffs = diffs;
    for (const diff of this.diffs) diff.apply(this.rightScene);
    this.timeLeft = spec.time;
    this.hintsLeft = spec.hints;
    this.mistakes = 0;
    this.combo = 0;
    this.lastFindAt = -10;
    this.hintDiff = null;
    this.hintUntil = 0;
    this.flash = null; // {x, y, panel, ok, at}
    this.sparkles = [];
    this.elapsed = 0;
  }

  get foundCount() {
    return this.diffs.filter((d) => d.found).length;
  }

  get remaining() {
    return this.diffs.length - this.foundCount;
  }

  startGame() {
    this.score = 0;
    this.totalMistakes = 0;
    this.totalHints = 0;
    this.loadLevel(0);
    this.state = "playing";
    this.say("Find every difference between the two harbours!");
    sfx.playTick();
  }

  restartLevel() {
    this.loadLevel(this.levelIndex);
    this.state = "playing";
    this.say("Fresh eyes, same harbour. Good hunting!");
    sfx.playTick();
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.state = "win";
      return;
    }
    this.loadLevel(this.levelIndex + 1);
    this.state = "playing";
    this.say(`${this.spec.name} — ${this.diffs.length} differences hide here.`);
    sfx.playTick();
  }

  say(message) {
    this.message = message;
    this.messageAt = this.elapsed;
  }

  /** Advance timers and effects; dt in seconds. */
  update(dt) {
    this.elapsed += dt;
    if (this.state !== "playing") return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = "lose";
      sfx.playLose();
    }
    if (this.hintDiff && this.elapsed > this.hintUntil) this.hintDiff = null;
    this.sparkles = this.sparkles.filter((s) => this.elapsed - s.at < 0.9);
  }

  /** A click in view coordinates. */
  click(x, y) {
    for (const button of this.buttons) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        button.action();
        return;
      }
    }
    if (this.state !== "playing") return;
    for (let panel = 0; panel < 2; panel += 1) {
      const px = x - PANEL_X[panel];
      const py = y - PANEL_Y;
      if (px < 0 || px > PANEL_W || py < 0 || py > PANEL_H) continue;
      this.guess(px, py, panel);
      return;
    }
  }

  guess(px, py, panel) {
    let best = null;
    let bestDist = Infinity;
    for (const diff of this.diffs) {
      if (diff.found) continue;
      const dist = Math.hypot(px - diff.x, py - diff.y);
      if (dist < diff.r + 8 && dist < bestDist) {
        best = diff;
        bestDist = dist;
      }
    }
    if (best) {
      best.found = true;
      const chained = this.elapsed - this.lastFindAt < 6;
      this.combo = chained ? this.combo + 1 : 0;
      this.lastFindAt = this.elapsed;
      const points = 100 + Math.min(this.combo, 6) * 25;
      this.score += points;
      if (this.hintDiff === best) this.hintDiff = null;
      this.flash = { x: best.x, y: best.y, panel, ok: true, at: this.elapsed };
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2;
        this.sparkles.push({
          x: best.x, y: best.y, vx: Math.cos(a) * (34 + (i % 4) * 13),
          vy: Math.sin(a) * (34 + (i % 3) * 15) - 18, at: this.elapsed, panel,
        });
      }
      this.say(`Found! ${best.label}  (+${points})`);
      sfx.playFind(this.combo);
      if (this.remaining === 0) this.clearLevel();
    } else {
      this.mistakes += 1;
      this.totalMistakes += 1;
      this.combo = 0;
      this.timeLeft = Math.max(0, this.timeLeft - 5);
      this.score = Math.max(0, this.score - 50);
      this.flash = { x: px, y: py, panel, ok: false, at: this.elapsed };
      this.say("Nothing different there — 5 seconds lost.");
      sfx.playMistake();
      if (this.timeLeft <= 0) {
        this.state = "lose";
        sfx.playLose();
      }
    }
  }

  clearLevel() {
    const bonus = Math.round(this.timeLeft) * 5;
    this.score += bonus;
    this.clearBonus = bonus;
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.state = "win";
      sfx.playClear();
    } else {
      this.state = "levelClear";
      sfx.playClear();
    }
  }

  useHint() {
    if (this.state !== "playing" || this.hintsLeft <= 0) return;
    const unfound = this.diffs.filter((d) => !d.found);
    if (unfound.length === 0) return;
    this.hintsLeft -= 1;
    this.totalHints += 1;
    this.score = Math.max(0, this.score - 150);
    // Deterministic pick: the unfound difference nearest the harbour centre
    // of those not yet hinted, so hints feel fair rather than random.
    this.hintDiff = unfound.reduce((a, b) =>
      Math.hypot(a.x - 295, a.y - 270) < Math.hypot(b.x - 295, b.y - 270) ? a : b);
    this.hintUntil = this.elapsed + 4;
    this.say("A lantern glows where something differs… (−150)");
    sfx.playHint();
  }

  key(name) {
    const k = name.toLowerCase();
    if (k === "m") {
      this.say(sfx.toggleMute() ? "Sound off." : "Sound on.");
      return;
    }
    if (this.state === "title" && (k === "enter" || k === " ")) this.startGame();
    else if (this.state === "playing") {
      if (k === "h") this.useHint();
      else if (k === "p" || k === "escape") { this.state = "paused"; sfx.playTick(); }
      else if (k === "r") this.restartLevel();
    } else if (this.state === "paused") {
      if (k === "p" || k === "escape" || k === "enter") { this.state = "playing"; sfx.playTick(); }
      else if (k === "r") this.restartLevel();
    } else if (this.state === "levelClear" && (k === "enter" || k === "n" || k === " ")) this.nextLevel();
    else if (this.state === "lose" && (k === "enter" || k === "r")) this.restartLevel();
    else if (this.state === "win" && (k === "enter" || k === "r")) this.startGame();
  }

  grade() {
    if (this.score >= 5200) return "S";
    if (this.score >= 4400) return "A";
    if (this.score >= 3600) return "B";
    return "C";
  }

  // ---- Rendering -----------------------------------------------------------

  draw(ctx, t) {
    this.buttons = [];
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, "#141c30");
    bg.addColorStop(0.5, "#1b2742");
    bg.addColorStop(1, "#101728");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.drawHeader(ctx, t);
    this.drawPanel(ctx, 0, this.leftScene, t);
    this.drawPanel(ctx, 1, this.rightScene, t);
    this.drawCentreBadge(ctx);
    this.drawFooter(ctx, t);
    if (this.state === "title") this.drawTitle(ctx, t);
    else if (this.state === "paused") this.drawOverlay(ctx, "Paused", "The harbour waits for you.", [
      { label: "Resume  (P)", action: () => { this.state = "playing"; } },
      { label: "Restart level  (R)", action: () => this.restartLevel() },
    ]);
    else if (this.state === "levelClear") this.drawOverlay(ctx, `${this.spec.name} cleared!`,
      `Every difference found. Time bonus +${this.clearBonus}. Score ${this.score}.`,
      [{ label: `Next: ${LEVELS[this.levelIndex + 1].name}  (Enter)`, action: () => this.nextLevel() }]);
    else if (this.state === "lose") this.drawOverlay(ctx, "The fog rolled in…",
      `${this.remaining} difference${this.remaining === 1 ? "" : "s"} stayed hidden. Score ${this.score}.`,
      [{ label: "Try this level again  (R)", action: () => this.restartLevel() }]);
    else if (this.state === "win") this.drawWin(ctx, t);
  }

  drawHeader(ctx, t) {
    text(ctx, "🏮 Lantern Harbor", 30, 34, { font: `bold 34px ${FONT}`, fill: "#ffd76e" });
    text(ctx, this.spec.subtitle, 32, 68, { font: `17px ${SANS}`, fill: "#b9c6de" });
    // Score, clock and timer bar on the right.
    text(ctx, `SCORE  ${this.score}`, 1250, 30, { font: `bold 24px ${SANS}`, fill: "#f4ead2", align: "right" });
    const mins = Math.floor(this.timeLeft / 60);
    const secs = Math.floor(this.timeLeft % 60);
    const low = this.timeLeft < 30 && this.state === "playing";
    const clockFill = low && Math.sin(t * 6) > 0 ? "#ff7a6e" : "#f4ead2";
    text(ctx, `⏱ ${mins}:${String(secs).padStart(2, "0")}`, 1250, 62,
      { font: `bold 24px ${SANS}`, fill: clockFill, align: "right" });
    const barX = 880;
    const barW = 250;
    rr(ctx, barX, 54, barW, 14, 7);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    const frac = Math.max(0, this.timeLeft / this.spec.time);
    if (frac > 0) {
      rr(ctx, barX, 54, barW * frac, 14, 7);
      ctx.fillStyle = low ? "#e2543e" : frac < 0.45 ? "#f2b134" : "#2e9e8a";
      ctx.fill();
    }
    // Hint lanterns and mistake marks, centre.
    text(ctx, "Hints", 560, 30, { font: `15px ${SANS}`, fill: "#b9c6de", align: "center" });
    for (let i = 0; i < this.spec.hints; i += 1) {
      text(ctx, "🏮", 560 + (i - (this.spec.hints - 1) / 2) * 34, 60,
        { font: "24px sans-serif", align: "center", alpha: i < this.hintsLeft ? 1 : 0.22 });
    }
    text(ctx, `Mistakes  ${this.mistakes}`, 700, 30, { font: `15px ${SANS}`, fill: "#b9c6de", align: "center" });
    text(ctx, this.mistakes === 0 ? "—" : "✕ ".repeat(Math.min(this.mistakes, 8)).trim(), 700, 60,
      { font: "19px sans-serif", fill: "#ff9e8a", align: "center" });
  }

  drawPanel(ctx, panel, scene, t) {
    const x = PANEL_X[panel];
    // Frame with a soft shadow and a brass edge.
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    rr(ctx, x - 5, PANEL_Y - 5, PANEL_W + 10, PANEL_H + 10, 14);
    ctx.fillStyle = "#0d1424";
    ctx.fill();
    ctx.restore();
    rr(ctx, x - 5, PANEL_Y - 5, PANEL_W + 10, PANEL_H + 10, 14);
    ctx.strokeStyle = "#c9a876";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.translate(x, PANEL_Y);
    rr(ctx, 0, 0, PANEL_W, PANEL_H, 10);
    ctx.clip();
    paintScene(ctx, scene, t);
    this.drawMarkers(ctx, panel, t);
    ctx.restore();
    text(ctx, panel === 0 ? "THE HARBOUR" : "THE HARBOUR, CHANGED", x + PANEL_W / 2, PANEL_Y - 16,
      { font: `bold 13px ${SANS}`, fill: "#8fa3c4", align: "center" });
  }

  drawMarkers(ctx, panel, t) {
    for (const diff of this.diffs) {
      if (!diff.found) continue;
      const pulse = 1 + 0.05 * Math.sin(t * 3 + diff.x * 0.05);
      ctx.beginPath();
      ctx.arc(diff.x, diff.y, Math.max(diff.r, 20) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffd76e";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(diff.x, diff.y, Math.max(diff.r, 20) * pulse + 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Check badge at the ring's top right.
      const bx = diff.x + Math.max(diff.r, 20) * 0.72;
      const by = diff.y - Math.max(diff.r, 20) * 0.72;
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fillStyle = "#2e9e8a";
      ctx.fill();
      ctx.strokeStyle = "#fdf6e0";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.lineTo(bx - 1.4, by + 4);
      ctx.lineTo(bx + 5.4, by - 4.4);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    if (this.hintDiff && !this.hintDiff.found) {
      const d = this.hintDiff;
      const grow = 1 + 0.16 * Math.sin(t * 5);
      ctx.save();
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -t * 26;
      ctx.beginPath();
      ctx.arc(d.x, d.y, (d.r + 16) * grow, 0, Math.PI * 2);
      ctx.strokeStyle = "#7ef0c9";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      text(ctx, "🏮", d.x, d.y - d.r - 30, { font: "30px sans-serif", align: "center" });
    }
    if (this.flash && this.flash.panel === panel && this.elapsed - this.flash.at < 0.65) {
      const age = this.elapsed - this.flash.at;
      const alpha = 1 - age / 0.65;
      if (this.flash.ok) {
        ctx.beginPath();
        ctx.arc(this.flash.x, this.flash.y, 26 + age * 70, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,215,110,${alpha.toFixed(3)})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(255,90,70,${alpha.toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        const s = 17;
        ctx.beginPath();
        ctx.moveTo(this.flash.x - s, this.flash.y - s);
        ctx.lineTo(this.flash.x + s, this.flash.y + s);
        ctx.moveTo(this.flash.x + s, this.flash.y - s);
        ctx.lineTo(this.flash.x - s, this.flash.y + s);
        ctx.stroke();
      }
    }
    for (const s of this.sparkles) {
      if (s.panel !== panel) continue;
      const age = this.elapsed - s.at;
      const x = s.x + s.vx * age;
      const y = s.y + s.vy * age + 60 * age * age;
      text(ctx, "✦", x, y, {
        font: "17px sans-serif", fill: "#ffd76e", align: "center",
        alpha: Math.max(0, 1 - age / 0.9),
      });
    }
  }

  drawCentreBadge(ctx) {
    const cx = 640;
    const cy = PANEL_Y + PANEL_H / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fillStyle = "#1b2742";
    ctx.fill();
    ctx.strokeStyle = "#c9a876";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    text(ctx, "≠", cx, cy + 1, { font: `bold 30px ${FONT}`, fill: "#ffd76e", align: "center" });
  }

  drawButton(ctx, x, y, w, h, label, action, { primary = false, enabled = true } = {}) {
    rr(ctx, x, y, w, h, 11);
    ctx.fillStyle = primary ? "#c98a2e" : "rgba(255,255,255,0.09)";
    ctx.globalAlpha = enabled ? 1 : 0.38;
    ctx.fill();
    ctx.strokeStyle = primary ? "#ffd76e" : "rgba(201,168,118,0.65)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, label, x + w / 2, y + h / 2 + 1, {
      font: `bold 17px ${SANS}`, fill: primary ? "#fff8e6" : "#f4ead2",
      align: "center", alpha: enabled ? 1 : 0.45,
    });
    if (enabled) this.buttons.push({ x, y, w, h, action });
  }

  drawFooter(ctx, t) {
    const y = 668;
    // The big remaining counter the whole game hangs on.
    rr(ctx, 28, y, 300, 104, 14);
    ctx.fillStyle = "rgba(255,215,110,0.1)";
    ctx.fill();
    ctx.strokeStyle = "rgba(201,168,118,0.7)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    text(ctx, `${this.remaining}`, 84, y + 44, { font: `bold 62px ${FONT}`, fill: "#ffd76e", align: "center" });
    text(ctx, this.remaining === 1 ? "difference" : "differences", 128, y + 32,
      { font: `bold 20px ${SANS}`, fill: "#f4ead2" });
    text(ctx, "left to find", 128, y + 56, { font: `bold 20px ${SANS}`, fill: "#f4ead2" });
    // Found pips under the counter text.
    for (let i = 0; i < this.diffs.length; i += 1) {
      const px = 44 + i * 21;
      ctx.beginPath();
      ctx.arc(px, y + 88, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = this.diffs[i].found ? "#2e9e8a" : "rgba(255,255,255,0.16)";
      ctx.fill();
      if (this.diffs[i].found) {
        ctx.strokeStyle = "#7ef0c9";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    // Message line, fading after a few seconds.
    const age = this.elapsed - this.messageAt;
    const alpha = age < 4 ? 1 : Math.max(0.35, 1 - (age - 4) / 3);
    text(ctx, this.message, 640, y + 34, {
      font: `italic 21px ${FONT}`, fill: "#ffe9a8", align: "center", alpha,
    });
    text(ctx, "Click a difference in either picture · H hint · P pause · R restart · M sound",
      640, y + 72, { font: `15.5px ${SANS}`, fill: "#8fa3c4", align: "center" });
    // Buttons.
    const by = y + 8;
    this.drawButton(ctx, 936, by, 150, 46, `🏮 Hint ×${this.hintsLeft}`,
      () => this.useHint(), { enabled: this.state === "playing" && this.hintsLeft > 0 });
    this.drawButton(ctx, 1100, by, 150, 46, this.state === "paused" ? "▶ Resume" : "⏸ Pause",
      () => { this.state = this.state === "paused" ? "playing" : "paused"; sfx.playTick(); },
      { enabled: this.state === "playing" || this.state === "paused" });
    this.drawButton(ctx, 936, by + 56, 150, 42, "↻ Restart",
      () => this.restartLevel(), { enabled: this.state !== "title" });
    this.drawButton(ctx, 1100, by + 56, 150, 42, sfx.isMuted() ? "🔇 Sound off" : "🔊 Sound on",
      () => { sfx.toggleMute(); sfx.playTick(); });
    void t;
  }

  drawTitle(ctx, t) {
    ctx.fillStyle = "rgba(10,15,28,0.62)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 720;
    const h = 470;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2 - 16;
    rr(ctx, x, y, w, h, 22);
    ctx.fillStyle = "rgba(20,28,48,0.96)";
    ctx.fill();
    ctx.strokeStyle = "#c9a876";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    text(ctx, "🏮", VIEW_W / 2, y + 66 + Math.sin(t * 1.6) * 4, { font: "54px sans-serif", align: "center" });
    text(ctx, "Lantern Harbor", VIEW_W / 2, y + 130, { font: `bold 58px ${FONT}`, fill: "#ffd76e", align: "center" });
    text(ctx, "A spot-the-difference harbour, from dusk to storm", VIEW_W / 2, y + 172,
      { font: `italic 21px ${FONT}`, fill: "#b9c6de", align: "center" });
    const lines = [
      "Two pictures of the same harbour — but the right one has changed.",
      "Click every difference in either picture before the fog rolls in.",
      "Wrong clicks cost 5 seconds. Lantern hints cost 150 points.",
      "Three levels: 10, then 12, then 14 differences. Quick finds chain combos!",
    ];
    lines.forEach((lineStr, i) => {
      text(ctx, lineStr, VIEW_W / 2, y + 222 + i * 32, { font: `19px ${SANS}`, fill: "#f4ead2", align: "center" });
    });
    this.drawButton(ctx, VIEW_W / 2 - 150, y + h - 86, 300, 58, "▶  Start hunting  (Enter)",
      () => this.startGame(), { primary: true });
  }

  drawOverlay(ctx, title, body, buttons) {
    ctx.fillStyle = "rgba(10,15,28,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 640;
    const h = 300;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2 - 10;
    rr(ctx, x, y, w, h, 20);
    ctx.fillStyle = "rgba(20,28,48,0.96)";
    ctx.fill();
    ctx.strokeStyle = "#c9a876";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    text(ctx, title, VIEW_W / 2, y + 74, { font: `bold 40px ${FONT}`, fill: "#ffd76e", align: "center" });
    text(ctx, body, VIEW_W / 2, y + 128, { font: `19px ${SANS}`, fill: "#f4ead2", align: "center" });
    buttons.forEach((button, i) => {
      this.drawButton(ctx, VIEW_W / 2 - 190, y + 168 + i * 64, 380, 54, button.label,
        button.action, { primary: i === 0 });
    });
  }

  drawWin(ctx, t) {
    ctx.fillStyle = "rgba(10,15,28,0.5)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Confetti lanterns drifting up.
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 173) % VIEW_W;
      const y = VIEW_H - ((t * 42 + i * 97) % (VIEW_H + 80));
      text(ctx, "🏮", x, y, { font: `${20 + (i % 4) * 6}px sans-serif`, align: "center", alpha: 0.75 });
    }
    const w = 680;
    const h = 420;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2 - 14;
    rr(ctx, x, y, w, h, 22);
    ctx.fillStyle = "rgba(20,28,48,0.96)";
    ctx.fill();
    ctx.strokeStyle = "#ffd76e";
    ctx.lineWidth = 2.8;
    ctx.stroke();
    text(ctx, "🏆 Harbour Master!", VIEW_W / 2, y + 70, { font: `bold 46px ${FONT}`, fill: "#ffd76e", align: "center" });
    text(ctx, "Every difference found, dusk to storm.", VIEW_W / 2, y + 116,
      { font: `italic 20px ${FONT}`, fill: "#b9c6de", align: "center" });
    text(ctx, `Final score  ${this.score}`, VIEW_W / 2, y + 172, { font: `bold 32px ${SANS}`, fill: "#f4ead2", align: "center" });
    text(ctx, `Mistakes ${this.totalMistakes} · Hints used ${this.totalHints}`, VIEW_W / 2, y + 214,
      { font: `19px ${SANS}`, fill: "#b9c6de", align: "center" });
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, y + 282, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#c98a2e";
    ctx.fill();
    ctx.strokeStyle = "#ffd76e";
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, this.grade(), VIEW_W / 2, y + 284, { font: `bold 46px ${FONT}`, fill: "#fff8e6", align: "center" });
    this.drawButton(ctx, VIEW_W / 2 - 170, y + h - 74, 340, 54, "↻  Play again  (Enter)",
      () => this.startGame(), { primary: true });
  }

  // ---- Screenshot staging ----------------------------------------------------
  // ?shot=cover|hint|storm|win deals a fixed, honest mid-game state: real
  // differences marked found through the same flags play uses, a real hint
  // ring, a real win. Animation time is frozen by the caller.

  stageShot(name) {
    this.elapsed = 40;
    if (name === "hint") {
      this.score = 1180;
      this.loadLevel(1);
      this.state = "playing";
      this.markFound(["sunRays", "kiteGone", "cat"]);
      this.timeLeft = 141;
      this.hintsLeft = 2;
      this.totalHints = 1;
      this.hintDiff = this.diffs.find((d) => d.key === "buntingFlag");
      this.hintUntil = this.elapsed + 60;
      this.say("A lantern glows where something differs… (−150)");
    } else if (name === "storm") {
      this.score = 2875;
      this.loadLevel(2);
      this.state = "playing";
      this.markFound(["moonPhase", "bigStar", "beam", "clock", "bulbColor"]);
      this.timeLeft = 167;
      this.hintsLeft = 3;
      this.mistakes = 1;
      this.say("Found! One lantern turned green  (+125)");
    } else if (name === "win") {
      this.loadLevel(2);
      this.markFound(this.diffs.map((d) => d.key));
      this.score = 4985;
      this.totalMistakes = 3;
      this.totalHints = 2;
      this.timeLeft = 84;
      this.hintsLeft = 2;
      this.state = "win";
      this.say("Every difference found, dusk to storm.");
    } else {
      // cover: level 1 mid-hunt, four marked and spread across the scene,
      // six still hiding (flag, bulb, crate, sign, buoy, extra gull).
      this.score = 1450;
      this.loadLevel(0);
      this.state = "playing";
      this.markFound(["moonPhase", "beam", "clock", "cat"]);
      this.timeLeft = 118;
      this.hintsLeft = 3;
      this.mistakes = 1;
      this.say("Found! The harbour cat wandered off  (+150)");
    }
    this.messageAt = this.elapsed;
  }

  markFound(keys) {
    for (const diff of this.diffs) {
      if (keys.includes(diff.key)) diff.found = true;
    }
  }
}
