/**
 * The chain, in 3D: one continuous model of a Starports terminal, from the berth to
 * the pad, drawn in lines. Scrolling moves the camera along it, one station per step,
 * and moves one container through the whole chain: off the ship, onto a truck, through
 * the yard, into the hangar, onto the vehicle and up. That container is glacier, the
 * color kept for the path to orbit. Cranes and the launch tower are amber.
 *
 * World units are meters. The quay runs along x at z = 0, the sea is z > 0.
 */
import { Lines, View, drawLines, fitCanvas, palette, easeInOut, clamp, lerp, motionAllowed, type Camera, type Style, type Vec } from './engine3d';

const S = {
  grid: { rgb: palette.ash, alpha: 0.07, width: 1 } as Style,
  faint: { rgb: palette.ash, alpha: 0.22, width: 1 } as Style,
  line: { rgb: palette.ash, alpha: 0.5, width: 1 } as Style,
  strong: { rgb: palette.ash, alpha: 0.8, width: 1.2 } as Style,
  amber: { rgb: palette.amber, alpha: 0.85, width: 1.2 } as Style,
  glacier: { rgb: palette.glacier, alpha: 0.95, width: 1.4 } as Style,
  trail: { rgb: palette.glacier, alpha: 0.7, width: 1.2, dash: [4, 5] } as Style,
};

/** Where each step's camera looks from and at */
const stations: Camera[] = [
  { eye: [38, 26, 92], target: [10, 6, 6], fov: 42 }, // Berth
  { eye: [96, 34, 74], target: [58, 15, 2], fov: 42 }, // Discharge
  { eye: [178, 44, 62], target: [140, 4, -22], fov: 42 }, // Yard
  { eye: [232, 22, 46], target: [205, 3, -8], fov: 44 }, // Haul
  { eye: [332, 30, 62], target: [292, 18, -22], fov: 44 }, // Integrate
  { eye: [356, 36, 150], target: [304, 96, -22], fov: 50 }, // Orbit
];

const PAD: Vec = [304, 0, -24];
const ROCKET_H = 46;

