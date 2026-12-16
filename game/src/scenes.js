// Scene definitions for Lantern Harbor: one harbour, three times of day.
// buildHarbor lays out every element once; each level then picks its palette
// and its set of differences from a shared pool. A difference knows where it
// sits (x, y, click radius), what to call it when found, and how to mutate
// the right-hand panel's copy of the scene.

import { makeRng } from "./rng.js";
import { findElement, HORIZON } from "./paint.js";

const DOCK_Y = 486;

const PALETTES = {
  dusk: {
    skyTop: "#2b3a67", skyMid: "#7a4a72", skyLow: "#e8875a",
    glow: "rgba(255,150,90,0.55)", glowX: 190,
    hills: "#3c3f63", waterTop: "#3d5a80", waterBottom: "#1d2f4a",
    sparkle: "255,190,130", moonShadow: "#40406e",
    walls: ["#e8b4a0", "#f2d5a0", "#c9d6c5", "#e5c3d8", "#a8c8dc"],
    roofs: ["#8a4a52", "#6e4a5e", "#7a3f3f", "#5e4a6e", "#8a5a44"],
    dockWood: "#7a5638", dockDark: "#5d4030", rock: "#4a4258", rockLight: "#655a78",
    starCount: 70, litChance: 0.62,
  },
  morning: {
    skyTop: "#6fb9dd", skyMid: "#bfe6f2", skyLow: "#fdf0d0",
    glow: "rgba(255,220,140,0.6)", glowX: 120,
    hills: "#6fa287", waterTop: "#4fa3c4", waterBottom: "#2a6f97",
    sparkle: "255,255,255", moonShadow: "#8fcbe8",
    walls: ["#f6cfa8", "#fbe8b8", "#cfe6c8", "#f4d2de", "#bcdcf0"],
    roofs: ["#b85c50", "#8a5a6e", "#a04a44", "#7a5a8a", "#b06a4a"],
    dockWood: "#96683f", dockDark: "#75502f", rock: "#7d7a72", rockLight: "#9a968c",
    starCount: 0, litChance: 0.18,
  },
  storm: {
    skyTop: "#10182e", skyMid: "#1d2a47", skyLow: "#33506b",
    glow: "rgba(140,180,220,0.28)", glowX: 500,
    hills: "#1c2740", waterTop: "#24405e", waterBottom: "#101f33",
    sparkle: "190,220,250", moonShadow: "#16213c",
    walls: ["#9a7f78", "#a89278", "#7d8b7d", "#8d7d8d", "#6d8296"],
    roofs: ["#4e3438", "#3e2f3e", "#45302f", "#332a42", "#4a362a"],
    dockWood: "#5a4028", dockDark: "#42301f", rock: "#2c3242", rockLight: "#3f475c",
    starCount: 110, litChance: 0.78,
  },
};

const HOUSE_LAYOUT = [
  { x: 30, w: 62, h: 72, roofH: 26 },
  { x: 100, w: 54, h: 94, roofH: 30, chimney: true },
  { x: 162, w: 72, h: 64, roofH: 34, clock: true },
  { x: 242, w: 58, h: 86, roofH: 28, awning: true },
  { x: 308, w: 64, h: 70, roofH: 26 },
];

/** Seeded window grid for one house; returns windows with stable ids. */
function houseWindows(rng, house, litChance) {
  const windows = [];
  const cols = house.w >= 64 ? 3 : 2;
  const rows = house.h >= 84 ? 3 : 2;
  let n = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const dx = 8 + c * ((house.w - 30) / Math.max(cols - 1, 1));
      const dy = 12 + r * 26;
      if (dy + 19 > house.h - 36 && c === cols - 1) continue; // keep the door clear
      windows.push({ id: `w${n}`, dx, dy, lit: rng.chance(litChance) });
      n += 1;
    }
  }
  return windows;
}

/** Points along a sagging string, matching the painters' quadratic curve. */
function stringPoints(x1, y1, x2, y2, sag, count) {
  const cx = (x1 + x2) / 2;
  const cy = Math.max(y1, y2) + sag * 2;
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    points.push({ x: a * x1 + b * cx + c * x2, y: a * y1 + b * cy + c * y2 });
  }
  return points;
}

