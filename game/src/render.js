// Chase / cockpit renderer: gradient dusk sky, projected island terrain,
// sea, runway with edge lamps, lantern rings, the courier plane, lit HUD.
import { PALETTE, RUNWAY, VIEW, clamp, headingDeg, wrapAngle } from './config.js';
import { groundKind, terrainHeight } from './world.js';

const GROUND_COLORS = {
  sea: PALETTE.sea, sand: PALETTE.sand, grass: PALETTE.grass,
  forest: PALETTE.forest, rock: PALETTE.rock, snow: PALETTE.snow,
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.6);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize); resize();

  // Project a world point into screen space from the chase camera.
  function projector(state) {
    const camBack = state.camera === 'cockpit' ? 0 : 54;
    const camUp = state.camera === 'cockpit' ? 4 : 17;
    const cx = state.x - Math.sin(state.heading) * camBack;
    const cz = state.z - Math.cos(state.heading) * camBack;
    const cy = state.y + camUp;
    const sin = Math.sin(state.heading), cos = Math.cos(state.heading);
    const horizon = H * VIEW.horizonRatio - state.pitch * H * 0.16;
    return (x, y, z) => {
      const dx = x - cx, dz = z - cz;
      const side = dx * cos - dz * sin;
      const fwd = dx * sin + dz * cos;
      if (fwd < 6) return null;
      const f = VIEW.fov * (H / 800);
      return {
        x: W / 2 + (side / fwd) * f - state.roll * 26,
        y: horizon + ((cy - y) / fwd) * f,
        depth: fwd, scale: f / fwd,
      };
    };
  }

  function drawSky(state, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.78, PALETTE.skyLow); g.addColorStop(1, '#f7b267');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Stars up high, sun low ahead-left, banded dusk clouds.
    ctx.fillStyle = 'rgba(255,243,214,0.8)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3) % W), sy = ((i * 97.7) % (H * 0.34));
      ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 16;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const sunX = W * 0.5 - wrapAngle(state.heading + 0.35) * W * 0.55;
    const sunY = H * VIEW.horizonRatio - 26 - state.pitch * H * 0.16;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,217,160,0.95)');
    glow.addColorStop(0.25, 'rgba(255,170,90,0.45)');
    glow.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    void t;
  }

  function poly(points, fill) {
    if (points.some((p) => !p)) return;
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fill();
  }

  function drawTerrain(state, project) {
    // Sea base to the horizon.
    ctx.fillStyle = PALETTE.sea;
    ctx.fillRect(0, H * VIEW.horizonRatio - state.pitch * H * 0.16, W, H);
    const step = 90, span = 1500;
    const gx = Math.round(state.x / step) * step, gz = Math.round(state.z / step) * step;
    const cells = [];
    for (let dz = -step; dz <= span; dz += step) {
      for (let dx = -span; dx <= span; dx += step) {
        // Rotate the sampling grid with the heading so tiles stay ahead.
        const wx = gx + dx * Math.cos(state.heading) + dz * Math.sin(state.heading);
        const wz = gz - dx * Math.sin(state.heading) + dz * Math.cos(state.heading);
        cells.push({ wx, wz, depth: dz });
      }
    }
    cells.sort((a, b) => b.depth - a.depth);
    for (const cell of cells) {
      const corners = [[0, 0], [step, 0], [step, step], [0, step]].map(([ox, oz]) => {
        const wx = cell.wx + ox * Math.cos(state.heading) + oz * Math.sin(state.heading);
        const wz = cell.wz - ox * Math.sin(state.heading) + oz * Math.cos(state.heading);
        return { wx, wz, h: terrainHeight(wx, wz) };
      });
      const avgH = corners.reduce((s, c) => s + c.h, 0) / 4;
      if (avgH < -2) continue; // open sea already painted
      const pts = corners.map((c) => project(c.wx, Math.max(c.h, 0), c.wz));
      const kind = groundKind(avgH);
      const shade = clamp(1 - cell.depth / 2600, 0.55, 1);
      ctx.globalAlpha = shade;
      poly(pts, GROUND_COLORS[kind]);
      ctx.globalAlpha = 1;
    }
  }

  function drawRunway(project, t) {
    const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2;
    const y = 3;
    poly([
      project(RUNWAY.x - hw, y, RUNWAY.z - hl), project(RUNWAY.x + hw, y, RUNWAY.z - hl),
      project(RUNWAY.x + hw, y, RUNWAY.z + hl), project(RUNWAY.x - hw, y, RUNWAY.z + hl),
    ], PALETTE.runway);
    // Centreline dashes + threshold bars.
    ctx.fillStyle = PALETTE.paper;
    for (let d = -hl + 30; d < hl - 20; d += 62) {
      poly([
        project(RUNWAY.x - 2.4, y + 0.4, RUNWAY.z + d), project(RUNWAY.x + 2.4, y + 0.4, RUNWAY.z + d),
        project(RUNWAY.x + 2.4, y + 0.4, RUNWAY.z + d + 30), project(RUNWAY.x - 2.4, y + 0.4, RUNWAY.z + d + 30),
      ], PALETTE.paper);
    }
    // Edge lamps, pulsing gently; approach lights lead the eye in.
    for (let d = -hl; d <= hl; d += 62) {
      for (const side of [-1, 1]) {
        const p = project(RUNWAY.x + side * (hw + 7), y + 2, RUNWAY.z + d);
        if (!p) continue;
        const r = clamp(2.6 * p.scale, 1.2, 7) * (1 + 0.18 * Math.sin(t * 3 + d));
        ctx.fillStyle = PALETTE.lamp;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let i = 1; i <= 5; i++) {
      const p = project(RUNWAY.x, y + 2, RUNWAY.z - hl - i * 55);
      if (!p) continue;
      ctx.fillStyle = i % 2 ? '#7df0c0' : PALETTE.lamp;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.scale, 1.4, 8), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawProps(world, project, t) {
    const items = [];
    for (const tree of world.trees) items.push({ kind: 'tree', ...tree });
    for (const house of world.houses) items.push({ kind: 'house', ...house });
    for (const boat of world.boats) items.push({ kind: 'boat', ...boat, h: 0 });
    items.push({ kind: 'lighthouse', ...world.lighthouse, h: terrainHeight(world.lighthouse.x, world.lighthouse.z) });
    const drawn = [];
    for (const item of items) {
      const p = project(item.x, item.h, item.z);
      if (p && p.depth < VIEW.far) drawn.push({ item, p });
    }
    drawn.sort((a, b) => b.p.depth - a.p.depth);
    for (const { item, p } of drawn) {
      const s = p.scale;
      if (item.kind === 'tree') {
        const hgt = 26 * item.s * s;
        if (hgt < 2) continue;
        ctx.fillStyle = item.tone > 0.5 ? PALETTE.forest : PALETTE.grassDark;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x - hgt * 0.34, p.y); ctx.lineTo(p.x + hgt * 0.34, p.y);
        ctx.closePath(); ctx.fill();
      } else if (item.kind === 'house') {
        const w = 30 * item.s * s, hgt = 20 * item.s * s;
        if (w < 3) continue;
        ctx.fillStyle = item.hue > 0.5 ? '#e8dcc0' : '#d9b48f';
        ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
        ctx.fillStyle = '#8a4636';
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.7); ctx.lineTo(p.x + w * 0.62, p.y - hgt);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = PALETTE.lamp;
        ctx.fillRect(p.x - w * 0.12, p.y - hgt * 0.62, Math.max(2, w * 0.24), Math.max(2, hgt * 0.34));
      } else if (item.kind === 'boat') {
        const w = 34 * s; if (w < 3) continue;
        const bob = Math.sin(t * 1.4 + item.drift) * 1.6 * s;
        ctx.fillStyle = '#f2ecdf';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 30 * s + bob); ctx.lineTo(p.x, p.y + bob); ctx.lineTo(p.x + w * 0.5, p.y + bob);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6b4632'; ctx.fillRect(p.x - w * 0.5, p.y + bob, w, Math.max(2, 5 * s));
      } else if (item.kind === 'lighthouse') {
        const hgt = 130 * s, w = 26 * s;
        if (hgt < 6) continue;
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#f2ecdf' : '#c94f3d';
          ctx.fillRect(p.x - w / 2 + i * w * 0.05, p.y - hgt * (i + 1) / 4, w * (1 - i * 0.1), hgt / 4);
        }
        const beam = 0.5 + 0.5 * Math.sin(t * 0.9);
        ctx.fillStyle = `rgba(255,220,150,${0.25 + beam * 0.5})`;
        ctx.beginPath(); ctx.arc(p.x, p.y - hgt - 6 * s, Math.max(3, 9 * s), 0, Math.PI * 2); ctx.fill();
      }
    }
    // Clouds as soft stacked ellipses.
    for (const cloud of world.clouds) {
      const p = project(cloud.x, cloud.y, cloud.z);
      if (!p || p.depth > VIEW.far) continue;
      const w = cloud.w * p.scale;
      if (w < 8) continue;
      ctx.fillStyle = cloud.tone > 0.5 ? 'rgba(255,214,190,0.75)' : 'rgba(214,190,225,0.7)';
      for (const [ox, oy, r] of [[-0.3, 0.05, 0.32], [0, -0.08, 0.42], [0.32, 0.04, 0.3]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * w, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Thermal columns: rising sparkle spirals.
    for (const th of world.thermals) {
      for (let i = 0; i < 7; i++) {
        const yy = 30 + ((i * 47 + t * 36) % 300);
        const ang = t * 1.6 + i * 0.9;
        const p = project(th.x + Math.cos(ang) * 34, yy, th.z + Math.sin(ang) * 34);
        if (!p) continue;
        ctx.fillStyle = 'rgba(160,240,220,0.75)';
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.4 * p.scale, 1, 5), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawRings(world, state, project, t) {
    world.rings.forEach((ring, i) => {
      const p = project(ring.x, ring.y, ring.z);
      if (!p) return;
      const active = i === state.objective && !ring.taken;
      const r = 46 * p.scale;
      if (r < 3) return;
      ctx.lineWidth = clamp(5 * p.scale, 2, 11);
      ctx.strokeStyle = ring.taken ? 'rgba(125,240,192,0.5)'
        : active ? PALETTE.lamp : 'rgba(255,200,130,0.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      // Lanterns strung around the hoop.
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + t * 0.25;
        ctx.fillStyle = ring.taken ? '#7df0c0' : PALETTE.accent;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, clamp(3.4 * p.scale, 1.4, 7), 0, Math.PI * 2);
        ctx.fill();
      }
      if (active) {
        ctx.fillStyle = PALETTE.paper;
        ctx.font = `700 ${clamp(15 * p.scale, 11, 22)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(ring.label, p.x, p.y - r - 14);
      }
    });
  }

  function drawPlane(state, t) {
    if (state.camera === 'cockpit') return drawCockpit(state, t);
    const cx = W / 2, cy = H * 0.66 + Math.sin(t * 2.1) * 3 - state.pitch * 26;
    const bank = state.roll * 0.62;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank);
    const s = Math.min(W, H) / 760;
    ctx.scale(s, s);
    // Wing shadow-side first, then tail, fuselage, near wing.
    ctx.fillStyle = '#b98a34';
    ctx.beginPath();
    ctx.moveTo(-8, -6); ctx.lineTo(-196, 26); ctx.lineTo(-206, 44); ctx.lineTo(-20, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(8, -6); ctx.lineTo(196, 26); ctx.lineTo(206, 44); ctx.lineTo(20, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a83e2e';
    ctx.beginPath(); ctx.ellipse(0, 34, 20, 30, 0, 0, Math.PI * 2); ctx.fill();
    // Tailplane + fin with the lantern-post roundel.
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(-64, 78); ctx.lineTo(64, 78); ctx.lineTo(48, 94); ctx.lineTo(-48, 94);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(-7, 46); ctx.lineTo(7, 46); ctx.lineTo(10, 92); ctx.lineTo(-10, 92);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.lamp;
    ctx.beginPath(); ctx.arc(0, 70, 7, 0, Math.PI * 2); ctx.fill();
    // Canopy glass with a warm instrument glow inside.
    const glass = ctx.createLinearGradient(0, -44, 0, 6);
    glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(1, '#3d6a86');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -18, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,202,106,0.9)';
    ctx.beginPath(); ctx.arc(-7, 2, 3.4, 0, Math.PI * 2); ctx.arc(7, 2, 3.4, 0, Math.PI * 2); ctx.fill();
    // Propeller blur disc at the nose + wingtip lanterns.
    ctx.fillStyle = 'rgba(240,240,255,0.28)';
    ctx.beginPath(); ctx.ellipse(0, -58, 62, 11, 0, 0, Math.PI * 2); ctx.fill();
    for (const side of [-1, 1]) {
      const glow = ctx.createRadialGradient(side * 200, 36, 1, side * 200, 36, 26);
      glow.addColorStop(0, 'rgba(255,202,106,0.95)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(side * 200, 36, 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawCockpit(state, t) {
    // Dashboard arc with lit dials, canopy frame, nose ahead.
    ctx.fillStyle = '#20263c';
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 1.06, W * 0.62, H * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 46, H); ctx.lineTo(W / 2, H * 0.74); ctx.lineTo(W / 2 + 46, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,240,255,0.3)';
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.75, 86, 13, 0, 0, Math.PI * 2); ctx.fill();
    const dials = [
      ['ALT', Math.round(state.y * 3.28)], ['SPD', Math.round(state.speed * 1.94)],
      ['HDG', headingDeg(state.heading)], ['FUEL', Math.max(0, Math.round(state.fuel))],
    ];
    dials.forEach(([label, value], i) => {
      const x = W / 2 + (i - 1.5) * Math.min(150, W * 0.17), y = H * 0.9;
      ctx.fillStyle = '#12172a';
      ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.lamp; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.lamp; ctx.textAlign = 'center';
      ctx.font = '700 19px ui-monospace, monospace';
      ctx.fillText(String(value), x, y + 3);
      ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = PALETTE.paper;
      ctx.fillText(label, x, y + 20);
    });
    void t;
  }

  function gauge(x, y, label, value, unit) {
    ctx.fillStyle = 'rgba(18,23,42,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, 118, 58, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,202,106,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = PALETTE.paper; ctx.textAlign = 'left';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(label, x + 12, y + 18);
    ctx.fillStyle = PALETTE.lamp;
    ctx.font = '700 24px ui-monospace, monospace';
    ctx.fillText(value, x + 12, y + 46);
    ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = '#cbbf9f';
    ctx.fillText(unit, x + 82, y + 46);
  }

  function drawHud(state, world) {
    // Compass tape across the top.
    ctx.fillStyle = 'rgba(18,23,42,0.72)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 210, 14, 420, 40, 12); ctx.fill();
    ctx.textAlign = 'center';
    const hdg = headingDeg(state.heading);
    for (let d = -60; d <= 60; d += 15) {
      const val = ((hdg + d) % 360 + 360) % 360;
      const label = val === 0 || val === 360 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(Math.round(val / 10));
      ctx.fillStyle = d === 0 ? PALETTE.lamp : '#d8cdb2';
      ctx.font = d === 0 ? '700 17px ui-monospace, monospace' : '600 12px ui-monospace, monospace';
      ctx.fillText(label, W / 2 + d * 3.1, 40);
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 7, 14); ctx.lineTo(W / 2 + 7, 14); ctx.lineTo(W / 2, 24);
    ctx.closePath(); ctx.fill();
    // Mission card, top-left.
    const target = state.objective < world.rings.length
      ? world.rings[state.objective] : { label: 'Land on Runway 09', x: RUNWAY.x, y: 0, z: RUNWAY.z };
    const dist = Math.round(Math.hypot(target.x - state.x, target.z - state.z));
    ctx.fillStyle = 'rgba(18,23,42,0.82)';
    ctx.beginPath(); ctx.roundRect(16, 14, 292, 86, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,202,106,0.5)'; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('LANTERN POST · DUSK SORTIE', 32, 36);
    ctx.fillStyle = PALETTE.paper; ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(target.label, 32, 62);
    ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = '#d8cdb2';
    ctx.fillText(`${dist} m · score ${state.score} · rings ${world.rings.filter((r) => r.taken).length}/4`, 32, 84);
    // Direction arrow to the target.
    const bearing = Math.atan2(target.x - state.x, target.z - state.z);
    const rel = wrapAngle(bearing - state.heading);
    ctx.save(); ctx.translate(278, 56); ctx.rotate(rel);
    ctx.fillStyle = PALETTE.lamp;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9);
    ctx.closePath(); ctx.fill(); ctx.restore();
    // Instruments, bottom-left; throttle + fuel, bottom-right.
    const gy = H - 76;
    gauge(16, gy, 'ALTITUDE', String(Math.max(0, Math.round(state.y * 3.28))), 'ft');
    gauge(146, gy, 'AIRSPEED', String(Math.round(state.speed * 1.94)), 'kt');
    gauge(276, gy, 'HEADING', String(hdg).padStart(3, '0') + '°', '');
    const bx = W - 216;
    ctx.fillStyle = 'rgba(18,23,42,0.82)';
    ctx.beginPath(); ctx.roundRect(bx, gy, 200, 58, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,202,106,0.65)'; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.paper;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('THROTTLE  W/S', bx + 12, gy + 18);
    ctx.fillText('FUEL', bx + 12, gy + 42);
    ctx.fillStyle = '#333c5c'; ctx.fillRect(bx + 92, gy + 9, 92, 10);
    ctx.fillStyle = PALETTE.accent; ctx.fillRect(bx + 92, gy + 9, 92 * state.throttle, 10);
    ctx.fillStyle = '#333c5c'; ctx.fillRect(bx + 92, gy + 33, 92, 10);
    ctx.fillStyle = state.fuel < 35 ? PALETTE.danger : '#7df0c0';
    ctx.fillRect(bx + 92, gy + 33, 92 * clamp(state.fuel / 225, 0, 1), 10);
    if (state.message) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(18,23,42,0.78)';
      ctx.font = '700 19px system-ui, sans-serif';
      const w = ctx.measureText(state.message).width + 64;
      ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.16, w, 44, 22); ctx.fill();
      ctx.fillStyle = PALETTE.paper;
      ctx.fillText(state.message, W / 2, H * 0.16 + 29);
    }
  }

  function drawOverlay(state) {
    if (state.phase === 'play') return;
    ctx.fillStyle = state.phase === 'title' ? 'rgba(16,20,40,0.34)' : 'rgba(16,20,40,0.52)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    if (state.phase === 'title') {
      ctx.fillStyle = PALETTE.paper;
      ctx.font = `800 ${Math.min(72, W * 0.062)}px Georgia, serif`;
      ctx.fillText('SKYBOUND', W / 2, H * 0.24);
      ctx.fillStyle = PALETTE.lamp;
      ctx.font = `italic 600 ${Math.min(34, W * 0.03)}px Georgia, serif`;
      ctx.fillText('— Lantern Post —', W / 2, H * 0.24 + 46);
      ctx.fillStyle = PALETTE.paper; ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('Thread 4 lantern rings over the dusk archipelago, then land on Runway 09.', W / 2, H * 0.24 + 92);
      ctx.font = '500 15px system-ui, sans-serif'; ctx.fillStyle = '#e6d9ba';
      ctx.fillText('← → / A D bank · ↑ ↓ pitch · W / S throttle · mouse steers · C cockpit · P pause', W / 2, H * 0.24 + 122);
      ctx.fillStyle = PALETTE.accent; ctx.font = '800 21px system-ui, sans-serif';
      ctx.fillText('Press ENTER or click to take off', W / 2, H * 0.86);
    } else {
      ctx.fillStyle = PALETTE.paper;
      ctx.font = `800 ${Math.min(54, W * 0.05)}px Georgia, serif`;
      ctx.fillText(state.phase === 'landed' ? 'Delivered at dusk ✦' : 'Down in the shallows', W / 2, H * 0.34);
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(state.endLine, W / 2, H * 0.34 + 44);
      ctx.fillStyle = PALETTE.lamp; ctx.font = '700 22px ui-monospace, monospace';
      ctx.fillText(`SCORE ${state.score} · TIME ${Math.round(state.elapsed)}s · FUEL ${Math.max(0, Math.round(state.fuel))}`, W / 2, H * 0.34 + 88);
      ctx.fillStyle = PALETTE.accent; ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText('Press R to fly the sortie again', W / 2, H * 0.34 + 132);
    }
  }

  return {
    draw(state, world, t) {
      const project = projector(state);
      drawSky(state, t);
      drawTerrain(state, project);
      drawRunway(project, t);
      drawProps(world, project, t);
      drawRings(world, state, project, t);
      drawPlane(state, t);
      drawHud(state, world);
      drawOverlay(state);
    },
  };
}
