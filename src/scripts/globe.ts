/**
 * The hero: a 3D dot globe that turns slowly. Ocean lanes run from the world's
 * container ports, through Panama and Suez, to the three Starports terminals, with
 * cargo moving along them. From each terminal a launch trace climbs to an orbit
 * ring. Lanes and cargo are amber, the path to orbit is glacier.
 *
 * With reduced motion, or with motion paused, it draws one still frame.
 */
import { land } from '../data/land';
import { View, fitCanvas, palette, motionAllowed, type Vec } from './engine3d';

interface Place { name: string; lat: number; lon: number }
interface Data {
  ports: Place[];
  chokepoints: Place[];
  terminals: Place[];
}

const DEG = Math.PI / 180;
const toVec = (lat: number, lon: number, r = 1): Vec => [
  r * Math.cos(lat * DEG) * Math.sin(lon * DEG),
  r * Math.sin(lat * DEG),
  r * Math.cos(lat * DEG) * Math.cos(lon * DEG),
];

function slerp(a: Vec, b: Vec, t: number): Vec {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const w = Math.acos(dot);
  if (w < 1e-4) return a;
  const s = Math.sin(w);
  const ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}

/** A lane: points along great circles through each waypoint, lifted a little mid-leg */
function lane(stops: Place[], steps = 28): Vec[] {
  const out: Vec[] = [];
  for (let s = 0; s < stops.length - 1; s++) {
    const a = toVec(stops[s].lat, stops[s].lon), b = toVec(stops[s + 1].lat, stops[s + 1].lon);
    const n = Math.max(6, Math.round(steps * Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))));
    for (let i = s === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n;
      const p = slerp(a, b, t);
      const lift = 1 + 0.035 * Math.sin(Math.PI * t);
      out.push([p[0] * lift, p[1] * lift, p[2] * lift]);
    }
  }
  return out;
}

/** The ascent: from the pad up and east, joining an inclined orbit ring */
function ascent(site: Place, orbitR: number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const lat = site.lat + (8 - site.lat * 0.3) * t;
    const lon = site.lon + 46 * t * t;
    const r = 1 + (orbitR - 1) * Math.sin((t * Math.PI) / 2);
    out.push(toVec(lat, lon, r));
  }
  return out;
}