function buildStatic() {
  const grid = new Lines(), faint = new Lines(), line = new Lines(), strong = new Lines(), amber = new Lines();

  // Sea: long swell lines. Land: a ground grid.
  for (let z = 6; z <= 150; z += 7) grid.seg(-120, 0, z, 420, 0, z);
  for (let z = -6; z >= -90; z -= 12) grid.seg(-120, 0, z, 420, 0, z);
  for (let x = -120; x <= 420; x += 20) grid.seg(x, 0, -4, x, 0, -90);

  // The quay edge, with bollards
  strong.seg(-120, 0, 0, 250, 0, 0).seg(-120, 1.5, 0, 250, 1.5, 0);
  for (let x = -110; x <= 240; x += 14) line.seg(x, 1.5, 0.6, x, 2.6, 0.6);

  // The ship: hull, bridge, container bays
  const z0 = 6, z1 = 24, zc = 15, dk = 9;
  strong.poly([[-44, dk, z0], [64, dk, z0], [84, dk, zc], [64, dk, z1], [-44, dk, z1]], true);
  line.poly([[-40, 0.5, z0 + 2], [62, 0.5, z0 + 2], [78, 0.5, zc], [62, 0.5, z1 - 2], [-40, 0.5, z1 - 2]], true);
  for (const p of [[-44, z0], [-44, z1], [64, z0], [64, z1]] as [number, number][]) line.seg(p[0], dk, p[1], p[0] + (p[0] < 0 ? 4 : -2), 0.5, p[1] + (p[1] < zc ? 2 : -2));
  line.seg(84, dk, zc, 78, 0.5, zc);
  strong.box(-36, dk, zc, 8, 13, 16);
  line.box(-36, dk + 13, zc, 10, 1.4, 18);
  line.seg(-36, dk + 14.4, zc, -36, dk + 20, zc);
  for (let x = -24; x <= 54; x += 7) {
    const h = 2.6 * (x % 14 === 0 ? 3 : 4);
    faint.box(x, dk, zc, 6.4, h, 15);
    for (let y = dk + 2.6; y < dk + h; y += 2.6) faint.seg(x - 3.2, y, z1 - 1.5, x + 3.2, y, z1 - 1.5);
  }

  // Three ship to shore gantry cranes, straddling the quay edge
  for (const cx of [38, 56, 74]) {
    const legs: [number, number][] = [[cx - 5, -8], [cx + 5, -8], [cx - 5, 4], [cx + 5, 4]];
    for (const [x, z] of legs) amber.seg(x, 0, z, x, 30, z);
    amber.seg(cx - 5, 30, -8, cx + 5, 30, -8).seg(cx - 5, 30, 4, cx + 5, 30, 4);
    amber.seg(cx - 5, 14, -8, cx - 5, 14, 4).seg(cx + 5, 14, -8, cx + 5, 14, 4);
    amber.seg(cx - 5, 30, -8, cx + 5, 14, -8).seg(cx - 5, 30, 4, cx + 5, 14, 4);
    // Boom out over the water and back reach over the yard
    amber.seg(cx - 2.5, 34, -20, cx - 2.5, 34, 36).seg(cx + 2.5, 34, -20, cx + 2.5, 34, 36);
    for (let z = -20; z <= 36; z += 8) amber.seg(cx - 2.5, 34, z, cx + 2.5, 34, z);
    amber.seg(cx, 44, -2, cx - 2.5, 34, 36).seg(cx, 44, -2, cx + 2.5, 34, 36);
    amber.seg(cx, 44, -2, cx, 34, -20).seg(cx - 5, 30, -8, cx, 44, -2).seg(cx + 5, 30, 4, cx, 44, -2);
    line.box(cx, 34, -16, 7, 3, 5);
  }

  // Yard: container blocks, bonded warehouse, cold store, the propellant farm
  for (let bx = 96; bx <= 150; bx += 13) {
    for (let bz = -22; bz >= -46; bz -= 12) {
      const tiers = 2 + ((bx + bz) % 3 === 0 ? 1 : 0);
      line.box(bx, 0, bz, 11, 2.6 * tiers, 9);
      for (let i = 1; i < tiers; i++) faint.poly([[bx - 5.5, 2.6 * i, bz + 4.5], [bx + 5.5, 2.6 * i, bz + 4.5], [bx + 5.5, 2.6 * i, bz - 4.5]]);
    }
  }
  strong.box(110, 0, -66, 34, 11, 18);
  for (let x = 96; x <= 124; x += 7) faint.seg(x, 0, -57, x, 7, -57);
  line.box(150, 0, -66, 18, 8, 16);
  for (const [tx, tz] of [[176, -30], [176, -50], [192, -40]] as [number, number][]) {
    strong.sphere(tx, 7, tz, 6, 3, 4, 18);
    faint.seg(tx - 4, 0, tz, tx - 4, 3, tz).seg(tx + 4, 0, tz, tx + 4, 3, tz);
  }
  faint.poly([[176, 2, -24], [186, 2, -16], [230, 2, -16]]);

  // Road and rail to the pad
  line.seg(40, 0.05, -4, 300, 0.05, -4).seg(40, 0.05, -12, 300, 0.05, -12);
  for (let x = 44; x < 296; x += 8) faint.seg(x, 0.05, -8, x + 4, 0.05, -8);
  line.seg(60, 0.2, -15, 290, 0.2, -15).seg(60, 0.2, -17.5, 290, 0.2, -17.5);
  for (let x = 60; x <= 290; x += 3) faint.seg(x, 0.1, -14.3, x, 0.1, -18.2);

  // Integration hangar, with its tall door facing the pad
  strong.box(268, 0, -48, 30, 30, 26);
  line.poly([[258, 0, -34.9], [258, 26, -34.9], [278, 26, -34.9], [278, 0, -34.9]]);
  for (let y = 6; y < 26; y += 6) faint.seg(258, y, -34.9, 278, y, -34.9);

  // The pad: a deck, the flame trench and the launch tower
  strong.box(PAD[0], 0, PAD[2], 24, 3, 24);
  faint.seg(PAD[0] - 4, 0.1, PAD[2] + 12, PAD[0] - 4, 0.1, PAD[2] + 30).seg(PAD[0] + 4, 0.1, PAD[2] + 12, PAD[0] + 4, 0.1, PAD[2] + 30);
  const tx = PAD[0] - 10, tz = PAD[2] - 2;
  for (const [dx, dz] of [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]]) amber.seg(tx + dx, 3, tz + dz, tx + dx, 62, tz + dz);
  for (let y = 3; y <= 62; y += 6) {
    amber.box(tx, y, tz, 5, 0.01, 5);
    if (y + 6 <= 62) amber.seg(tx - 2.5, y, tz + 2.5, tx + 2.5, y + 6, tz + 2.5);
  }
  amber.seg(tx + 2.5, 50, tz, PAD[0] - 2.4, 50, tz + 2);
  amber.seg(tx + 2.5, 38, tz, PAD[0] - 2.4, 38, tz + 2);
  // Lightning masts
  for (const [mx, mz] of [[PAD[0] + 16, PAD[2] - 14], [PAD[0] - 18, PAD[2] + 14], [PAD[0] + 16, PAD[2] + 14]]) faint.seg(mx, 0, mz, mx, 70, mz);

  return [
    [S.grid, grid],
    [S.faint, faint],
    [S.line, line],
    [S.strong, strong],
    [S.amber, amber],
  ] as [Style, Lines][];
}

