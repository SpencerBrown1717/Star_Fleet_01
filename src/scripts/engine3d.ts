/**
 * A tiny 3D line renderer for the Starports scenes. No libraries: models are lists of
 * line segments and points in world space, a camera projects them with perspective,
 * and a 2D canvas draws them in the site palette. Lines fade with distance like haze
 * over water. Everything is drawn in one pass per style, so a scene of a few thousand
 * segments costs well under a millisecond a frame.
 */

export type Vec = [number, number, number];

export interface Style {
  /** r g b channels, 0 to 255 */
  rgb: [number, number, number];
  alpha: number;
  width: number;
  dash?: number[];
}

/** Line segments for one style: x1 y1 z1 x2 y2 z2, repeated */
export class Lines {
  data: number[] = [];

  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    this.data.push(ax, ay, az, bx, by, bz);
    return this;
  }

  poly(points: Vec[], closed = false) {
    for (let i = 0; i < points.length - 1; i++) this.seg(...points[i], ...points[i + 1]);
    if (closed && points.length > 2) this.seg(...points[points.length - 1], ...points[0]);
    return this;
  }

  /** An axis-aligned box from its base center */
  box(cx: number, y: number, cz: number, w: number, h: number, d: number) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y + h;
    this.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true);
    this.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], true);
    this.seg(x0, y, z0, x0, y1, z0).seg(x1, y, z0, x1, y1, z0).seg(x1, y, z1, x1, y1, z1).seg(x0, y, z1, x0, y1, z1);
    return this;
  }

  /** A ring in a horizontal plane */
  ring(cx: number, y: number, cz: number, r: number, sides = 24) {
    const pts: Vec[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
    }
    return this.poly(pts, true);
  }

  /** An upright cylinder from its base center */
  cylinder(cx: number, y: number, cz: number, r: number, h: number, sides = 16, struts = 4) {
    this.ring(cx, y, cz, r, sides).ring(cx, y + h, cz, r, sides);
    for (let i = 0; i < struts; i++) {
      const a = (i / struts) * Math.PI * 2 + Math.PI / 4;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      this.seg(x, y, z, x, y + h, z);
    }
    return this;
  }

  /** A wire sphere: a few parallels and meridians */
  sphere(cx: number, cy: number, cz: number, r: number, parallels = 4, meridians = 6, sides = 20) {
    for (let p = 1; p <= parallels; p++) {
      const t = (p / (parallels + 1)) * Math.PI;
      this.ring(cx, cy + Math.cos(t) * r, cz, Math.sin(t) * r, sides);
    }
    for (let m = 0; m < meridians; m++) {
      const a = (m / meridians) * Math.PI;
      const pts: Vec[] = [];
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2;
        const rr = Math.sin(t) * r;
        pts.push([cx + Math.cos(a) * rr, cy + Math.cos(t) * r, cz + Math.sin(a) * rr]);
      }
      this.poly(pts);
    }
    return this;
  }

  clear() {
    this.data.length = 0;
    return this;
  }
}

export interface Camera {
  eye: Vec;
  target: Vec;
  /** vertical field of view in degrees */
  fov: number;
}

/** A camera solved for one frame: an orthonormal basis and a focal length in pixels */
export class View {
  ex = 0; ey = 0; ez = 0;
  rx = 1; ry = 0; rz = 0;
  ux = 0; uy = 1; uz = 0;
  fx = 0; fy = 0; fz = 1;
  focal = 1;
  cx = 0; cy = 0;
  near = 0.5;
  /** distance at which lines have faded to their faintest */
  haze = 400;

  set(cam: Camera, w: number, h: number, shiftX = 0, shiftY = 0) {
    const [ex, ey, ez] = cam.eye;
    let fx = cam.target[0] - ex, fy = cam.target[1] - ey, fz = cam.target[2] - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    // right = forward x up(0,1,0)
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    // up = right x forward
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    this.ex = ex; this.ey = ey; this.ez = ez;
    this.rx = rx; this.ry = 0; this.rz = rz;
    this.ux = ux; this.uy = uy; this.uz = uz;
    this.fx = fx; this.fy = fy; this.fz = fz;
    this.focal = h / 2 / Math.tan(((cam.fov * Math.PI) / 180) / 2);
    this.cx = w / 2 + shiftX;
    this.cy = h / 2 + shiftY;
    return this;
  }
}