/**
 * Lay out the harbour for one palette. Returns the element list plus the pool
 * of possible differences keyed by name, so levels can pick their sets.
 */
function buildHarbor(paletteName, seed) {
  const p = PALETTES[paletteName];
  const rng = makeRng(`${seed}-${paletteName}`);
  const elements = [];
  const add = (el) => {
    elements.push(el);
    return el;
  };

  add({ kind: "sky", id: "sky", top: p.skyTop, mid: p.skyMid, low: p.skyLow, glow: p.glow, glowX: p.glowX });

  const starPoints = [];
  for (let i = 0; i < p.starCount; i += 1) {
    starPoints.push({
      x: rng.range(6, 584), y: rng.range(6, 250),
      r: rng.range(0.8, 2.1), phase: rng.range(0, 6.28),
    });
  }
  add({
    kind: "stars", id: "stars", points: starPoints,
    bigStar: { x: 212, y: 56 }, bigStarHidden: paletteName === "morning",
  });

  if (paletteName === "morning") {
    add({ kind: "sun", id: "sun", x: 94, y: 80, r: 30, rays: 12 });
  } else {
    add({
      kind: "moon", id: "moon", x: 94, y: 80, r: 32,
      phase: paletteName === "dusk" ? "crescent" : "full", shadow: p.moonShadow,
    });
  }

  const cloudFill = paletteName === "morning" ? "rgba(255,255,255,0.92)"
    : paletteName === "storm" ? "rgba(52,64,88,0.92)" : "rgba(122,84,110,0.85)";
  const cloud = (id, x, y, w, phase) => add({
    kind: "cloud", id, x, y, w, phase, fill: cloudFill,
    puffs: [[-w * 0.32, 2, w * 0.2], [-w * 0.1, -8, w * 0.27], [w * 0.16, -5, w * 0.23], [w * 0.36, 3, w * 0.16]],
  });
  cloud("cloud1", 318, 66, 118, 0.4);
  cloud("cloud2", 462, 42, 92, 2.1);
  cloud("cloud3", 158, 142, 84, 4.0);

  add({
    kind: "hills", id: "hills", fill: p.hills, snow: paletteName === "morning",
    ridge: [[0, HORIZON], [0, 268], [70, 224], [138, 258], [214, 206], [292, 250], [368, 222], [440, 262], [512, 238], [590, 272], [590, HORIZON]],
    peaks: [[214, 206], [368, 222]],
  });

  const waterDashes = [];
  for (let i = 0; i < 90; i += 1) {
    waterDashes.push({
      x: rng.range(4, 560), y: rng.range(HORIZON + 8, DOCK_Y - 6),
      len: rng.range(8, 30), phase: rng.range(0, 6.28),
    });
  }
  add({ kind: "water", id: "water", top: p.waterTop, bottom: p.waterBottom, sparkle: p.sparkle, dashes: waterDashes });
  add({ kind: "reflection", id: "reflMoon", x: 94, y: HORIZON + 16, w: 30, rows: 6, rgb: paletteName === "morning" ? "255,220,140" : "247,234,208" });
  add({ kind: "reflection", id: "reflHouses", x: 198, y: HORIZON + 12, w: 150, rows: 4, rgb: "255,214,140" });
  add({ kind: "reflection", id: "reflLight", x: 508, y: HORIZON + 34, w: 36, rows: 7, rgb: "255,226,150" });

  HOUSE_LAYOUT.forEach((house, i) => {
    add({
      kind: "house", id: `house${i + 1}`,
      x: house.x, baseY: HORIZON + 2, w: house.w, h: house.h, roofH: house.roofH,
      wall: p.walls[i], roof: p.roofs[i],
      door: ["#7a3f3f", "#2e6f6a", "#5e4a6e", "#8a5a2e", "#33506b"][i],
      doorX: house.w - 26,
      windows: houseWindows(rng, house, p.litChance),
      chimney: Boolean(house.chimney), smoke: Boolean(house.chimney),
      clock: Boolean(house.clock),
      awning: Boolean(house.awning), awningA: "#c2543e", awningB: "#fdf0d8",
      darkWindow: null,
    });
  });

  // Lantern string across the waterfront houses.
  const bulbColors = ["#ffb84d", "#ff8a5c", "#ffd76e", "#ff9e7a", "#ffb84d", "#ffd76e", "#ff8a5c", "#ffb84d", "#ffd76e"];
  const bulbs = stringPoints(26, 232, 398, 222, 30, 9)
    .map((pt, i) => ({ x: pt.x, y: pt.y, color: bulbColors[i] }));
  add({ kind: "lanternString", id: "lanterns", x1: 26, y1: 232, x2: 398, y2: 222, sag: 30, bulbs });

  if (paletteName === "morning") {
    const flagColors = ["#e2543e", "#f2b134", "#2e9e8a", "#4a7ec2", "#e2789e", "#f2b134", "#2e9e8a", "#e2543e", "#4a7ec2", "#e2789e", "#f2b134"];
    const flags = stringPoints(148, 306, 352, 358, 26, 11)
      .map((pt, i) => ({ x: pt.x, y: pt.y, color: flagColors[i] }));
    add({ kind: "bunting", id: "bunting", x1: 148, y1: 306, x2: 352, y2: 358, sag: 26, flags });
    add({ kind: "kite", id: "kite", x: 430, y: 108, colorA: "#e2543e", colorB: "#f2b134", hidden: false });
  }

  add({
    kind: "lighthouse", id: "lighthouse", x: 508, baseY: 350, lampY: 140,
    bandA: "#e8e2d4", bandB: "#c2543e", roof: "#37424f",
    flagColor: "#c2543e", beam: paletteName !== "morning",
    windowLit: paletteName !== "morning", rock: p.rock, rockLight: p.rockLight,
  });

  add({
    kind: "sailboat", id: "sailboat", x: 148, y: 424, phase: 0.7,
    sail: "#fdf6e0", sailShade: "#e8dcc0", sailStripe: true, stripeColor: "#2e9e8a",
    flagColor: "#e2543e", hull: "#33506b", hullTrim: "#e8e2d4",
  });
  add({
    kind: "fishingBoat", id: "fishing", x: 332, y: 448, phase: 2.4, name: "PELICAN",
    cabin: "#e8e2d4", cabinRoof: "#8a4a52", cabinDoor: "#2e6f6a",
    // Always lit / always hung: both are differences on the morning level,
    // so the left panel must show them present at every time of day.
    cabinWindowLit: true, hull: "#7a3f3f", hullTrim: "#f2d5a0",
  });
  add({
    kind: "rowboat", id: "rowboat", x: 458, y: 464, phase: 4.1,
    hull: "#2e6f6a", hullTrim: "#f2d5a0", lantern: true,
  });
  add({ kind: "buoy", id: "buoy1", x: 258, y: 388, phase: 1.2, colorA: "#c2543e", colorB: "#fdf6e0", hidden: false });
  add({ kind: "buoy", id: "buoy2", x: 552, y: 402, phase: 3.3, colorA: "#e8a13a", colorB: "#37424f", hidden: false });

  const gullFill = paletteName === "storm" ? "#aebfd4" : "#fdf6e0";
  add({ kind: "gull", id: "gull1", x: 238, y: 152, phase: 0.5, fill: gullFill });
  add({ kind: "gull", id: "gull2", x: 284, y: 130, phase: 2.2, fill: gullFill });
  add({ kind: "gull", id: "gull3", x: 392, y: 166, phase: 4.4, fill: gullFill });

  add({ kind: "dock", id: "dock", y: DOCK_Y, wood: p.dockWood, woodDark: p.dockDark, posts: [170, 262, 424] });
  add({ kind: "crate", id: "crateA", x: 84, y: DOCK_Y - 34, s: 34, wood: "#a9744f", fish: false, hidden: false });
  add({ kind: "crate", id: "crateB", x: 120, y: DOCK_Y - 34, s: 34, wood: "#96683f", fish: false, hidden: false });
  add({ kind: "crate", id: "crateTop", x: 102, y: DOCK_Y - 68, s: 34, wood: "#b9835a", fish: true, hidden: false });
  add({ kind: "cat", id: "cat", x: 212, y: DOCK_Y, fur: "#e8973e", furDark: "#c4742a", chest: "#fdf0d8", hidden: false });
  add({
    kind: "signpost", id: "signpost", x: 306, baseY: DOCK_Y,
    topDir: 1, topText: "FERRY →", lowText: "← MARKET",
  });
  add({ kind: "ropeCoil", id: "rope", x: 392, y: DOCK_Y + 28 });
  add({ kind: "barrel", id: "barrel1", x: 442, y: DOCK_Y, wood: "#8a5f3f", top: "#a9744f" });
  add({ kind: "barrel", id: "barrel2", x: 476, y: DOCK_Y, wood: "#7a5638", top: "#96683f" });
  add({ kind: "anchor", id: "anchor", x: 518, y: DOCK_Y, hidden: false });
  add({ kind: "lampPost", id: "lamp1", x: 58, baseY: DOCK_Y });
  add({ kind: "lampPost", id: "lamp2", x: 556, baseY: DOCK_Y });

  if (paletteName === "storm") {
    const drops = [];
    for (let i = 0; i < 130; i += 1) {
      drops.push({ x: rng.range(-30, 590), y: rng.range(0, 540), speed: rng.range(330, 470) });
    }
    add({ kind: "rain", id: "rain", drops });
  }

  // ---- The difference pool -------------------------------------------------
  const midBulb = bulbs[4];
  const house5 = findElement(elements, "house5");
  const darkWin = house5.windows[1] || house5.windows[0];
  darkWin.lit = true; // the windowDark difference needs it lit on the left
  const pool = {
    moonPhase: {
      x: 94, y: 80, r: 44, label: "The moon changed its phase",
      apply(els) {
        const moon = findElement(els, "moon");
        moon.phase = moon.phase === "crescent" ? "full" : "crescent";
      },
    },
    sunRays: {
      x: 94, y: 80, r: 48, label: "The sun lost some rays",
      apply(els) { findElement(els, "sun").rays = 8; },
    },
    bigStar: {
      x: 212, y: 56, r: 26, label: "The brightest star went out",
      apply(els) { findElement(els, "stars").bigStarHidden = true; },
    },
    beam: {
      x: 392, y: 178, r: 54, label: "The lighthouse beam went dark",
      apply(els) { findElement(els, "lighthouse").beam = false; },
    },
    lighthouseWindow: {
      x: 508, y: 230, r: 22, label: "A lighthouse window went dark",
      apply(els) { findElement(els, "lighthouse").windowLit = false; },
    },
    flagColor: {
      x: 161, y: 308, r: 28, label: "The sailboat pennant changed colour",
      apply(els) { findElement(els, "sailboat").flagColor = "#4a7ec2"; },
    },
    sailStripe: {
      x: 172, y: 372, r: 36, label: "The sail lost its stripe",
      apply(els) { findElement(els, "sailboat").sailStripe = false; },
    },
    clock: {
      x: 198, y: 259, r: 24, label: "The gable clock vanished",
      apply(els) { findElement(els, "house3").clock = false; },
    },
    awning: {
      x: 271, y: 297, r: 34, label: "The shop awning changed colour",
      apply(els) {
        const house = findElement(els, "house4");
        house.awningA = "#2e9e8a";
      },
    },
    smoke: {
      x: 148, y: 184, r: 32, label: "The chimney stopped smoking",
      apply(els) { findElement(els, "house2").smoke = false; },
    },
    windowDark: {
      x: house5.x + darkWin.dx + 7, y: HORIZON + 2 - house5.h + darkWin.dy + 9, r: 22,
      label: "A cottage window went dark",
      apply(els) { findElement(els, "house5").darkWindow = darkWin.id; },
    },
    bulbColor: {
      x: midBulb.x, y: midBulb.y + 16, r: 24, label: "One lantern turned green",
      apply(els) { findElement(els, "lanterns").bulbs[4].color = "#3ec97e"; },
    },
    cat: {
      x: 212, y: 452, r: 36, label: "The harbour cat wandered off",
      apply(els) { findElement(els, "cat").hidden = true; },
    },
    crateTop: {
      x: 119, y: DOCK_Y - 51, r: 32, label: "The top fish crate is missing",
      apply(els) { findElement(els, "crateTop").hidden = true; },
    },
    signFlip: {
      x: 335, y: 420, r: 36, label: "The ferry sign points the wrong way",
      apply(els) {
        const sign = findElement(els, "signpost");
        sign.topDir = -1;
        sign.topText = "← FERRY";
        sign.lowText = "MARKET →";
      },
    },
    buoyGone: {
      x: 258, y: 384, r: 28, label: "A buoy drifted away",
      apply(els) { findElement(els, "buoy1").hidden = true; },
    },
    buoyColor: {
      x: 552, y: 398, r: 28, label: "The channel buoy was repainted",
      apply(els) {
        const buoy = findElement(els, "buoy2");
        buoy.colorA = "#2e9e8a";
        buoy.colorB = "#fdf6e0";
      },
    },
    gullExtra: {
      x: 340, y: 108, r: 30, label: "An extra gull joined the flock",
      apply(els) {
        els.push({ kind: "gull", id: "gullExtra", x: 340, y: 108, phase: 1.1, fill: gullFill });
      },
    },
    anchor: {
      x: 518, y: 452, r: 32, label: "The old anchor is gone",
      apply(els) { findElement(els, "anchor").hidden = true; },
    },
    reflectionGone: {
      x: 508, y: 392, r: 36, label: "The lighthouse lost its reflection",
      apply(els) { findElement(els, "reflLight").hidden = true; },
    },
    kiteGone: {
      x: 430, y: 108, r: 36, label: "The regatta kite flew away",
      apply(els) { findElement(els, "kite").hidden = true; },
    },
    buntingFlag: {
      x: 250, y: 378, r: 26, label: "One bunting flag changed colour",
      apply(els) { findElement(els, "bunting").flags[5].color = "#37424f"; },
    },
    cabinWindow: {
      x: 307, y: 419, r: 22, label: "The fishing boat cabin went dark",
      apply(els) { findElement(els, "fishing").cabinWindowLit = false; },
    },
    rowboatLantern: {
      x: 424, y: 436, r: 26, label: "The rowboat lantern is missing",
      apply(els) { findElement(els, "rowboat").lantern = false; },
    },
  };

  return { elements, pool };
}