export function mountGlobe(canvas: HTMLCanvasElement, data: Data) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const byName = (name: string) => [...data.terminals, ...data.chokepoints].find((p) => p.name === name)!;
  const [spaceCoast, texas, louisiana] = data.terminals;
  const route = (port: string): Place[] => {
    const p = data.ports.find((x) => x.name === port)!;
    switch (port) {
      case 'Shanghai':
      case 'Busan':
      case 'Yokohama':
        return [p, byName('Panama'), texas];
      case 'Los Angeles':
        return [p, byName('Panama'), louisiana];
      case 'Singapore':
      case 'Jebel Ali':
        return [p, byName('Suez'), spaceCoast];
      default:
        return [p, spaceCoast];
    }
  };
  const lanes = data.ports.map((p) => lane(route(p.name)));
  const orbitR = 1.32;
  const ascents = data.terminals.map((t) => ascent(t, orbitR));

  // The orbit: a ring tilted 28 degrees, near the latitude of the Cape
  const orbit: Vec[] = [];
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const x = Math.cos(a) * orbitR, z = Math.sin(a) * orbitR;
    const tilt = 28 * DEG;
    orbit.push([x, z * Math.sin(tilt), z * Math.cos(tilt)]);
  }

  // Graticule every 30 degrees
  const grat: Vec[][] = [];
  for (let lat = -60; lat <= 60; lat += 30) {
    const ring: Vec[] = [];
    for (let lon = -180; lon <= 180; lon += 6) ring.push(toVec(lat, lon));
    grat.push(ring);
  }
  for (let lon = -180; lon < 180; lon += 30) {
    const m: Vec[] = [];
    for (let lat = -84; lat <= 84; lat += 6) m.push(toVec(lat, lon));
    grat.push(m);
  }

  const dots: Vec[] = [];
  for (let i = 0; i < land.length; i += 2) dots.push(toVec(land[i], land[i + 1]));

  // Stars, fixed to the screen, seeded so every visit looks the same
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 170 }, () => ({ x: rand(), y: rand(), r: rand() * 0.9 + 0.3, a: rand() * 0.5 + 0.15, warm: rand() < 0.08, tw: rand() * 6 }));

  const view = new View();
  let w = 0, h = 0;
  let spin = 0;
  let last = 0;
  let visible = true;
  let raf = 0;
  const eye: Vec = [0, 0.18, 3.4];

  // Rotate the globe in place: spin about the pole, then a fixed tilt toward us
  let cs = 1, sn = 0;
  const tiltX = 0.38, ct = Math.cos(tiltX), st = Math.sin(tiltX);
  const rot = (p: Vec): Vec => {
    const x = p[0] * cs + p[2] * sn;
    const z = -p[0] * sn + p[2] * cs;
    const y = p[1];
    return [x, y * ct - z * st, y * st + z * ct];
  };

  // Hidden when the unit sphere stands between the eye and the point
  const hidden = (p: Vec) => {
    const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2];
    const a = dx * dx + dy * dy + dz * dz;
    const b = 2 * (eye[0] * dx + eye[1] * dy + eye[2] * dz);
    const c = eye[0] * eye[0] + eye[1] * eye[1] + eye[2] * eye[2] - 1;
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return false;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t > 0 && t < 0.999;
  };

  function layout() {
    ({ w, h } = fitCanvas(canvas, ctx!, 2));
    const wide = w >= 900;
    // Wide screens: the globe sits to the right of the headline. Phones: low, behind the copy.
    const scale = wide ? Math.min(h * 0.42, w * 0.26) : Math.min(w * 0.62, h * 0.34);
    const shiftX = wide ? w * 0.24 : w * 0.16;
    const shiftY = wide ? h * 0.02 : h * 0.24;
    view.set({ eye, target: [0, 0, 0], fov: 30 }, w, h, shiftX, shiftY);
    // Focal length chosen so the globe's radius is about `scale` pixels on screen
    view.focal = scale * Math.hypot(...eye);
    view.haze = 99;
  }

  const strokeVecs = (pts: Vec[], color: [number, number, number], alpha: number, width: number, dash?: number[], upto = 1) => {
    const n = Math.max(2, Math.floor(pts.length * upto));
    ctx!.beginPath();
    let pen = false;
    for (let i = 0; i < n; i++) {
      const p = rot(pts[i]);
      if (hidden(p)) { pen = false; continue; }
      const s = project(p);
      if (!s) { pen = false; continue; }
      if (pen) ctx!.lineTo(s[0], s[1]);
      else ctx!.moveTo(s[0], s[1]);
      pen = true;
    }
    ctx!.setLineDash(dash ?? []);
    ctx!.strokeStyle = `rgb(${color.join(' ')} / ${alpha})`;
    ctx!.lineWidth = width;
    ctx!.stroke();
    ctx!.setLineDash([]);
  };

  const project = (p: Vec) => {
    const px = p[0] - view.ex, py = p[1] - view.ey, pz = p[2] - view.ez;
    const Z = px * view.fx + py * view.fy + pz * view.fz;
    if (Z < 0.1) return null;
    const X = px * view.rx + py * view.ry + pz * view.rz;
    const Y = px * view.ux + py * view.uy + pz * view.uz;
    return [view.cx + (X / Z) * view.focal, view.cy - (Y / Z) * view.focal, Z] as const;
  };

  function frame(now: number) {
    const moving = motionAllowed();
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    if (moving) spin += dt * 0.0000075 * 360;
    // Start with the Gulf and the Atlantic facing us
    const a = (88 + spin) * DEG;
    cs = Math.cos(a); sn = Math.sin(a);
    const time = now / 1000;

    ctx!.clearRect(0, 0, w, h);

    // Stars
    for (const s of stars) {
      const tw = moving ? 0.75 + 0.25 * Math.sin(time * 0.8 + s.tw) : 1;
      ctx!.fillStyle = s.warm ? `rgb(${palette.amber.join(' ')} / ${s.a * tw})` : `rgb(${palette.ash.join(' ')} / ${s.a * tw})`;
      ctx!.fillRect(s.x * w, s.y * h, s.r, s.r);
    }

    // Glass glow behind the globe: violet and cyan, like the Katmai art
    const c = project([0, 0, 0])!;
    const R = view.focal / Math.hypot(...eye);
    const g = ctx!.createRadialGradient(c[0], c[1], R * 0.7, c[0], c[1], R * 1.9);
    g.addColorStop(0, 'rgb(111 82 255 / 0.16)');
    g.addColorStop(0.45, 'rgb(143 227 255 / 0.05)');
    g.addColorStop(1, 'rgb(0 0 0 / 0)');
    ctx!.fillStyle = g;
    ctx!.fillRect(0, 0, w, h);

    // The disc: true black, so stars behind the planet are hidden
    ctx!.beginPath();
    ctx!.arc(c[0], c[1], R * 1.003, 0, Math.PI * 2);
    ctx!.fillStyle = '#000';
    ctx!.fill();
    ctx!.strokeStyle = 'rgb(196 181 255 / 0.32)';
    ctx!.lineWidth = 1;
    ctx!.stroke();

    // Orbit behind the planet first, so the planet covers its far side
    strokeVecs(orbit, palette.glacier, 0.5, 1, [3, 5]);

    for (const ring of grat) strokeVecs(ring, palette.ash, 0.07, 0.8);

    // Land, shaded toward the limb
    for (const d of dots) {
      const p = rot(d);
      const facing = (p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2]) / Math.hypot(...eye);
      if (facing < 0.3) continue;
      const s = project(p);
      if (!s) continue;
      const k = (facing - 0.3) / 0.7;
      ctx!.fillStyle = `rgb(${palette.ash.join(' ')} / ${0.12 + k * 0.5})`;
      const size = 1.1 + k * 0.9;
      ctx!.fillRect(s[0] - size / 2, s[1] - size / 2, size, size);
    }

    // Lanes and cargo
    for (let i = 0; i < lanes.length; i++) {
      strokeVecs(lanes[i], palette.amber, 0.38, 1);
      const t = ((moving ? time * 0.045 : 0.55) + i * 0.137) % 1;
      const pt = lanes[i][Math.floor(t * (lanes[i].length - 1))];
      const p = rot(pt);
      if (!hidden(p)) {
        const s = project(p);
        if (s) {
          ctx!.fillStyle = `rgb(${palette.amber.join(' ')} / 0.95)`;
          ctx!.fillRect(s[0] - 1.6, s[1] - 1.6, 3.2, 3.2);
        }
      }
    }

    // Ports and chokepoints
    for (const place of [...data.ports, ...data.chokepoints]) {
      const p = rot(toVec(place.lat, place.lon));
      if (hidden(p)) continue;
      const s = project(p);
      if (!s) continue;
      ctx!.fillStyle = 'rgb(232 230 225 / 0.85)';
      ctx!.beginPath();
      ctx!.arc(s[0], s[1], 1.8, 0, Math.PI * 2);
      ctx!.fill();
    }

    // The path to orbit, then the terminals on top
    for (let i = 0; i < ascents.length; i++) {
      const phase = moving ? ((time * 0.12 + i * 0.33) % 1.4) / 1.4 : 1;
      strokeVecs(ascents[i], palette.glacier, 0.75, 1.2, undefined, Math.min(1, phase * 1.3));
    }
    strokeVecs(orbit, palette.glacier, 0.6, 1, [3, 5]);
    for (const t of data.terminals) {
      const p = rot(toVec(t.lat, t.lon));
      if (hidden(p)) continue;
      const s = project(p);
      if (!s) continue;
      const pulse = moving ? (time * 0.6) % 1 : 0.4;
      ctx!.strokeStyle = `rgb(${palette.amber.join(' ')} / ${0.7 * (1 - pulse)})`;
      ctx!.lineWidth = 1;
      ctx!.beginPath();
      ctx!.arc(s[0], s[1], 4 + pulse * 10, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.fillStyle = `rgb(${palette.amber.join(' ')})`;
      ctx!.beginPath();
      ctx!.arc(s[0], s[1], 3, 0, Math.PI * 2);
      ctx!.fill();
    }

    if (moving && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else raf = 0;
  }

  const kick = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  layout();
  kick();
  new ResizeObserver(() => { layout(); kick(); }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('starports:motion', kick);
  canvas.dataset.ready = 'true';
}
