import { MESH_STRIDE, type Solid } from './solid.js';

/**
 * Draws solid models with the graphics card (WebGL2, no library): smooth shading, the sun's soft
 * shadow, darker creases, and no jagged edges: the card smooths them (multisampling), and every
 * picture is drawn larger than it is shown. One small hidden canvas does it for all of them; the
 * finished pictures are copied to where they belong, so they cost nothing until something changes.
 */

export interface View {
  /** The picture's size in pixels. */
  w: number;
  h: number;
  /** How large a square is, and where the model's foot is in the picture (px). */
  unit: number;
  ox: number;
  oy: number;
  /** Seen from here (degrees): turned round, and this high above the ground. */
  yaw: number;
  up: number;
}

/** How many times larger than shown they are drawn, before the card's own smoothing. */
const OVER = 1.6;
/** But never on more pixels than this: each takes 36 bytes of the phone's graphics memory while drawing. */
const ROOM = 500_000;
/** After this long without anything to draw (ms), that memory is given back. */
const REST = 1500;
/** The shadow maps' size (px): one from the sun, one from straight above. */
const MAP = 512;
const LOOKS = { antialias: true, alpha: true, premultipliedAlpha: true, depth: true, powerPreference: 'low-power' } as const;

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in float aKind;
uniform mat3 uTurn;
uniform mat4 uView;
out vec3 vPos;
out vec3 vNormal;
flat out float vKind;
out vec3 vColor;
void main() {
  vPos = uTurn * aPos;
  vNormal = uTurn * aNormal;
  vColor = aColor;
  vKind = aKind;
  gl_Position = uView * vec4(vPos, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos;
in vec3 vNormal;
flat in float vKind;
in vec3 vColor;
uniform mat4 uSun;
uniform mat4 uSky;
uniform sampler2DShadow uSunMap;
uniform sampler2DShadow uSkyMap;
uniform vec3 uSunDir;
uniform vec3 uEye;
uniform float uGround;
uniform vec2 uSize;
out vec4 color;
const vec2 SPOTS[12] = vec2[12](vec2(-.33,-.41), vec2(.44,-.2), vec2(-.1,.52), vec2(.31,.36), vec2(-.62,.18), vec2(.08,-.72), vec2(.78,.12), vec2(-.52,-.78), vec2(-.4,.82), vec2(.6,-.68), vec2(.52,.8), vec2(-.92,-.2));
float lit(sampler2DShadow map, mat4 view, vec3 p, float spread, float bias) {
  vec3 q = (view * vec4(p, 1.0)).xyz * .5 + .5;
  // Further away than anything that throws a shadow.
  q.z = min(q.z - bias, .9995);
  float n = 0.;
  for (int i = 0; i < 12; i++) n += texture(map, vec3(q.xy + SPOTS[i] * spread, q.z));
  return n / 12.;
}
void main() {
  vec3 n = normalize(vNormal);
  int kind = int(vKind + .5);
  // A sheet has two sides.
  if ((kind & 2) != 0 && dot(n, uEye) < 0.) n = -n;
  vec3 off = vPos + n * .012;
  float sun = lit(uSunMap, uSun, off, .0075, .0022);
  float sky = lit(uSkyMap, uSky, off, .055, .004);
  if (uGround > .5) {
    // The ground itself is the board: only what falls on it is drawn.
    // It fades out before the picture ends.
    vec2 edge = min(gl_FragCoord.xy, uSize - gl_FragCoord.xy) / uSize;
    float a = (.34 * (1. - sun) + .2 * (1. - sky)) * smoothstep(0., .13, edge.x) * smoothstep(0., .05, edge.y);
    color = vec4(vec3(0., .03, .02) * a, a);
    return;
  }
  vec3 base = vColor * vColor;
  if ((kind & 1) != 0) {
    color = vec4(sqrt(base * mix(.82, 1.1, sky)), 1.);
    return;
  }
  float to = max(dot(n, uSunDir), 0.);
  // A blue sky from above, warm light back from the ground, and corners are darker.
  vec3 air = mix(vec3(.3, .27, .25), vec3(.42, .47, .56), n.z * .5 + .5) * mix(.62, 1., sky) * mix(.8, 1., smoothstep(0., .14, vPos.z));
  vec3 light = air + vec3(.94, .89, .8) * to * mix(.12, 1., sun);
  vec3 look = base * light;
  float shine = (kind & 4) != 0 ? 1. : .12;
  vec3 half_ = normalize(uSunDir + uEye);
  look += shine * sun * pow(max(dot(n, half_), 0.), (kind & 4) != 0 ? 42. : 14.) * vec3(1., .97, .88) * .6;
  // Edges turned away from you catch a little of the sky.
  look += base * pow(1. - max(dot(n, uEye), 0.), 3.) * .16 * vec3(.8, .9, 1.) * sky;
  color = vec4(sqrt(clamp(look, 0., 1.)), 1.);
}`;

const DEPTH = `#version 300 es
precision mediump float;
void main() {}`;

type Mat = Float32List;
type V = readonly [number, number, number];
/** A view without perspective along `dir`, of everything within `size` of `at`; columns first, as WebGL wants it. */
function along(right: V, up: V, dir: V, at: V, size: number): Mat {
  const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const s = 1 / size;
  return [right[0] * s, up[0] * s, -dir[0] * s, 0, right[1] * s, up[1] * s, -dir[1] * s, 0, right[2] * s, up[2] * s, -dir[2] * s, 0, -dot(right, at) * s, -dot(up, at) * s, dot(dir, at) * s, 1];
}
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** The sun stands high on the left, behind you, and stays there when the board is turned. */
const SUN = unit([-0.5, 0.5, 1.12]);
const SUN_RIGHT = unit(cross([0, 0, 1], SUN));
const SUN_UP = cross(SUN, SUN_RIGHT);

class Renderer {
  readonly canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext;
  private look: WebGLProgram;
  private depth: WebGLProgram;
  private maps: { map: WebGLTexture; frame: WebGLFramebuffer }[];
  private meshes = new Map<Solid, { vao: WebGLVertexArrayObject; count: number; high: number; wide: number }>();
  private ground: { vao: WebGLVertexArrayObject; count: number };
  private at = new Map<string, WebGLUniformLocation | null>();
  lost = false;
  private rest: ReturnType<typeof setTimeout> | undefined;
  /** There is no graphics card, the processor does its work: the same pictures, drawn smaller and only when they must be. */
  slow = false;

  constructor() {
    const gl = this.canvas.getContext('webgl2', LOOKS) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('no WebGL2');
    this.gl = gl;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.slow = /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    this.canvas.addEventListener('webglcontextlost', () => (this.lost = true));
    this.look = this.program(VERTEX, FRAGMENT);
    this.depth = this.program(VERTEX, DEPTH);
    this.maps = [0, 1].map(() => {
      const map = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.map, this.map);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const frame = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
      return { map, frame };
    });
    const g = 3;
    this.ground = this.load(new Float32Array([[-g, -g], [g, -g], [g, g], [-g, -g], [g, g], [-g, g]].flatMap(([x, y]) => [x, y, -0.001, 0, 0, 1, 0, 0, 0, 0])));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }

  private get map(): number {
    return this.slow ? MAP / 2 : MAP;
  }

  private program(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this;
    const p = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getProgramInfoLog(p)}`);
    return p;
  }

  private load(mesh: Float32Array): { vao: WebGLVertexArrayObject; count: number } {
    const { gl } = this;
    const count = mesh.length / MESH_STRIDE;
    // Places as numbers, directions and colours as bytes: a third of the memory.
    const size = 20;
    const data = new ArrayBuffer(count * size);
    const [f, b, u] = [new Float32Array(data), new Int8Array(data), new Uint8Array(data)];
    for (let i = 0; i < count; i++) {
      const m = i * MESH_STRIDE;
      for (let k = 0; k < 3; k++) {
        f[(i * size) / 4 + k] = mesh[m + k];
        b[i * size + 12 + k] = Math.round(mesh[m + 3 + k] * 127);
        u[i * size + 16 + k] = Math.round(mesh[m + 6 + k] * 255);
      }
      b[i * size + 15] = mesh[m + 9];
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, size, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, size, 12);
    gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, size, 16);
    gl.vertexAttribPointer(3, 1, gl.BYTE, false, size, 15);
    for (const i of [0, 1, 2, 3]) gl.enableVertexAttribArray(i);
    return { vao, count };
  }

  private meshOf(m: Solid) {
    let got = this.meshes.get(m);
    if (!got) this.meshes.set(m, (got = { ...this.load(m.mesh()), ...m.extent }));
    return got;
  }

  private set(p: WebGLProgram, name: string): WebGLUniformLocation | null {
    const key = `${p === this.look ? 'l' : 'd'}${name}`;
    if (!this.at.has(key)) this.at.set(key, this.gl.getUniformLocation(p, name));
    return this.at.get(key)!;
  }

  /** Draws them; the picture is in the lower left corner of `canvas`, larger than asked. */
  draw(models: readonly Solid[], v: View): { w: number; h: number } {
    const { gl, canvas } = this;
    const over = this.slow ? 1 : Math.max(1, Math.min(OVER, Math.sqrt(ROOM / (v.w * v.h))));
    clearTimeout(this.rest);
    this.rest = setTimeout(() => ([canvas.width, canvas.height] = [1, 1]), REST);
    const [w, h] = [Math.round(v.w * over), Math.round(v.h * over)];
    if (canvas.width < w || canvas.height < h) [canvas.width, canvas.height] = [Math.max(canvas.width, w), Math.max(canvas.height, h)];
    const all = models.map((m) => this.meshOf(m));
    const high = Math.max(0.1, ...all.map((m) => m.high));
    const wide = Math.max(0.1, ...all.map((m) => m.wide));
    const [s, c] = [Math.sin((v.yaw * Math.PI) / 180), Math.cos((v.yaw * Math.PI) / 180)];
    const turn = [c, s, 0, -s, c, 0, 0, 0, 1];
    const middle: V = [0, 0, high / 2];
    // The shadow on the ground reaches a little further than the model.
    const reach = Math.hypot(wide, high / 2) * 1.12;
    const sun = along(SUN_RIGHT, SUN_UP, SUN, middle, reach);
    const sky = along([1, 0, 0], [0, 1, 0], [0, 0, 1], middle, reach);

    gl.useProgram(this.depth);
    gl.uniformMatrix3fv(this.set(this.depth, 'uTurn'), false, turn);
    gl.viewport(0, 0, this.map, this.map);
    gl.disable(gl.BLEND);
    [sun, sky].forEach((view, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.maps[i].frame);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.set(this.depth, 'uView'), false, view);
      for (const m of all) {
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      }
    });

    const p = this.look;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(p);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const [su, cu] = [Math.sin((v.up * Math.PI) / 180), Math.cos((v.up * Math.PI) / 180)];
    const [kx, ky] = [(2 * v.unit) / v.w, (2 * v.unit) / v.h];
    // To the right, up the picture, and towards you.
    const view = [kx, 0, 0, 0, 0, -su * ky, -cu / 6, 0, 0, cu * ky, -su / 6, 0, (2 * v.ox) / v.w - 1, 1 - (2 * v.oy) / v.h, 0, 1];
    gl.uniformMatrix3fv(this.set(p, 'uTurn'), false, turn);
    gl.uniformMatrix4fv(this.set(p, 'uView'), false, view);
    gl.uniformMatrix4fv(this.set(p, 'uSun'), false, sun);
    gl.uniformMatrix4fv(this.set(p, 'uSky'), false, sky);
    gl.uniform3f(this.set(p, 'uSunDir'), ...SUN);
    gl.uniform3f(this.set(p, 'uEye'), 0, cu, su);
    ['uSunMap', 'uSkyMap'].forEach((n, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.maps[i].map);
      gl.uniform1i(this.set(p, n), i);
    });
    gl.uniform2f(this.set(p, 'uSize'), w, h);
    gl.uniform1f(this.set(p, 'uGround'), 0);
    for (const m of all) {
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE);
    gl.uniform1f(this.set(p, 'uGround'), 1);
    gl.uniformMatrix3fv(this.set(p, 'uTurn'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    gl.bindVertexArray(this.ground.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.ground.count);
    return { w, h };
  }
}

let one: Renderer | null = null;
/** A card that gave up this often is left alone. */
let tries = 3;

/** The processor does the graphics card's work: nothing should keep turning. */
export const slow3d = (): boolean => Boolean(one?.slow);

/** Draws `models` onto `g`; false when this browser can't, and nothing was drawn. */
export function renderModels(g: CanvasRenderingContext2D, models: readonly Solid[], v: View): boolean {
  if (one?.lost) one = null;
  if (!one) {
    if (tries <= 0) return false;
    tries--;
    try {
      one = new Renderer();
    } catch {
      tries = 0;
      return false;
    }
  }
  const { w, h } = one.draw(models, v);
  if (one.lost) return false;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(one.canvas, 0, one.canvas.height - h, w, h, 0, 0, v.w, v.h);
  return true;
}