const MAX_BUCKETS = 4;

/**
 * Draws line sets with depth haze. Segments are clipped at the near plane, then
 * sorted into a few distance buckets per style so far lines read fainter.
 */
export function drawLines(ctx: CanvasRenderingContext2D, v: View, sets: [Style, Lines][]) {
  const paths: Path2D[] = [];
  for (const [style, lines] of sets) {
    for (let b = 0; b < MAX_BUCKETS; b++) paths[b] = new Path2D();
    const d = lines.data;
    for (let i = 0; i < d.length; i += 6) {
      // to camera space
      let ax = d[i] - v.ex, ay = d[i + 1] - v.ey, az = d[i + 2] - v.ez;
      let bx = d[i + 3] - v.ex, by = d[i + 4] - v.ey, bz = d[i + 5] - v.ez;
      let aX = ax * v.rx + ay * v.ry + az * v.rz;
      let aY = ax * v.ux + ay * v.uy + az * v.uz;
      let aZ = ax * v.fx + ay * v.fy + az * v.fz;
      let bX = bx * v.rx + by * v.ry + bz * v.rz;
      let bY = bx * v.ux + by * v.uy + bz * v.uz;
      let bZ = bx * v.fx + by * v.fy + bz * v.fz;
      if (aZ < v.near && bZ < v.near) continue;
      if (aZ < v.near) {
        const t = (v.near - aZ) / (bZ - aZ);
        aX += (bX - aX) * t; aY += (bY - aY) * t; aZ = v.near;
      } else if (bZ < v.near) {
        const t = (v.near - bZ) / (aZ - bZ);
        bX += (aX - bX) * t; bY += (aY - bY) * t; bZ = v.near;
      }
      const depth = (aZ + bZ) / 2;
      const bucket = Math.min(MAX_BUCKETS - 1, Math.floor((depth / v.haze) * MAX_BUCKETS));
      const p = paths[bucket];
      p.moveTo(v.cx + (aX / aZ) * v.focal, v.cy - (aY / aZ) * v.focal);
      p.lineTo(v.cx + (bX / bZ) * v.focal, v.cy - (bY / bZ) * v.focal);
    }
    const [r, g, b] = style.rgb;
    ctx.lineWidth = style.width;
    ctx.setLineDash(style.dash ?? []);
    for (let k = 0; k < MAX_BUCKETS; k++) {
      ctx.strokeStyle = `rgb(${r} ${g} ${b} / ${style.alpha * (1 - k * 0.22)})`;
      ctx.stroke(paths[k]);
    }
  }
  ctx.setLineDash([]);
}

/** Projects one point. Returns screen x, y and depth, or null when behind the camera. */
export function projectPoint(v: View, x: number, y: number, z: number): [number, number, number] | null {
  const px = x - v.ex, py = y - v.ey, pz = z - v.ez;
  const Z = px * v.fx + py * v.fy + pz * v.fz;
  if (Z < v.near) return null;
  const X = px * v.rx + py * v.ry + pz * v.rz;
  const Y = px * v.ux + py * v.uy + pz * v.uz;
  return [v.cx + (X / Z) * v.focal, v.cy - (Y / Z) * v.focal, Z];
}

/** Sizes a canvas to its box at a capped pixel ratio. Returns the CSS size. */
export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, maxDpr = 2) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, dpr };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The palette as RGB, for canvas styles */
export const palette = {
  ash: [232, 230, 225] as [number, number, number],
  pumice: [139, 143, 152] as [number, number, number],
  amber: [242, 182, 107] as [number, number, number],
  glacier: [110, 231, 249] as [number, number, number],
  violet: [185, 166, 255] as [number, number, number],
};

/** True when the visitor allows motion and has not paused it */
export function motionAllowed() {
  const root = document.documentElement;
  return root.classList.contains('motion-ok') && root.dataset.motion !== 'paused';
}
