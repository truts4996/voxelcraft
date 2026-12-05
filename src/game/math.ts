export const WORLD_SEED = Math.floor(Math.random() * 1000000);

export function hash2(x: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(WORLD_SEED, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function hash3(x: number, y: number, z: number): number {
  let n =
    Math.imul(x, 374761393) +
    Math.imul(y, 668265263) +
    Math.imul(z, 2147483647) +
    Math.imul(WORLD_SEED, 982451653);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function noise2D(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const zf = smooth(z - zi);
  const v00 = hash2(xi, zi);
  const v10 = hash2(xi + 1, zi);
  const v01 = hash2(xi, zi + 1);
  const v11 = hash2(xi + 1, zi + 1);
  return lerp(lerp(v00, v10, xf), lerp(v01, v11, xf), zf);
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

export function noise3D(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const zf = smooth(z - zi);
  const c000 = hash3(xi, yi, zi);
  const c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi);
  const c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1);
  const c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1);
  const c111 = hash3(xi + 1, yi + 1, zi + 1);
  const x00 = lerp(c000, c100, xf);
  const x10 = lerp(c010, c110, xf);
  const x01 = lerp(c001, c101, xf);
  const x11 = lerp(c011, c111, xf);
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf);
}

export const Mat4 = {
  create(): Float32Array {
    return new Float32Array(16);
  },
  perspective(out: Float32Array, fovy: number, aspect: number, near: number, far: number): void {
    const f = 1.0 / Math.tan(fovy / 2);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
  },
  multiply(out: Float32Array, a: Float32Array, b: Float32Array): void {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4];
      const b1 = b[c * 4 + 1];
      const b2 = b[c * 4 + 2];
      const b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
  },
  lookFPS(out: Float32Array, px: number, py: number, pz: number, yaw: number, pitch: number): void {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const rx = cy;
    const ry = 0;
    const rz = -sy;
    const fx = -sy * cp;
    const fy = sp;
    const fz = -cy * cp;
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;
    out[0] = rx;
    out[4] = ry;
    out[8] = rz;
    out[12] = -(rx * px + ry * py + rz * pz);
    out[1] = ux;
    out[5] = uy;
    out[9] = uz;
    out[13] = -(ux * px + uy * py + uz * pz);
    out[2] = -fx;
    out[6] = -fy;
    out[10] = -fz;
    out[14] = fx * px + fy * py + fz * pz;
    out[3] = 0;
    out[7] = 0;
    out[11] = 0;
    out[15] = 1;
  },
};

const frustumPlanes: Float32Array[] = [
  new Float32Array(4),
  new Float32Array(4),
  new Float32Array(4),
  new Float32Array(4),
  new Float32Array(4),
  new Float32Array(4),
];

export function extractFrustum(m: Float32Array): void {
  const setP = (i: number, a: number, b: number, c: number, d: number) => {
    const len = Math.hypot(a, b, c) || 1;
    frustumPlanes[i][0] = a / len;
    frustumPlanes[i][1] = b / len;
    frustumPlanes[i][2] = c / len;
    frustumPlanes[i][3] = d / len;
  };
  setP(0, m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]);
  setP(1, m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
  setP(2, m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]);
  setP(3, m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
  setP(4, m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]);
  setP(5, m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
}

export function isBoxInFrustum(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): boolean {
  for (let i = 0; i < 6; i++) {
    const p = frustumPlanes[i];
    const px = p[0] >= 0 ? maxX : minX;
    const py = p[1] >= 0 ? maxY : minY;
    const pz = p[2] >= 0 ? maxZ : minZ;
    if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) return false;
  }
  return true;
}