/** A vehicle drawn along an axis: body, nose and fins. Base at `base`, pointing along `dir`. */
function rocket(out: Lines, base: Vec, dir: Vec, side: Vec) {
  const r = 2.3, h = ROCKET_H;
  const up = (t: number, a: number, rr = r): Vec => {
    const c = Math.cos(a), s = Math.sin(a);
    // perpendicular basis: side and side x dir
    const n2: Vec = [side[1] * dir[2] - side[2] * dir[1], side[2] * dir[0] - side[0] * dir[2], side[0] * dir[1] - side[1] * dir[0]];
    return [
      base[0] + dir[0] * t + (side[0] * c + n2[0] * s) * rr,
      base[1] + dir[1] * t + (side[1] * c + n2[1] * s) * rr,
      base[2] + dir[2] * t + (side[2] * c + n2[2] * s) * rr,
    ];
  };
  const sides = 12;
  for (const t of [0, h * 0.42, h * 0.84]) {
    const ring: Vec[] = [];
    for (let i = 0; i < sides; i++) ring.push(up(t, (i / sides) * Math.PI * 2));
    out.poly(ring, true);
  }
  const tip: Vec = [base[0] + dir[0] * (h + 7), base[1] + dir[1] * (h + 7), base[2] + dir[2] * (h + 7)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    out.poly([up(0, a), up(h * 0.84, a)]);
    out.poly([up(h * 0.84, a), tip]);
    out.poly([up(0, a, r), up(-1.5, a, r * 2.1), up(5, a, r)]);
  }
}

