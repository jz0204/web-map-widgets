import { panorama } from "./art.js";
import { tileMesh, skierMesh, TILE, Mesh } from "./mesh.js";
import { elevation, courseCenter, clamp } from "./world.js";
const VS = `
attribute vec3 pos, color;
uniform vec3 offset, eye;
uniform vec4 turn;
uniform vec2 pitch, ground;
uniform float lean, tilePhase;
varying vec3 tint;
varying vec2 grainUV;
varying float grainWeight;
void main() {
  vec3 p=pos;
  p.y+=dot(pos.xz,ground);
  p.x+=pos.y*lean;
  p+=offset-eye;
  float side=p.x*turn.x-p.z*turn.y;
  float ahead=p.z*turn.x+p.x*turn.y;
  float up=p.y*pitch.x+ahead*pitch.y;
  float depth=ahead*pitch.x-p.y*pitch.y;
  gl_Position=vec4(side*turn.z,up*turn.w,depth*1.0017-.52,depth);
  tint=mix(color,vec3(.73,.83,.86),smoothstep(55.,252.,depth)*.89);
  grainUV=vec2(pos.x*.105,(pos.z+tilePhase)*.125);
  grainWeight=smoothstep(.66,.89,color.b)*(1.-smoothstep(15.,85.,depth));
}`;
const FS = `
precision mediump float;
uniform sampler2D snow;
varying vec3 tint;
varying vec2 grainUV;
varying float grainWeight;
void main() {
  float fleck=texture2D(snow,grainUV).r-.51;
  gl_FragColor=vec4(tint*(1.+fleck*.075*grainWeight),1.);
}`;
const TREE_VS = `
attribute vec3 pos;attribute vec2 uv;
uniform vec3 offset,eye;uniform vec4 turn;uniform vec2 pitch;
varying vec2 tex;varying float haze;
void main(){
  vec3 p=pos+offset-eye;float side=p.x*turn.x-p.z*turn.y;float f=p.z*turn.x+p.x*turn.y;
  float up=p.y*pitch.x+f*pitch.y;float depth=f*pitch.x-p.y*pitch.y;
  gl_Position=vec4(side*turn.z,up*turn.w,depth*1.0017-.52,depth);
  tex=uv;haze=smoothstep(40.,240.,depth)*.88;
}`;
const TREE_FS = `
precision mediump float;uniform sampler2D atlas;varying vec2 tex;varying float haze;
void main(){vec4 p=texture2D(atlas,tex);if(p.a<.32)discard;gl_FragColor=vec4(mix(p.rgb,vec3(.72,.82,.85),haze),1.);}
`;
const treeWidth = [0.59, 0.69, 0.62];
function snowTexture(gl) {
  const n = 64,
    pixels = new Uint8Array(n * n);
  let seed = 21413;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const ridge = Math.sin(
        ((x + 3 * y) * Math.PI) / 16 + 0.7 * Math.sin((x * Math.PI) / 16),
      );
      pixels[y * n + x] = Math.round(
        131 + ridge * 39 + (seed / 4294967296 - 0.5) * 110,
      );
    }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.LUMINANCE,
    n,
    n,
    0,
    gl.LUMINANCE,
    gl.UNSIGNED_BYTE,
    pixels,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  return texture;
}
function program(gl, vs = VS, fs = FS) {
  const compile = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram(),
    v = compile(gl.VERTEX_SHADER, vs),
    f = compile(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(p));
  return p;
}
export class MountainView {
  constructor(stage, world, invalidate) {
    this.stage = stage;
    this.world = world;
    this.slots = Array.from({ length: 9 }, () => ({}));
    this.player = { data: skierMesh() };
    this.tracks = {};
    this.lastTrail = -Infinity;
    this.bg = document.createElement("canvas");
    this.layer = document.createElement("canvas");
    for (const el of [this.bg, this.layer]) {
      el.setAttribute("aria-hidden", "true");
      stage.insertBefore(el, stage.querySelector("#screen"));
    }
    // Leave the HUD canvas above both the scenery and depth-tested geometry.
    this.bg.style.zIndex = "0";
    this.layer.style.zIndex = "0";
    this.gl = this.layer.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: true,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    this.pixelBudget = 1.35;
    if (this.gl) {
      const gl = this.gl,
        info = gl.getExtension("WEBGL_debug_renderer_info");
      // Software GPUs are often fill-rate limited. The backdrop and HUD keep their native resolution.
      if (
        info &&
        /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
          gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        )
      )
        this.pixelBudget = 0.54;
      this.prog = program(gl);
      gl.useProgram(this.prog);
      this.u = {};
      for (const name of [
        "eye",
        "turn",
        "offset",
        "lean",
        "ground",
        "pitch",
        "tilePhase",
      ])
        this.u[name] = gl.getUniformLocation(this.prog, name);
      this.pos = gl.getAttribLocation(this.prog, "pos");
      this.color = gl.getAttribLocation(this.prog, "color");
      gl.enableVertexAttribArray(this.pos);
      gl.enableVertexAttribArray(this.color);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      this.texture = snowTexture(gl);
    }
    this.sky = new Image();
    this.sky.decoding = "async";
    this.sky.onload = () => {
      if (this.bg.isConnected) {
        this.resize();
        invalidate();
      }
    };
    this.sky.src = new URL(
      "../../assets/scenes/alps.webp",
      import.meta.url,
    ).href;
    this.forest = new Image();
    this.forest.decoding = "async";
    this.forest.onload = () => {
      if (!this.layer.isConnected) return;
      if (this.gl && !this.lost) {
        const gl = this.gl;
        this.treeProg = program(gl, TREE_VS, TREE_FS);
        this.tu = {};
        for (const n of ["eye", "turn", "offset", "pitch"])
          this.tu[n] = gl.getUniformLocation(this.treeProg, n);
        this.tp = gl.getAttribLocation(this.treeProg, "pos");
        this.uv = gl.getAttribLocation(this.treeProg, "uv");
        this.atlas = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.atlas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.forest,
        );
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(
          gl.TEXTURE_2D,
          gl.TEXTURE_MIN_FILTER,
          gl.LINEAR_MIPMAP_LINEAR,
        );
      }
      this.useForest = true;
      for (const slot of this.slots) slot.id = null;
      invalidate();
    };
    this.forest.src = new URL(
      "../../assets/scenes/spruce.webp",
      import.meta.url,
    ).href;
    this.onLost = (ev) => {
      ev.preventDefault();
      this.lost = true;
      for (const slot of this.slots) slot.id = null;
    };
    this.layer.addEventListener("webglcontextlost", this.onLost);
    this.resize();
  }
  resize() {
    const w = Math.min(
        1350,
        Math.max(
          500,
          this.stage.clientWidth * Math.min(1.35, devicePixelRatio || 1),
        ),
      ),
      h = (w * 510) / 900;
    this.bg.width = Math.round(w);
    this.bg.height = Math.round(h);
    this.layer.width = Math.round(
      Math.min(w, Math.max(410, this.stage.clientWidth * this.pixelBudget)),
    );
    this.layer.height = Math.round((this.layer.width * 510) / 900);
    const bc = this.bg.getContext("2d");
    panorama(bc, this.bg.width, this.bg.height);
    if (this.sky?.naturalWidth) {
      bc.drawImage(this.sky, 0, 0, this.bg.width, this.bg.height * 0.8);
    }
    this.gl?.viewport(0, 0, this.layer.width, this.layer.height);
  }
  prepare(slot, data) {
    slot.data = data;
    if (this.gl && !this.lost) {
      const gl = this.gl;
      slot.buffer ??= gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, slot.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    }
  }
  treeSlot(slot, id) {
    const z0 = id * TILE,
      w = this.world,
      base = elevation(0, z0, w.seed),
      data = [];
    slot.trees = w.objects.filter(
      (o) => o.type === "pine" && o.z >= z0 && o.z < z0 + TILE,
    );
    if (!this.gl || this.lost) return;
    for (const o of slot.trees) {
      const v = o.variant % 3,
        x = o.x,
        y = elevation(x, o.z, w.seed) - base - 0.09,
        z = o.z - z0,
        h = o.size,
        r = (h * treeWidth[v]) / 2;
      const u = v / 4,
        t = (v + 1) / 4,
        a = [x - r, y, z, u, 0],
        b = [x + r, y, z, t, 0],
        c = [x + r, y + h, z, t, 1],
        d = [x - r, y + h, z, u, 1];
      data.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    slot.foliage ??= {};
    this.prepare(slot.foliage, new Float32Array(data));
  }
  draw(c) {
    const w = this.world,
      d = w.distance,
      seed = w.seed,
      base = elevation(0, d, seed),
      camX = w.x * 0.84 + courseCenter(d, seed) * 0.16;
    const surface = elevation(w.x, d, seed);
    const eye = [
      camX,
      Math.max(surface + 5.6, elevation(camX, d - 10.2, seed) + 1.9) - base,
      -10.2,
    ];
    const ahead = elevation(
      w.x * 0.65 + courseCenter(d + 18, seed) * 0.35,
      d + 18,
      seed,
    );
    const pitch = clamp(
      0.15 + 0.61 * Math.atan2(surface - ahead, 18),
      0.13,
      0.54,
    );
    const yaw = w.lean * 0.063,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    this.pc = Math.cos(pitch);
    this.ps = Math.sin(pitch);
    this.bg.style.transform =
      "translate(" +
      (-yaw * 18).toFixed(2) +
      "%, " +
      (-16 * (pitch - 0.31)).toFixed(2) +
      "%) scale(1.10)";
    const gl = this.lost ? null : this.gl,
      objects = [];
    for (
      let id = Math.floor(d / TILE) - 1;
      id <= Math.floor(d / TILE) + 7;
      id++
    ) {
      const slot = this.slots[((id % 9) + 9) % 9];
      if (slot.id !== id) {
        slot.id = id;
        this.prepare(slot, tileMesh(id, w, !gl, this.useForest));
        if (this.useForest) this.treeSlot(slot, id);
      }
      objects.push([
        slot,
        [0, elevation(0, id * TILE, seed) - base, id * TILE - d],
        0,
      ]);
    }
    if (this.lastTrail !== w.lastMark) {
      this.lastTrail = w.lastMark;
      this.trailOrigin = d;
      const trail = new Mesh();
      for (let i = 1; i < w.trailCount; i++) {
        const prev = (w.trailHead - w.trailCount + i - 1 + 64) % 64,
          next = (prev + 1) % 64,
          a = w.trailZ[prev],
          b = w.trailZ[next];
        if (a < d - 11) continue;
        for (const side of [-1, 1]) {
          const x = w.trailX[prev] + side * 0.23,
            u = w.trailX[next] + side * 0.23,
            y = elevation(x, a, seed) - base + 0.045,
            v = elevation(u, b, seed) - base + 0.045;
          trail.quad(
            [x - 0.045, y, a - d],
            [x + 0.045, y, a - d],
            [u + 0.045, v, b - d],
            [u - 0.045, v, b - d],
            "#9bb6bc",
          );
        }
      }
      this.prepare(this.tracks, trail.packed());
    }
    objects.push([
      this.tracks,
      [0, elevation(0, this.trailOrigin, seed) - base, this.trailOrigin - d],
      0,
    ]);
    if (gl && !this.player.buffer) this.prepare(this.player, this.player.data);
    objects.push([this.player, [w.x, surface - base, 0], w.lean * 0.37]);
    if (gl) {
      gl.useProgram(this.prog);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.enableVertexAttribArray(this.pos);
      gl.enableVertexAttribArray(this.color);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(this.u.eye, eye);
      gl.uniform2f(this.u.pitch, this.pc, this.ps);
      gl.uniform4f(this.u.turn, cos, sin, (1.72 * 510) / 900, 1.72);
      for (const [s, off, lean] of objects) {
        gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
        gl.vertexAttribPointer(this.pos, 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(this.color, 3, gl.FLOAT, false, 24, 12);
        gl.uniform3fv(this.u.offset, off);
        gl.uniform2f(
          this.u.ground,
          s === this.player ? w.camber : 0,
          s === this.player ? -w.grade : 0,
        );
        gl.uniform1f(this.u.tilePhase, (d + off[2]) % 256);
        gl.uniform1f(this.u.lean, lean);
        gl.drawArrays(gl.TRIANGLES, 0, s.data.length / 6);
      }
      if (this.useForest) {
        gl.useProgram(this.treeProg);
        gl.bindTexture(gl.TEXTURE_2D, this.atlas);
        gl.enableVertexAttribArray(this.tp);
        gl.enableVertexAttribArray(this.uv);
        gl.uniform3fv(this.tu.eye, eye);
        gl.uniform2f(this.tu.pitch, this.pc, this.ps);
        gl.uniform4f(this.tu.turn, cos, sin, (1.72 * 510) / 900, 1.72);
        for (const [slot, off] of objects) {
          if (!slot.foliage?.data.length) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, slot.foliage.buffer);
          gl.vertexAttribPointer(this.tp, 3, gl.FLOAT, false, 20, 0);
          gl.vertexAttribPointer(this.uv, 2, gl.FLOAT, false, 20, 12);
          gl.uniform3fv(this.tu.offset, off);
          gl.drawArrays(gl.TRIANGLES, 0, slot.foliage.data.length / 5);
        }
      }
    } else this.software(c, objects, eye, cos, sin);
    const force = Math.min(1, Math.abs(w.lean) * 1.35 + (w.braking ? 0.5 : 0));
    if (force > 0.12 && w.speed > 3) {
      for (let i = 0; i < 22; i++) {
        const t = (w.time * 1.55 + i * 0.618) % 1,
          side = w.lean > 0 ? -1 : 1;
        const wx = w.x + side * (0.2 + t * force * (0.8 + (i % 4) * 0.14)),
          wz = d - 0.4 - t * (1.8 + (i % 3) * 0.4);
        const dy =
          elevation(wx, wz, seed) -
          base -
          eye[1] +
          Math.sin(t * Math.PI) * force * 0.6;
        const dx = wx - eye[0],
          dz = wz - d - eye[2],
          f = dz * cos + dx * sin,
          depth = f * this.pc - dy * this.ps;
        c.fillStyle = "rgba(255,255,248," + (1 - t) * force * 0.88 + ")";
        c.beginPath();
        c.arc(
          450 + (438 * (dx * cos - dz * sin)) / depth,
          255 - (438 * (dy * this.pc + f * this.ps)) / depth,
          1 + t * 2.8,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  }
  software(c, objects, eye, cos, sin) {
    // Portable fallback projects the same 3D meshes; far sections are fog-culled.
    const faces = [];
    for (const [s, off, lean] of objects) {
      if (off[2] > 145) continue;
      const a = s.data;
      for (let i = 0; i < a.length; i += 18) {
        const pts = [];
        let depth = 0;
        for (let j = i; j < i + 18; j += 6) {
          const x = a[j] + a[j + 1] * lean + off[0] - eye[0],
            y =
              a[j + 1] +
              (s === this.player
                ? a[j] * this.world.camber - a[j + 2] * this.world.grade
                : 0) +
              off[1] -
              eye[1],
            z = a[j + 2] + off[2] - eye[2],
            f = z * cos + x * sin,
            cz = f * this.pc - y * this.ps;
          if (cz < 0.3) break;
          pts.push(
            450 + (438 * (x * cos - z * sin)) / cz,
            255 - (438 * (y * this.pc + f * this.ps)) / cz,
          );
          depth += cz;
        }
        if (
          pts.length !== 6 ||
          Math.max(pts[0], pts[2], pts[4]) < 0 ||
          Math.min(pts[0], pts[2], pts[4]) > 900 ||
          Math.min(pts[1], pts[3], pts[5]) > 510
        )
          continue;
        const fog = Math.min(0.67, Math.max(0, (depth / 3 - 45) / 200));
        const rgb = [0, 1, 2].map((k) =>
          Math.min(
            255,
            Math.round(
              255 *
                (((a[i + 3 + k] + a[i + 9 + k] + a[i + 15 + k]) / 3) *
                  (1 - fog) +
                  [0.72, 0.83, 0.84][k] * fog),
            ),
          ),
        );
        if (s === this.player) depth -= 8;
        else if (s === this.tracks) depth -= 5;
        // Overlap sub-pixel edges in the painter fallback to eliminate antialias seams.
        const cx = (pts[0] + pts[2] + pts[4]) / 3,
          cy = (pts[1] + pts[3] + pts[5]) / 3;
        for (let j = 0; j < 6; j += 2) {
          const dx = pts[j] - cx,
            dy = pts[j + 1] - cy,
            n = Math.hypot(dx, dy) || 1;
          pts[j] += (dx / n) * 0.65;
          pts[j + 1] += (dy / n) * 0.65;
        }
        faces.push([depth, pts, "rgb(" + rgb.join(",") + ")"]);
      }
    }
    if (this.useForest)
      for (const [slot] of objects) {
        for (const o of slot.trees || []) {
          const w = this.world,
            x = o.x - eye[0],
            y =
              elevation(o.x, o.z, w.seed) -
              elevation(0, w.distance, w.seed) -
              eye[1],
            z = o.z - w.distance - eye[2],
            f = z * cos + x * sin,
            depth = f * this.pc - y * this.ps;
          if (depth < 0.5 || depth > 145) continue;
          const h = (438 * o.size) / depth,
            width = h * treeWidth[o.variant % 3],
            cx = 450 + (438 * (x * cos - z * sin)) / depth,
            cy = 255 - (438 * (y * this.pc + f * this.ps)) / depth;
          if (cx + width < 0 || cx - width > 900) continue;
          faces.push([
            depth * 3,
            null,
            [
              (o.variant % 3) * 256,
              0,
              256,
              512,
              cx - width / 2,
              cy - h,
              width,
              h,
            ],
          ]);
        }
      }
    faces.sort((a, b) => b[0] - a[0]);
    for (const [, p, color] of faces) {
      if (!p) {
        c.drawImage(this.forest, ...color);
        continue;
      }
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(p[2], p[3]);
      c.lineTo(p[4], p[5]);
      c.fill();
    }
  }
  dispose() {
    this.layer.removeEventListener("webglcontextlost", this.onLost);
    if (this.gl) {
      for (const s of [...this.slots, this.player, this.tracks]) {
        if (s.buffer) this.gl.deleteBuffer(s.buffer);
        if (s.foliage?.buffer) this.gl.deleteBuffer(s.foliage.buffer);
      }
      if (this.atlas) this.gl.deleteTexture(this.atlas);
      if (this.treeProg) this.gl.deleteProgram(this.treeProg);
      this.gl.deleteTexture(this.texture);
      this.gl.deleteProgram(this.prog);
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    this.layer.remove();
    this.bg.remove();
  }
}
