import bodyUrl from "./body.bin?url";
import type { Muscle } from "../data/types";
import { add, apply, cross, mul, norm, rotX, rotY, sub, type V3 } from "./math";
import { MUSCLES } from "./muscleIds";
import type { Part, Tone } from "./scene";
import { BONES, CENTER, SIDE, bindPose, skinMatrices, type Solved } from "./skeleton";

/** Where the camera stands: yaw 0 = in front of the figure, 90 = on its left side. */
export interface View { yaw: number; pitch: number; target: V3; height: number }
export interface Frame { pose: Solved; parts: Part[]; primary: Muscle[]; secondary: Muscle[]; view: View }

const TONES: Record<Tone, V3> = {
  steel: [0.74, 0.74, 0.78], dark: [0.36, 0.36, 0.41], pad: [0.33, 0.33, 0.38], frame: [0.86, 0.86, 0.88],
  rubber: [0.24, 0.24, 0.28], cable: [0.3, 0.3, 0.34], band: [0.36, 0.36, 0.41], stack: [0.62, 0.62, 0.67],
};
const FOV = 20;

const VS = `
precision highp float;
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aBone; attribute vec4 aWeight; attribute vec4 aInfo; attribute float aClothes;
uniform vec4 uBones[${BONES * 3}];
uniform mat4 uView; uniform vec4 uProj; uniform mat4 uModel; uniform mat3 uNormal;
uniform float uSkin; uniform float uOutline; uniform float uShadow; uniform vec2 uMuscles[16];
varying vec3 vNor; varying vec2 vHi; varying float vMat; varying float vY; varying vec3 vEye;
void main() {
  vec3 p; vec3 n;
  if (uSkin > .5) {
    vec4 h = vec4(aPos, 1.); p = vec3(0.); n = vec3(0.);
    for (int i = 0; i < 4; i++) {
      float w = i == 0 ? aWeight.x : i == 1 ? aWeight.y : i == 2 ? aWeight.z : aWeight.w;
      float b = i == 0 ? aBone.x : i == 1 ? aBone.y : i == 2 ? aBone.z : aBone.w;
      int k = int(b + .5) * 3;
      vec4 r0 = uBones[k], r1 = uBones[k + 1], r2 = uBones[k + 2];
      p += w * vec3(dot(r0, h), dot(r1, h), dot(r2, h));
      n += w * vec3(dot(r0.xyz, aNor), dot(r1.xyz, aNor), dot(r2.xyz, aNor));
    }
    vHi = uMuscles[int(aInfo.x + .5)] * aInfo.z + uMuscles[int(aInfo.y + .5)] * aInfo.w;
    vMat = aClothes;
  } else { p = (uModel * vec4(aPos, 1.)).xyz; n = uNormal * (uOutline > 0. ? normalize(aPos) : aNor); vHi = vec2(0.); vMat = 0.; }
  n = normalize(n);
  if (uShadow > .5) { p.xz += p.y * vec2(-.10, -.16); p.y = .002; }
  vec4 e = uView * vec4(p, 1.);
  vec3 en = mat3(uView) * n;
  vec4 c = vec4(e.x * uProj.x, e.y * uProj.y, e.z * uProj.z + uProj.w, -e.z);
  if (uOutline > 0.) { vec2 d = en.xy; float l = length(d); if (l > .0001) c.xy += d / l * min(1., l * 2.) * uOutline * vec2(uProj.x / uProj.y, 1.) * c.w; c.z += .0008 * c.w; }
  vNor = en; vEye = -e.xyz; vY = p.y;
  gl_Position = c;
}`;
const FS = `
precision highp float;
uniform vec4 uColor; uniform float uFlat; uniform float uSkin;
varying vec3 vNor; varying vec2 vHi; varying float vMat; varying float vY; varying vec3 vEye;
void main() {
  if (uFlat > .5) { gl_FragColor = vec4(uColor.rgb * uColor.a, uColor.a); return; }
  vec3 n = normalize(vNor); vec3 v = normalize(vEye);
  vec3 base = uColor.rgb; float gloss = .10;
  if (uSkin > .5) {
    base = vec3(.865, .86, .875);
    float w = .06;
    if (vMat > 2.) base = mix(vec3(.42, .42, .47), vec3(.97, .97, .975), smoothstep(3.5 - w, 3.5 + w, vMat));
    else {
      base = mix(base, vec3(.31, .31, .36), smoothstep(.5 - w, .5 + w, vMat));
      base = mix(base, vec3(.21, .21, .245), smoothstep(.5 - w, .5 + w, -vMat));
    }
    float p = smoothstep(.44, .56, vHi.x), s = smoothstep(.44, .56, vHi.y);
    base = mix(base, vec3(1., .885, .60), s);
    base = mix(base, vec3(1., .715, .12), p);
    gloss = .06;
  }
  float key = dot(n, normalize(vec3(-.42, .72, .58))) * .5 + .5;
  float light = mix(.50, 1.06, smoothstep(.12, .92, key));
  light += .10 * max(0., dot(n, normalize(vec3(.8, .1, .35))));
  float rim = 1. - max(0., dot(n, v));
  vec3 col = base * light;
  col = mix(col, col * vec3(.80, .79, .86), smoothstep(.55, 1., rim) * .55);
  col += gloss * pow(max(0., dot(n, normalize(normalize(vec3(-.42, .72, .58)) + v))), 18.);
  gl_FragColor = vec4(min(col, 1.), 1.);
}`;