export function mountDiorama(root: HTMLElement, layoutPreference: MediaQueryList) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-diorama]');
  const track = root.querySelector<HTMLElement>('[data-track]');
  const fill = root.querySelector<HTMLElement>('[data-hud-fill]');
  const ticks = [...root.querySelectorAll<HTMLAnchorElement>('[data-tick]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  if (!canvas || !track || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const scene = buildStatic();
  const dyn = { line: new Lines(), glacier: new Lines(), trail: new Lines(), strong: new Lines() };
  const view = new View();
  const cam: Camera = { eye: [0, 0, 0], target: [0, 0, 0], fov: 42 };
  let w = 0, h = 0, wide = true;
  let progress = 0;
  let raf = 0;
  let visible = false;
  let current = -1;

  const STEPS = stations.length;
  const TAIL = 0.8; // extra scroll after the last step, for the launch

  function layout() {
    ({ w, h } = fitCanvas(canvas!, ctx!, 2));
    wide = w >= 900;
  }

  function readScroll() {
    const rect = track!.getBoundingClientRect();
    const panelH = panels[0]?.offsetHeight || innerHeight;
    progress = clamp(-rect.top / panelH, 0, STEPS - 1 + TAIL);
  }

  /** The container's position along the chain, by scroll progress */
  function cargo(p: number): { at: Vec; onTruck: boolean; inRocket: boolean } {
    const bay: Vec = [56, 9 + 2.6 * 4, 15];
    const lift: Vec = [56, 30, 15];
    const over: Vec = [56, 30, -8];
    const chassis: Vec = [56, 2.4, -8];
    const yard: Vec = [134, 2.4, -8];
    const door: Vec = [268, 2.4, -8];
    const seq: [number, Vec][] = [
      [0.55, bay], [0.85, lift], [1.1, over], [1.35, chassis], [2.15, yard], [2.55, yard], [3.55, door],
    ];
    if (p <= seq[0][0]) return { at: bay, onTruck: false, inRocket: false };
    for (let i = 0; i < seq.length - 1; i++) {
      const [pa, a] = seq[i], [pb, b] = seq[i + 1];
      if (p <= pb) {
        const t = easeInOut((p - pa) / (pb - pa));
        return { at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], onTruck: pa >= 1.35, inRocket: false };
      }
    }
    return { at: door, onTruck: true, inRocket: p > 3.8 };
  }

  function frame(now: number) {
    raf = 0;
    if (!layoutPreference.matches || !visible || document.hidden) return;
    readScroll();
    const p = progress;
    const time = now / 1000;
    const ambient = motionAllowed();

    // Camera between the two nearest stations
    const i = Math.min(STEPS - 2, Math.floor(Math.min(p, STEPS - 1)));
    const t = easeInOut(clamp(Math.min(p, STEPS - 1) - i));
    const a = stations[i], b = stations[i + 1];
    for (let k = 0; k < 3; k++) {
      cam.eye[k] = lerp(a.eye[k], b.eye[k], t);
      cam.target[k] = lerp(a.target[k], b.target[k], t);
    }
    cam.fov = lerp(a.fov, b.fov, t);
    // During the launch, follow the vehicle up
    const launch = clamp((p - (STEPS - 1)) / TAIL);
    if (launch > 0) {
      cam.target[1] += launch * 150;
      cam.eye[1] += launch * 40;
      cam.eye[2] += launch * 90;
    }
    if (ambient) {
      cam.eye[0] += Math.sin(time * 0.25) * 1.2;
      cam.eye[1] += Math.sin(time * 0.31) * 0.6;
    }
    // Text sits left on wide screens and low on phones, so the subject moves aside
    view.set(cam, w, h, wide ? w * 0.16 : 0, wide ? 0 : -h * 0.14);
    // Tall phone screens: widen the view so the whole scene fits side to side
    if (!wide) view.focal *= Math.min(1, (w * 1.3) / h);
    view.haze = 260;

    // Moving parts
    dyn.line.clear(); dyn.glacier.clear(); dyn.trail.clear(); dyn.strong.clear();
    const c = cargo(p);

    // Tugs at the bow, bobbing on the swell
    for (const [tx, tz, ph] of [[86, 30, 0], [-50, 32, 1.7]] as [number, number, number][]) {
      const bob = ambient ? Math.sin(time * 1.3 + ph) * 0.35 : 0;
      dyn.line.box(tx, 0.4 + bob, tz, 10, 2.2, 4.5).box(tx - 1.5, 2.6 + bob, tz, 3.5, 2.6, 3.4);
      dyn.line.seg(tx - 5, 1.5 + bob, tz, tx < 0 ? -44 : 80, 6, tx < 0 ? 22 : 18);
    }

    // Crane trolley and spreader follow the box while it is in the air
    const spreaderZ = c.onTruck || p < 0.55 ? 6 : c.at[2];
    const spreaderY = c.onTruck || p < 0.55 ? 24 : c.at[1] + 2.6;
    dyn.strong.box(56, 33.2, spreaderZ, 5, 1.6, 3);
    dyn.line.seg(55, 33.2, spreaderZ, 55, spreaderY, spreaderZ).seg(57, 33.2, spreaderZ, 57, spreaderY, spreaderZ);
    dyn.strong.box(56, spreaderY, spreaderZ, 6.4, 0.4, 2.8);

    // Truck: waits under the crane, then drives to the yard and on to the hangar
    const truckX = c.onTruck ? c.at[0] : 56;
    if (!c.inRocket) {
      dyn.strong.box(truckX + 6.4, 0.6, -8, 3.4, 3.6, 2.8);
      dyn.line.box(truckX, 0.6, -8, 9, 1.2, 2.6);
      for (const wx of [truckX - 3.5, truckX + 3, truckX + 7]) dyn.line.seg(wx - 0.6, 0, -6.6, wx + 0.6, 0, -6.6).seg(wx - 0.6, 0, -9.4, wx + 0.6, 0, -9.4);
    }

    // The container: the one that goes all the way
    if (!c.inRocket) dyn.glacier.box(c.at[0], c.at[1], c.at[2], 6.2, 2.6, 2.5);

    // The vehicle: rolls out flat, goes vertical on the pad, then leaves
    const rollout = clamp((p - 3.5) / 0.22);
    const raise = clamp((p - 3.72) / 0.23);
    const base: Vec = [lerp(256, PAD[0], easeInOut(rollout)), 3 + (1 - raise) * 2.6, PAD[2] + 1];
    const ang = (1 - easeInOut(raise)) * (Math.PI / 2);
    let dir: Vec = [Math.sin(ang), Math.cos(ang), 0];
    const lift = easeInOut(launch);
    if (launch > 0) {
      const climb = lift * lift * 420;
      base[0] += climb * 0.18 * lift;
      base[1] += climb;
      dir = [0.18 * lift, 1, 0];
      const dl = Math.hypot(...dir);
      dir = [dir[0] / dl, dir[1] / dl, 0];
      // The trail from the pad
      const pts: Vec[] = [];
      for (let s = 0; s <= 24; s++) {
        const q = (s / 24) * lift;
        const cl = q * q * 420;
        pts.push([PAD[0] + cl * 0.18 * q, 3 + cl, PAD[2] + 1]);
      }
      dyn.trail.poly(pts);
    }
    if (p > 3.5) rocket(dyn.glacier, base, dir, [0, 0, 1]);

    drawLinesAll();

    // HUD
    const step = Math.min(STEPS - 1, Math.round(Math.min(p, STEPS - 1)));
    if (fill) fill.style.transform = `scaleX(${clamp(p / (STEPS - 1))})`;
    if (step !== current) {
      current = step;
      ticks.forEach((tick, k) => {
        if (k === step) tick.setAttribute('aria-current', 'step');
        else tick.removeAttribute('aria-current');
      });
      root.dataset.step = String(step);
    }

    if (ambient) raf = requestAnimationFrame(frame);
  }

  function drawLinesAll() {
    ctx!.clearRect(0, 0, w, h);
    drawLines(ctx!, view, [
      ...scene,
      [S.line, dyn.line],
      [S.strong, dyn.strong],
      [S.trail, dyn.trail],
      [S.glacier, dyn.glacier],
    ]);
  }

  const kick = () => {
    if (!raf && visible && layoutPreference.matches && !document.hidden) raf = requestAnimationFrame(frame);
  };

  root.setAttribute('data-chain-ready', '');
  layout();
  new ResizeObserver(() => { layout(); kick(); }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; kick(); }, { rootMargin: '100px' }).observe(root);
  addEventListener('scroll', kick, { passive: true });
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('starports:motion', kick);
  layoutPreference.addEventListener('change', () => {
    if (!layoutPreference.matches) {
      ticks[current]?.removeAttribute('aria-current');
      current = -1;
    }
    kick();
  });
  canvas.dataset.ready = 'true';
  return true;
}