export const LEVELS = [
  {
    name: "Lantern Harbor",
    subtitle: "Level 1 · Dusk at the quay",
    palette: "dusk",
    time: 170,
    hints: 3,
    radiusScale: 1,
    diffKeys: ["moonPhase", "beam", "flagColor", "clock", "bulbColor", "cat", "crateTop", "signFlip", "buoyGone", "gullExtra"],
  },
  {
    name: "Regatta Morning",
    subtitle: "Level 2 · Bunting and bright sails",
    palette: "morning",
    time: 195,
    hints: 3,
    radiusScale: 0.92,
    diffKeys: ["sunRays", "kiteGone", "sailStripe", "awning", "smoke", "buntingFlag", "cabinWindow", "rowboatLantern", "cat", "signFlip", "buoyColor", "gullExtra"],
  },
  {
    name: "Moonlit Storm Watch",
    subtitle: "Level 3 · Rain, dark and fourteen secrets",
    palette: "storm",
    time: 225,
    hints: 4,
    radiusScale: 0.85,
    diffKeys: ["moonPhase", "bigStar", "beam", "lighthouseWindow", "flagColor", "sailStripe", "clock", "awning", "windowDark", "bulbColor", "anchor", "reflectionGone", "buoyGone", "crateTop"],
  },
];

/**
 * Build one playable level: the left scene, the mutated right scene, and the
 * difference list with found flags reset.
 */
export function buildLevel(index, seed) {
  const spec = LEVELS[index];
  const { elements, pool } = buildHarbor(spec.palette, seed);
  const diffs = spec.diffKeys.map((key) => {
    const d = pool[key];
    return {
      key, x: d.x, y: d.y, r: Math.round(d.r * spec.radiusScale),
      label: d.label, apply: d.apply, found: false,
    };
  });
  return { spec, elements, diffs };
}