interface Mesh { vbo: WebGLBuffer; ibo: WebGLBuffer; count: number }

function unitShapes() {
  const make = () => ({ v: [] as number[], i: [] as number[] });
  // Box with small bevels so edges catch light.
  const cube = make();
  const faces: [V3, V3][] = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [0, 1, 0]]];
  for (const [n, u] of faces) {
    const w = cross(n, u);
    const b = cube.v.length / 6;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = add(n, add(mul(u, a), mul(w, c)));
      // Slightly rounded normals; also lets the outline pass close its corners.
      cube.v.push(...p, ...norm(add(n, mul(sub(p, n), 0.22))));
    }
    cube.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const cyl = make();
  const N = 28;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    cyl.v.push(c, -1, s, c, 0, s, c, 1, s, c, 0, s, c, -1, s, c * 0.35, -0.93, s * 0.35, c, 1, s, c * 0.35, 0.93, s * 0.35);
  }
  const cb = cyl.v.length / 6;
  cyl.v.push(0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0);
  for (let k = 0; k < N; k++) {
    const a = k * 4, b = a + 4;
    cyl.i.push(a, a + 1, b + 1, a, b + 1, b, a + 2, b + 2, cb, a + 3, cb + 1, b + 3);
  }
  const ball = make();
  const R = 12, S = 20;
  for (let r = 0; r <= R; r++) for (let s = 0; s <= S; s++) {
    const th = (r / R) * Math.PI, ph = (s / S) * Math.PI * 2;
    const p: V3 = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    ball.v.push(...p, ...p);
    if (r < R && s < S) {
      const a = r * (S + 1) + s, b = a + S + 1;
      ball.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { box: cube, cyl, ball };
}

const MIRROR_BONE = Array.from({ length: BONES }, (_, i) => (i < CENTER.length ? i : i + SIDE.length));

/** Reads body.bin (left half) and adds the mirrored right half. */
export function decodeBody(buf: ArrayBuffer) {
  const dv = new DataView(buf);
  const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
  const F = 19;
  const v = new Float32Array(nv * 2 * F);
  for (let i = 0; i < nv; i++) {
    const o = 8 + i * 20;
    for (const side of [0, 1]) {
      const q = (side * nv + i) * F, sx = side ? -1 : 1;
      v[q] = (dv.getInt16(o, true) / 10000) * sx;
      v[q + 1] = dv.getInt16(o + 2, true) / 10000;
      v[q + 2] = dv.getInt16(o + 4, true) / 10000;
      v[q + 3] = (dv.getInt8(o + 8) / 127) * sx;
      v[q + 4] = dv.getInt8(o + 9) / 127;
      v[q + 5] = dv.getInt8(o + 10) / 127;
      const m = dv.getUint8(o + 11);
      v[q + 6] = m >> 4;
      v[q + 7] = m & 15;
      v[q + 8] = dv.getUint8(o + 7) / 255;
      v[q + 9] = dv.getUint8(o + 19) / 255;
      v[q + 18] = dv.getUint8(o + 6) / 50 - 1;
      let rest = 255;
      for (let k = 0; k < 4; k++) {
        const b = dv.getUint8(o + 12 + k);
        v[q + 10 + k] = side ? MIRROR_BONE[b] : b;
        const w = k < 3 ? dv.getUint8(o + 16 + k) : rest;
        rest -= w;
        v[q + 14 + k] = w / 255;
      }
    }
  }
  const idx = new Uint16Array(ni * 2);
  const io = 8 + nv * 20;
  for (let i = 0; i < ni; i += 3) {
    const a = dv.getUint16(io + i * 2, true), b = dv.getUint16(io + i * 2 + 2, true), c = dv.getUint16(io + i * 2 + 4, true);
    idx.set([a, b, c], i);
    idx.set([a + nv, c + nv, b + nv], ni + i);
  }
  return { v, idx, floats: F };
}

export class DemoRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private body: Mesh;
  private shapes: Record<Part["shape"], Mesh>;
  private bind = bindPose();
  private bones = new Float32Array(BONES * 12);
  lost = false;

  constructor(body: ArrayBuffer) {
    this.canvas = document.createElement("canvas");
    const gl = this.canvas.getContext("webgl", { antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl");
    this.gl = gl;
    this.canvas.addEventListener("webglcontextlost", () => { this.lost = true; });
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(prog, s);
    }
    ["aPos", "aNor", "aInfo", "aBone", "aWeight", "aClothes"].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;
    for (const n of ["uBones", "uView", "uProj", "uModel", "uNormal", "uSkin", "uOutline", "uShadow", "uMuscles", "uColor", "uFlat"]) this.u[n] = gl.getUniformLocation(this.prog, n);
    const upload = (v: Float32Array, i: Uint16Array): Mesh => {
      const vbo = gl.createBuffer()!, ibo = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      return { vbo, ibo, count: i.length };
    };
    const d = decodeBody(body);
    this.body = upload(d.v, d.idx);
    const s = unitShapes();
    const up = (m: { v: number[]; i: number[] }) => upload(new Float32Array(m.v), new Uint16Array(m.i));
    this.shapes = { box: up(s.box), cyl: up(s.cyl), ball: up(s.ball) };
  }

  private use(m: Mesh, skin: boolean) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    const stride = skin ? 76 : 24;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    for (let i = 0; i < 3; i++) {
      if (skin) {
        gl.enableVertexAttribArray(2 + i);
        gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, stride, 24 + i * 16);
      } else gl.disableVertexAttribArray(2 + i);
    }
    if (skin) {
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 72);
    } else gl.disableVertexAttribArray(5);
    gl.uniform1f(this.u.uSkin, skin ? 1 : 0);
  }

  /** Draws one frame into this.canvas at w × h device pixels. */
  draw(f: Frame, w: number, h: number) {
    const gl = this.gl, u = this.u;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const t = 1 / Math.tan((FOV * Math.PI) / 360);
    const dist = (f.view.height / 2) * t;
    const near = Math.max(0.1, dist - 3), far = dist + 4;
    gl.uniform4f(u.uProj, (t * h) / w, t, -(far + near) / (far - near), (-2 * far * near) / (far - near));
    const cam = [rotY(f.view.yaw), rotX(-f.view.pitch)] as const;
    const cx = apply(cam[0], apply(cam[1], [1, 0, 0])), cy = apply(cam[0], apply(cam[1], [0, 1, 0])), cz = apply(cam[0], apply(cam[1], [0, 0, 1]));
    const eye = add(f.view.target, mul(cz, dist));
    const d3 = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    gl.uniformMatrix4fv(u.uView, false, [cx[0], cy[0], cz[0], 0, cx[1], cy[1], cz[1], 0, cx[2], cy[2], cz[2], 0, d3(cx), d3(cy), d3(cz), 1]);

    skinMatrices(f.pose, this.bind, this.bones);
    gl.uniform4fv(u.uBones, this.bones);
    const mus = new Float32Array(32);
    MUSCLES.forEach((m, i) => {
      const p = f.primary.includes(m) ? 1 : 0;
      mus[i * 2] = p;
      mus[i * 2 + 1] = p || f.secondary.includes(m) ? 1 : 0;
    });
    gl.uniform2fv(u.uMuscles, mus);

    // Two small eyes, like Buddy.
    const hd = f.pose.head;
    const eyes = [-1, 1].map((e): Part => ({ shape: "ball", tone: "rubber", o: add(hd.o, apply(hd.r, sub([e * 0.03, 1.662, 0.092], hd.j))), m: [mul(hd.r[0], 0.0105), mul(hd.r[1], 0.0155), mul(hd.r[2], 0.008)] }));
    const parts = [...f.parts, ...eyes];

    const line = Math.max(1.1, h / 330) / h * 2;
    const pass = (mode: "shadow" | "line" | "fill") => {
      gl.uniform1f(u.uShadow, mode === "shadow" ? 1 : 0);
      gl.uniform1f(u.uFlat, mode === "fill" ? 0 : 1);
      gl.uniform1f(u.uOutline, mode === "line" ? line : 0);
      if (mode === "shadow") {
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL, 0, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform4f(u.uColor, 0.12, 0.12, 0.16, 0.1);
      } else {
        gl.disable(gl.STENCIL_TEST);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(mode === "line" ? gl.FRONT : gl.BACK);
        gl.uniform4f(u.uColor, 0.17, 0.17, 0.2, 1);
      }
      this.use(this.body, true);
      gl.drawElements(gl.TRIANGLES, this.body.count, gl.UNSIGNED_SHORT, 0);
      let last = "";
      for (const p of parts) {
        if (p.shape !== last) { this.use(this.shapes[p.shape], false); last = p.shape; }
        const [x, y, z] = p.m;
        gl.uniformMatrix4fv(u.uModel, false, [...x, 0, ...y, 0, ...z, 0, ...p.o, 1]);
        const inv = (a: V3) => mul(a, 1 / (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]));
        gl.uniformMatrix3fv(u.uNormal, false, [...inv(x), ...inv(y), ...inv(z)]);
        if (mode === "fill") gl.uniform4f(u.uColor, ...TONES[p.tone], 1);
        gl.drawElements(gl.TRIANGLES, this.shapes[p.shape].count, gl.UNSIGNED_SHORT, 0);
      }
    };
    pass("shadow");
    pass("line");
    pass("fill");
  }
}

let shared: Promise<DemoRenderer> | null = null;
/** One renderer for the whole app; every demo on screen copies its picture from it. */
export async function getRenderer(): Promise<DemoRenderer> {
  if (shared) {
    const r = await shared.catch(() => null);
    if (r && !r.lost) return r;
    shared = null;
  }
  shared ??= fetch(bodyUrl).then((r) => {
    if (!r.ok) throw new Error("body.bin missing");
    return r.arrayBuffer();
  }).then((b) => new DemoRenderer(b));
  return shared;
}
