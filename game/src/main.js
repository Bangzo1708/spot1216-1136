// Boot for Lantern Harbor: size the canvas to the window, wire mouse and
// keyboard into the game, and run the animation loop. Query parameters:
//   ?seed=<text>   deal a particular harbour layout (default "lantern")
//   ?shot=<name>   stage a frozen screenshot scene (cover|hint|storm|win)

import { LanternHarbor, VIEW_W, VIEW_H } from "./game.js";

const params = new URLSearchParams(location.search);
const seed = params.get("seed") || "lantern";
const shot = params.get("shot");

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");

const game = new LanternHarbor(seed);
if (shot) game.stageShot(shot);

/** Fit the 1280x800 view into the window, keeping the aspect ratio. */
function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW_H * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
}
window.addEventListener("resize", resize);
resize();

/** Convert a mouse event into view coordinates. */
function viewPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  const point = viewPoint(event);
  game.click(point.x, point.y);
  announce();
});

window.addEventListener("keydown", (event) => {
  if ([" ", "ArrowUp", "ArrowDown"].includes(event.key)) event.preventDefault();
  game.key(event.key);
  announce();
});

// The clock should not run while the tab is hidden: pause on the way out.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") {
    game.state = "paused";
    announce();
  }
});

/** Keep the screen-reader status line in step with the game. */
function announce() {
  status.textContent =
    `${game.spec.name}. ${game.remaining} differences left, ` +
    `${game.foundCount} found. Score ${game.score}. ${game.message}`;
}
announce();

// Screenshot scenes freeze animation time so a seed always renders the same
// frame; live play runs on the real clock.
const FROZEN_T = 12.5;
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!shot) game.update(dt);
  const scaleX = canvas.width / VIEW_W;
  const scaleY = canvas.height / VIEW_H;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  game.draw(ctx, shot ? FROZEN_T : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
