// Canvas painters for Lantern Harbor. Every element of a scene is a small
// data object ({ kind, x, y, ... }) and each kind has one painter here, so a
// difference is just a mutated copy of an element: a recoloured flag, a
// missing cat, a window gone dark. Panel space is 590 x 540 units.

export const PANEL_W = 590;
export const PANEL_H = 540;
export const HORIZON = 332;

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

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, stroke, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** Four-point sparkle star. */
function sparkle(ctx, x, y, r, fill, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  poly(ctx, [
    [x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y], [x + r * 0.22, y + r * 0.22],
    [x, y + r], [x - r * 0.22, y + r * 0.22], [x - r, y], [x - r * 0.22, y - r * 0.22],
  ], fill);
  ctx.restore();
}

const PAINTERS = {
  sky(ctx, el) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
    g.addColorStop(0, el.top);
    g.addColorStop(0.55, el.mid);
    g.addColorStop(1, el.low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PANEL_W, HORIZON + 2);
    if (el.glow) {
      const rg = ctx.createRadialGradient(el.glowX, HORIZON, 10, el.glowX, HORIZON, 300);
      rg.addColorStop(0, el.glow);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, PANEL_W, HORIZON + 2);
    }
  },

  stars(ctx, el, t) {
    for (const s of el.points) {
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.phase);
      circle(ctx, s.x, s.y, s.r, `rgba(255,246,214,${(0.35 + 0.6 * tw).toFixed(3)})`);
    }
    if (el.bigStar && !el.bigStarHidden) {
      const tw = 0.8 + 0.2 * Math.sin(t * 2.3);
      sparkle(ctx, el.bigStar.x, el.bigStar.y, 13 * tw, "#fff3c4", 0.95);
      circle(ctx, el.bigStar.x, el.bigStar.y, 3, "#fffbe8");
    }
  },

  moon(ctx, el) {
    circle(ctx, el.x, el.y, el.r, "#f7ead0");
    circle(ctx, el.x - el.r * 0.35, el.y - el.r * 0.2, el.r * 0.16, "#e3d2ab");
    circle(ctx, el.x + el.r * 0.3, el.y + el.r * 0.38, el.r * 0.12, "#e8d8b4");
    circle(ctx, el.x + el.r * 0.45, el.y - el.r * 0.42, el.r * 0.09, "#e3d2ab");
    if (el.phase === "crescent") {
      // Overlay a sky-tinted disc to bite the crescent out of the moon;
      // el.shadow is sampled from the scene palette so the bite blends in.
      circle(ctx, el.x + el.r * 0.58, el.y - el.r * 0.2, el.r * 0.9, el.shadow);
    }
    // Halo last, so its soft edge melts over the crescent bite.
    const halo = ctx.createRadialGradient(el.x, el.y, el.r * 0.4, el.x, el.y, el.r * 2.6);
    halo.addColorStop(0, "rgba(255,240,196,0.42)");
    halo.addColorStop(1, "rgba(255,240,196,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(el.x - el.r * 2.6, el.y - el.r * 2.6, el.r * 5.2, el.r * 5.2);
  },

  sun(ctx, el, t) {
    const halo = ctx.createRadialGradient(el.x, el.y, 8, el.x, el.y, 120);
    halo.addColorStop(0, "rgba(255,214,120,0.75)");
    halo.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(el.x - 120, el.y - 120, 240, 240);
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate(t * 0.05);
    ctx.strokeStyle = "rgba(255,196,86,0.85)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let i = 0; i < el.rays; i += 1) {
      const a = (i / el.rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (el.r + 7), Math.sin(a) * (el.r + 7));
      ctx.lineTo(Math.cos(a) * (el.r + 20), Math.sin(a) * (el.r + 20));
      ctx.stroke();
    }
    ctx.restore();
    circle(ctx, el.x, el.y, el.r, "#ffd76e");
    circle(ctx, el.x, el.y, el.r * 0.78, "#ffe79a");
  },

  cloud(ctx, el, t) {
    const drift = Math.sin(t * 0.11 + el.phase) * 5;
    ctx.save();
    ctx.translate(el.x + drift, el.y);
    ctx.fillStyle = el.fill;
    for (const [dx, dy, r] of el.puffs) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(-el.w / 2, -4, el.w, 12);
    ctx.restore();
  },

  hills(ctx, el) {
    poly(ctx, el.ridge, el.fill);
    if (el.snow) {
      for (const [x, y] of el.peaks) {
        poly(ctx, [[x - 13, y + 15], [x, y], [x + 13, y + 15], [x + 5, y + 11], [x, y + 16], [x - 5, y + 11]], "rgba(255,255,255,0.85)");
      }
    }
  },

  water(ctx, el, t) {
    const g = ctx.createLinearGradient(0, HORIZON, 0, PANEL_H);
    g.addColorStop(0, el.top);
    g.addColorStop(1, el.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, HORIZON, PANEL_W, PANEL_H - HORIZON);
    ctx.lineCap = "round";
    for (const d of el.dashes) {
      const shimmer = 0.5 + 0.5 * Math.sin(t * 1.9 + d.phase);
      ctx.strokeStyle = `rgba(${el.sparkle},${(0.1 + 0.3 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.len, d.y);
      ctx.stroke();
    }
  },

  reflection(ctx, el, t) {
    if (el.hidden) return;
    for (let i = 0; i < el.rows; i += 1) {
      const y = el.y + i * 9;
      const wob = Math.sin(t * 2.4 + i * 1.3) * 4;
      const w = el.w * (1 - i / (el.rows * 1.6));
      ctx.strokeStyle = `rgba(${el.rgb},${(0.5 - i * 0.045).toFixed(3)})`;
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(el.x - w / 2 + wob, y);
      ctx.lineTo(el.x + w / 2 + wob, y);
      ctx.stroke();
    }
  },

  lighthouse(ctx, el, t) {
    // Light beam first, sweeping gently.
    if (el.beam) {
      const sway = Math.sin(t * 0.45) * 14;
      const grad = ctx.createLinearGradient(el.x, el.lampY, el.x - 240, el.lampY + 60);
      grad.addColorStop(0, "rgba(255,236,170,0.78)");
      grad.addColorStop(0.55, "rgba(255,236,170,0.34)");
      grad.addColorStop(1, "rgba(255,236,170,0)");
      ctx.fillStyle = grad;
      poly(ctx, [
        [el.x - 8, el.lampY - 8],
        [el.x - 248, el.lampY + 6 + sway],
        [el.x - 248, el.lampY + 74 + sway],
        [el.x - 8, el.lampY + 10],
      ], grad);
    }
    // Rocky point.
    poly(ctx, [
      [el.x - 62, el.baseY + 16], [el.x - 40, el.baseY - 8], [el.x - 12, el.baseY - 2],
      [el.x + 22, el.baseY - 10], [el.x + 56, el.baseY + 6], [el.x + 66, el.baseY + 18],
    ], el.rock);
    poly(ctx, [
      [el.x - 40, el.baseY - 8], [el.x - 12, el.baseY - 2], [el.x - 22, el.baseY + 12], [el.x - 48, el.baseY + 10],
    ], el.rockLight);
    // Tapered tower with painted bands, clipped to the taper.
    const topY = el.lampY + 26;
    const halfBase = 27;
    const halfTop = 19;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(el.x - halfBase, el.baseY);
    ctx.lineTo(el.x - halfTop, topY);
    ctx.lineTo(el.x + halfTop, topY);
    ctx.lineTo(el.x + halfBase, el.baseY);
    ctx.closePath();
    ctx.clip();
    const bands = 5;
    const bandH = (el.baseY - topY) / bands;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? el.bandA : el.bandB;
      ctx.fillRect(el.x - halfBase, topY + i * bandH, halfBase * 2, bandH + 1);
    }
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(el.x + 6, topY, halfBase, el.baseY - topY);
    ctx.restore();
    // Door and two small windows.
    rr(ctx, el.x - 8, el.baseY - 34, 16, 34, 7);
    ctx.fillStyle = "#4a3226";
    ctx.fill();
    circle(ctx, el.x + 4, el.baseY - 16, 2, "#ffd76e");
    for (const wy of [el.baseY - 78, el.baseY - 128]) {
      rr(ctx, el.x - 6, wy, 12, 16, 5);
      ctx.fillStyle = el.windowLit ? "#ffe9a8" : "#33506b";
      ctx.fill();
      ctx.strokeStyle = "rgba(40,26,18,0.7)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Gallery deck, lamp room, roof.
    rr(ctx, el.x - 27, el.lampY + 18, 54, 9, 3);
    ctx.fillStyle = "#37424f";
    ctx.fill();
    for (let i = 0; i < 7; i += 1) line(ctx, el.x - 24 + i * 8, el.lampY + 18, el.x - 24 + i * 8, el.lampY + 6, "#37424f", 2);
    line(ctx, el.x - 26, el.lampY + 6, el.x + 26, el.lampY + 6, "#37424f", 2.4);
    const lampGlow = ctx.createRadialGradient(el.x, el.lampY, 2, el.x, el.lampY, 46);
    lampGlow.addColorStop(0, "rgba(255,240,180,0.95)");
    lampGlow.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = lampGlow;
    ctx.fillRect(el.x - 46, el.lampY - 46, 92, 92);
    rr(ctx, el.x - 15, el.lampY - 16, 30, 34, 4);
    ctx.fillStyle = "#fff2bd";
    ctx.fill();
    ctx.strokeStyle = "#37424f";
    ctx.lineWidth = 3;
    ctx.stroke();
    line(ctx, el.x, el.lampY - 16, el.x, el.lampY + 18, "#37424f", 2.4);
    poly(ctx, [[el.x - 22, el.lampY - 16], [el.x, el.lampY - 40], [el.x + 22, el.lampY - 16]], el.roof);
    // Flag on its pole.
    line(ctx, el.x, el.lampY - 40, el.x, el.lampY - 66, "#2e2a26", 2.6);
    const wave = Math.sin(t * 3.2) * 3;
    poly(ctx, [
      [el.x, el.lampY - 66], [el.x + 30, el.lampY - 60 + wave], [el.x, el.lampY - 52],
    ], el.flagColor);
    circle(ctx, el.x, el.lampY - 68, 3.4, "#ffd76e");
  },

  house(ctx, el, t) {
    const { x, baseY, w, h } = el;
    // Chimney and smoke behind the roof line.
    if (el.chimney) {
      ctx.fillStyle = "#7a4a3a";
      ctx.fillRect(x + w - 20, baseY - h - 30, 12, 30);
      ctx.fillStyle = "#5d382c";
      ctx.fillRect(x + w - 22, baseY - h - 34, 16, 6);
      if (el.smoke) {
        for (let i = 0; i < 4; i += 1) {
          const rise = (t * 9 + i * 13) % 52;
          const a = 0.5 * (1 - rise / 52);
          circle(ctx, x + w - 14 + Math.sin(t + i * 2) * 3 + rise * 0.22, baseY - h - 40 - rise, 5 + rise * 0.16, `rgba(240,240,245,${a.toFixed(3)})`);
        }
      }
    }
    // Walls with a soft side shade.
    ctx.fillStyle = el.wall;
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.13)";
    ctx.fillRect(x + w - 12, baseY - h, 12, h);
    // Roof.
    poly(ctx, [[x - 6, baseY - h], [x + w / 2, baseY - h - el.roofH], [x + w + 6, baseY - h]], el.roof);
    poly(ctx, [[x + w / 2, baseY - h - el.roofH], [x + w + 6, baseY - h], [x + w / 2, baseY - h]], "rgba(0,0,0,0.16)");
    // Door.
    rr(ctx, x + el.doorX, baseY - 34, 17, 34, 6);
    ctx.fillStyle = el.door;
    ctx.fill();
    circle(ctx, x + el.doorX + 13, baseY - 17, 2, "#ffd76e");
    // Windows: seeded lit pattern, one may be the difference.
    for (const win of el.windows) {
      const lit = win.id === el.darkWindow ? false : win.lit;
      rr(ctx, x + win.dx, baseY - h + win.dy, 15, 19, 3);
      ctx.fillStyle = lit ? "#ffe9a8" : "#2e4a63";
      ctx.fill();
      ctx.strokeStyle = "rgba(46,32,24,0.75)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      line(ctx, x + win.dx + 7.5, baseY - h + win.dy, x + win.dx + 7.5, baseY - h + win.dy + 19, "rgba(46,32,24,0.6)", 1.4);
      if (lit) {
        ctx.fillStyle = "rgba(255,220,140,0.16)";
        ctx.fillRect(x + win.dx - 3, baseY - h + win.dy - 3, 21, 25);
      }
    }
    // Striped shop awning.
    if (el.awning) {
      const ay = baseY - 44;
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? el.awningA : el.awningB;
        const ax = x + 4 + i * ((w - 8) / 6);
        poly(ctx, [[ax, ay], [ax + (w - 8) / 6, ay], [ax + (w - 8) / 6 + 3, ay + 13], [ax + 3, ay + 13]], ctx.fillStyle);
        circle(ctx, ax + (w - 8) / 12 + 3, ay + 13, (w - 8) / 12, ctx.fillStyle);
      }
    }
    // Gable clock.
    if (el.clock) {
      const cx = x + w / 2;
      const cy = baseY - h - el.roofH / 2 + 6;
      circle(ctx, cx, cy, 11, "#fdf6e0");
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.strokeStyle = "#4a3226";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      line(ctx, cx, cy, cx + 1, cy - 7, "#4a3226", 2.2);
      line(ctx, cx, cy, cx + 6, cy + 3, "#4a3226", 2.2);
      circle(ctx, cx, cy, 1.8, "#b8433a");
    }
  },

  lanternString(ctx, el, t) {
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.quadraticCurveTo((el.x1 + el.x2) / 2, Math.max(el.y1, el.y2) + el.sag * 2, el.x2, el.y2);
    ctx.strokeStyle = "rgba(30,24,20,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    el.bulbs.forEach((bulb, i) => {
      const sway = Math.sin(t * 1.6 + i * 0.9) * 2;
      line(ctx, bulb.x, bulb.y, bulb.x + sway, bulb.y + 9, "rgba(30,24,20,0.8)", 1.6);
      const glow = ctx.createRadialGradient(bulb.x + sway, bulb.y + 16, 1, bulb.x + sway, bulb.y + 16, 20);
      glow.addColorStop(0, bulb.color + "cc");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(bulb.x + sway - 20, bulb.y - 4, 40, 40);
      circle(ctx, bulb.x + sway, bulb.y + 16, 6.4, bulb.color);
      circle(ctx, bulb.x + sway - 2, bulb.y + 13.6, 2, "rgba(255,255,255,0.85)");
    });
  },

  bunting(ctx, el, t) {
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.quadraticCurveTo((el.x1 + el.x2) / 2, Math.max(el.y1, el.y2) + el.sag * 2, el.x2, el.y2);
    ctx.strokeStyle = "rgba(60,44,32,0.75)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    el.flags.forEach((flag, i) => {
      const sway = Math.sin(t * 2.2 + i) * 2;
      poly(ctx, [
        [flag.x - 8, flag.y], [flag.x + 8, flag.y], [flag.x + sway, flag.y + 17],
      ], flag.color);
    });
  },

  lampPost(ctx, el, t) {
    line(ctx, el.x, el.baseY, el.x, el.baseY - 92, "#2c343c", 5);
    line(ctx, el.x - 10, el.baseY, el.x + 10, el.baseY, "#2c343c", 6);
    const flicker = 0.92 + 0.08 * Math.sin(t * 7 + el.x);
    const glow = ctx.createRadialGradient(el.x, el.baseY - 104, 2, el.x, el.baseY - 104, 44 * flicker);
    glow.addColorStop(0, "rgba(255,226,150,0.85)");
    glow.addColorStop(1, "rgba(255,226,150,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(el.x - 46, el.baseY - 150, 92, 92);
    poly(ctx, [[el.x - 13, el.baseY - 116], [el.x, el.baseY - 130], [el.x + 13, el.baseY - 116]], "#2c343c");
    rr(ctx, el.x - 9, el.baseY - 116, 18, 24, 3);
    ctx.fillStyle = "#ffe9a8";
    ctx.fill();
    ctx.strokeStyle = "#2c343c";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  },

  sailboat(ctx, el, t) {
    const bob = Math.sin(t * 1.15 + el.phase) * 3;
    const tilt = Math.sin(t * 0.9 + el.phase) * 0.016;
    ctx.save();
    ctx.translate(el.x, el.y + bob);
    ctx.rotate(tilt);
    // Rigging.
    line(ctx, 0, -118, -52, 6, "rgba(40,32,26,0.55)", 1.4);
    line(ctx, 0, -118, 54, 6, "rgba(40,32,26,0.55)", 1.4);
    // Main sail with an optional painted stripe.
    poly(ctx, [[4, -112], [4, -16], [50, -16]], el.sail);
    if (el.sailStripe) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(4, -112);
      ctx.lineTo(4, -16);
      ctx.lineTo(50, -16);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = el.stripeColor;
      ctx.fillRect(0, -58, 56, 13);
      ctx.restore();
    }
    poly(ctx, [[-4, -104], [-4, -16], [-42, -16]], el.sailShade);
    line(ctx, 0, -122, 0, 8, "#5d4030", 4.4);
    line(ctx, -46, -12, 54, -12, "#5d4030", 3.4);
    // Pennant flag at the masthead.
    const wave = Math.sin(t * 3.6 + el.phase) * 2.6;
    poly(ctx, [[0, -122], [26, -116 + wave], [0, -109]], el.flagColor);
    // Hull.
    poly(ctx, [[-56, 0], [58, 0], [44, 24], [-38, 24]], el.hull);
    ctx.fillStyle = el.hullTrim;
    ctx.fillRect(-56, -3, 114, 6);
    circle(ctx, -26, 12, 5, "#fdf6e0");
    circle(ctx, -4, 12, 5, "#fdf6e0");
    circle(ctx, 18, 12, 5, "#fdf6e0");
    ctx.restore();
    // Wake ripple.
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(el.x, el.y + 28 + bob * 0.4, 62, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  },

  fishingBoat(ctx, el, t) {
    const bob = Math.sin(t * 1.3 + el.phase) * 2.6;
    ctx.save();
    ctx.translate(el.x, el.y + bob);
    ctx.rotate(Math.sin(t * 0.8 + el.phase) * 0.012);
    // Mast with a hanging lantern.
    line(ctx, 18, -86, 18, -6, "#5d4030", 4);
    line(ctx, 18, -86, -44, -14, "rgba(40,32,26,0.55)", 1.4);
    line(ctx, 18, -70, 34, -70, "#5d4030", 3);
    const sway = Math.sin(t * 1.8 + el.phase) * 3;
    line(ctx, 34, -70, 34 + sway, -58, "rgba(30,24,20,0.8)", 1.6);
    const glow = ctx.createRadialGradient(34 + sway, -50, 1, 34 + sway, -50, 26);
    glow.addColorStop(0, "rgba(255,214,120,0.9)");
    glow.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(34 + sway - 26, -76, 52, 52);
    rr(ctx, 28 + sway, -58, 12, 15, 3);
    ctx.fillStyle = "#ffe9a8";
    ctx.fill();
    ctx.strokeStyle = "#37424f";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cabin.
    rr(ctx, -40, -44, 46, 38, 4);
    ctx.fillStyle = el.cabin;
    ctx.fill();
    poly(ctx, [[-44, -44], [-17, -58], [10, -44]], el.cabinRoof);
    rr(ctx, -32, -36, 14, 14, 3);
    ctx.fillStyle = el.cabinWindowLit ? "#ffe9a8" : "#2e4a63";
    ctx.fill();
    ctx.strokeStyle = "rgba(46,32,24,0.7)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    rr(ctx, -12, -36, 12, 30, 3);
    ctx.fillStyle = el.cabinDoor;
    ctx.fill();
    // Stacked fish crates and a coiled net on deck.
    rr(ctx, 26, -26, 26, 20, 2);
    ctx.fillStyle = "#a9744f";
    ctx.fill();
    line(ctx, 26, -16, 52, -16, "rgba(70,45,28,0.7)", 2);
    ctx.beginPath();
    ctx.ellipse(-52, -10, 12, 6, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#7d8b6a";
    ctx.lineWidth = 3.4;
    ctx.stroke();
    // Hull with name board.
    poly(ctx, [[-66, -6], [68, -6], [52, 22], [-48, 22]], el.hull);
    ctx.fillStyle = el.hullTrim;
    ctx.fillRect(-66, -9, 134, 6);
    rr(ctx, 0, 2, 46, 13, 3);
    ctx.fillStyle = "#fdf6e0";
    ctx.fill();
    ctx.fillStyle = "#37424f";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(el.name, 23, 12);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(el.x, el.y + 26 + bob * 0.4, 72, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  },

  rowboat(ctx, el, t) {
    const bob = Math.sin(t * 1.5 + el.phase) * 2.2;
    ctx.save();
    ctx.translate(el.x, el.y + bob);
    ctx.rotate(Math.sin(t + el.phase) * 0.02);
    poly(ctx, [[-40, 0], [42, 0], [30, 17], [-28, 17]], el.hull);
    ctx.fillStyle = el.hullTrim;
    ctx.fillRect(-40, -3, 82, 5);
    ctx.fillStyle = "#8a5f3f";
    ctx.fillRect(-22, 2, 44, 5);
    // Oar resting across, blade in the water.
    line(ctx, -6, -4, 46, 16, "#a9744f", 4);
    poly(ctx, [[42, 12], [58, 22], [50, 28], [38, 19]], "#a9744f");
    if (el.lantern) {
      line(ctx, -34, -2, -34, -22, "#5d4030", 3);
      const glow = ctx.createRadialGradient(-34, -28, 1, -34, -28, 22);
      glow.addColorStop(0, "rgba(255,214,120,0.9)");
      glow.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-56, -50, 44, 44);
      rr(ctx, -39, -35, 10, 13, 2.6);
      ctx.fillStyle = "#ffe9a8";
      ctx.fill();
      ctx.strokeStyle = "#37424f";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  },

  buoy(ctx, el, t) {
    if (el.hidden) return;
    const bob = Math.sin(t * 1.7 + el.phase) * 3;
    ctx.save();
    ctx.translate(el.x, el.y + bob);
    ctx.rotate(Math.sin(t * 1.2 + el.phase) * 0.09);
    poly(ctx, [[-13, 10], [13, 10], [8, -14], [-8, -14]], el.colorA);
    ctx.fillStyle = el.colorB;
    ctx.fillRect(-10.5, -4, 21, 8);
    line(ctx, 0, -14, 0, -26, "#37424f", 3);
    circle(ctx, 0, -30, 5, el.colorB);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(el.x, el.y + 13 + bob * 0.4, 22, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  },

  gull(ctx, el, t) {
    const drift = Math.sin(t * 0.35 + el.phase) * 9;
    const flap = Math.sin(t * 5.2 + el.phase * 3) * 5;
    const x = el.x + drift;
    const y = el.y + Math.sin(t * 0.9 + el.phase) * 3;
    ctx.strokeStyle = el.fill;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 15, y + flap);
    ctx.quadraticCurveTo(x - 6, y - 6, x, y);
    ctx.quadraticCurveTo(x + 6, y - 6, x + 15, y + flap);
    ctx.stroke();
    circle(ctx, x, y + 1, 3.2, el.fill);
  },

  kite(ctx, el, t) {
    if (el.hidden) return;
    const sway = Math.sin(t * 0.8) * 7;
    const x = el.x + sway;
    const y = el.y + Math.cos(t * 0.6) * 4;
    poly(ctx, [[x, y - 24], [x + 17, y], [x, y + 28], [x - 17, y]], el.colorA);
    poly(ctx, [[x, y - 24], [x + 17, y], [x, y]], el.colorB);
    poly(ctx, [[x, y + 28], [x - 17, y], [x, y]], el.colorB);
    ctx.beginPath();
    ctx.moveTo(x, y + 28);
    ctx.quadraticCurveTo(x - 14, y + 52, x + 4, y + 74);
    ctx.strokeStyle = "rgba(60,44,32,0.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (let i = 1; i <= 3; i += 1) {
      const bx = x - 8 + i * 5 + Math.sin(t * 2 + i) * 2;
      const by = y + 28 + i * 15;
      poly(ctx, [[bx - 6, by], [bx + 6, by], [bx, by + 8]], i % 2 ? el.colorA : el.colorB);
    }
  },

  dock(ctx, el) {
    ctx.fillStyle = el.wood;
    ctx.fillRect(0, el.y, PANEL_W, PANEL_H - el.y);
    ctx.fillStyle = el.woodDark;
    ctx.fillRect(0, el.y, PANEL_W, 7);
    ctx.strokeStyle = "rgba(52,34,20,0.55)";
    ctx.lineWidth = 2;
    for (let x = 26; x < PANEL_W; x += 52) line(ctx, x, el.y + 7, x - 6, PANEL_H, "rgba(52,34,20,0.4)", 2);
    line(ctx, 0, el.y + 30, PANEL_W, el.y + 30, "rgba(52,34,20,0.35)", 2);
    // Mooring posts with rope loops.
    for (const px of el.posts) {
      rr(ctx, px - 6, el.y - 20, 12, 30, 4);
      ctx.fillStyle = "#5d4030";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, el.y - 12, 9, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#c9a876";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  },

  crate(ctx, el) {
    if (el.hidden) return;
    rr(ctx, el.x, el.y, el.s, el.s, 3);
    ctx.fillStyle = el.wood;
    ctx.fill();
    ctx.strokeStyle = "rgba(70,45,28,0.8)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    line(ctx, el.x, el.y, el.x + el.s, el.y + el.s, "rgba(70,45,28,0.55)", 2.2);
    line(ctx, el.x + el.s, el.y, el.x, el.y + el.s, "rgba(70,45,28,0.55)", 2.2);
    if (el.fish) {
      // Painted fish mark on the crate face.
      ctx.save();
      ctx.translate(el.x + el.s / 2, el.y + el.s / 2);
      poly(ctx, [[-11, 0], [2, -6], [2, 6]], "#fdf6e0");
      poly(ctx, [[2, 0], [11, -6], [11, 6]], "#fdf6e0");
      circle(ctx, -6, -1.4, 1.6, "#37424f");
      ctx.restore();
    }
  },

  barrel(ctx, el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.quadraticCurveTo(-19, -22, -13, -42);
    ctx.lineTo(13, -42);
    ctx.quadraticCurveTo(19, -22, 15, 0);
    ctx.closePath();
    ctx.fillStyle = el.wood;
    ctx.fill();
    ctx.strokeStyle = "rgba(70,45,28,0.75)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -42, 13, 4.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.top;
    ctx.fill();
    ctx.stroke();
    for (const by of [-10, -32]) {
      ctx.strokeStyle = "#37424f";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-16.5, by);
      ctx.quadraticCurveTo(0, by + 3.4, 16.5, by);
      ctx.stroke();
    }
    ctx.restore();
  },

  cat(ctx, el, t) {
    if (el.hidden) return;
    const { x, y } = el; // y = dock surface the cat sits on
    const tailWag = Math.sin(t * 1.8) * 4;
    // Tail curling around.
    ctx.strokeStyle = el.fur;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 6);
    ctx.quadraticCurveTo(x + 34, y - 4, x + 30 + tailWag, y - 26);
    ctx.stroke();
    circle(ctx, x + 30 + tailWag, y - 27, 4.6, el.furDark);
    // Body, chest, head, ears.
    ctx.beginPath();
    ctx.ellipse(x, y - 20, 17, 21, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.fur;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 3, y - 14, 9, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.chest;
    ctx.fill();
    circle(ctx, x - 2, y - 48, 13.5, el.fur);
    poly(ctx, [[x - 14, y - 54], [x - 12, y - 68], [x - 4, y - 58]], el.fur);
    poly(ctx, [[x + 3, y - 59], [x + 10, y - 69], [x + 12, y - 53]], el.fur);
    poly(ctx, [[x - 11.4, y - 56], [x - 10.6, y - 64], [x - 6, y - 57.6]], "#f2a7a7");
    poly(ctx, [[x + 5.4, y - 58.4], [x + 9, y - 65], [x + 10, y - 55]], "#f2a7a7");
    // Stripes, closed happy eyes, nose, whiskers, paws.
    ctx.strokeStyle = el.furDark;
    ctx.lineWidth = 2.6;
    for (const dx of [-7, -2, 3]) line(ctx, x + dx, y - 60, x + dx, y - 55, el.furDark, 2.4);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x - 8, y - 47, 3.4, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 4, y - 47, 3.4, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    poly(ctx, [[x - 4.4, y - 42], [x + 0.4, y - 42], [x - 2, y - 38.6]], "#d96a6a");
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.3;
    line(ctx, x - 8, y - 41, x - 19, y - 43, "rgba(255,255,255,0.75)", 1.3);
    line(ctx, x - 8, y - 38.6, x - 18, y - 36.4, "rgba(255,255,255,0.75)", 1.3);
    line(ctx, x + 4, y - 41, x + 15, y - 43, "rgba(255,255,255,0.75)", 1.3);
    ctx.beginPath();
    ctx.ellipse(x - 9, y - 3, 7, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.chest;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 5, y - 3, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Little collar with a bell.
    ctx.strokeStyle = "#b8433a";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(x - 2, y - 38, 10.5, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    circle(ctx, x - 2, y - 27.4, 3.6, "#ffd76e");
  },

  signpost(ctx, el) {
    line(ctx, el.x, el.baseY, el.x, el.baseY - 78, "#5d4030", 6);
    circle(ctx, el.x, el.baseY - 82, 5, "#ffd76e");
    const board = (y, dir, text, fill) => {
      const w = 74;
      const x0 = dir > 0 ? el.x - 8 : el.x - w + 8;
      poly(ctx, dir > 0
        ? [[x0, y], [x0 + w - 12, y], [x0 + w, y + 10], [x0 + w - 12, y + 20], [x0, y + 20]]
        : [[x0 + 12, y], [x0 + w, y], [x0 + w, y + 20], [x0 + 12, y + 20], [x0, y + 10]], fill);
      ctx.fillStyle = "#fdf6e0";
      ctx.font = "bold 11.5px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(text, x0 + w / 2 + (dir > 0 ? -3 : 3), y + 14.5);
    };
    board(el.baseY - 76, el.topDir, el.topText, "#2e6f6a");
    board(el.baseY - 50, -el.topDir, el.lowText, "#b8643a");
  },

  ropeCoil(ctx, el) {
    for (let i = 3; i >= 1; i -= 1) {
      ctx.beginPath();
      ctx.ellipse(el.x, el.y, i * 9, i * 4.2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 ? "#c9a876" : "#b08d5a";
      ctx.lineWidth = 4.4;
      ctx.stroke();
    }
  },

  anchor(ctx, el) {
    if (el.hidden) return;
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate(0.16);
    ctx.strokeStyle = "#37424f";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    line(ctx, 0, -52, 0, 0, "#37424f", 6.4);
    line(ctx, -17, -42, 17, -42, "#37424f", 5.4);
    ctx.beginPath();
    ctx.arc(0, -58, 7, 0, Math.PI * 2);
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -16, 24, Math.PI * 0.12, Math.PI * 0.88);
    ctx.lineWidth = 6;
    ctx.stroke();
    poly(ctx, [[-27, -22], [-15, -14], [-29, -8]], "#37424f");
    poly(ctx, [[27, -22], [15, -14], [29, -8]], "#37424f");
    ctx.restore();
  },

  rain(ctx, el, t) {
    ctx.strokeStyle = "rgba(190,214,235,0.4)";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const drop of el.drops) {
      const y = ((drop.y + t * drop.speed) % (PANEL_H + 30)) - 15;
      ctx.moveTo(drop.x + y * 0.08, y);
      ctx.lineTo(drop.x + y * 0.08 - 3.4, y + 13);
    }
    ctx.stroke();
  },
};

/** Paint one scene (list of elements) into a panel-sized context. */
export function paintScene(ctx, elements, t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PANEL_W, PANEL_H);
  ctx.clip();
  for (const el of elements) {
    const painter = PAINTERS[el.kind];
    if (painter) painter(ctx, el, t);
  }
  ctx.restore();
}

/** Deep-clone an element list so the right panel can be mutated freely. */
export function cloneElements(elements) {
  return JSON.parse(JSON.stringify(elements));
}

export function findElement(elements, id) {
  return elements.find((el) => el.id === id);
}
