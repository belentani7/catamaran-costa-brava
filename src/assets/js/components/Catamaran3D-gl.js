/* ==========================================================================
   Catamaran3D â€” visor 3D procedural del catamarÃ¡n (WebGL2, sin dependencias)
   --------------------------------------------------------------------------
   Por quÃ© WebGL a mano y no three.js: el presupuesto de JS propio del proyecto
   es < 300 KB en primera carga y el objetivo es GPU integrada Intel UHD 620.
   three.js aÃ±adirÃ­a ~150 KB gz para una sola escena estÃ¡tica.

   Reglas de rendimiento (AGENTS.md Â§7):
   - devicePixelRatio limitado a 2
   - un Ãºnico requestAnimationFrame
   - pausa con visibilitychange y fuera de viewport
   - prefers-reduced-motion: fotograma fijo, sin bucle
   ========================================================================== */

const SKY_TOP = [0.13, 0.32, 0.46];
const SKY_HORIZON = [0.72, 0.83, 0.87];
const FOG = [0.70, 0.81, 0.85];
const SUN_DIR = [0.42, 0.62, 0.36];

/* ---------- Ãlgebra mÃ­nima (column-major, como WebGL ---------- */

function perspective(fovyRad, aspect, near, far) {
  const f = 1 / Math.tan(fovyRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function normalize3(v) {
  const L = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / L, v[1] / L, v[2] / L];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function lookAt(eye, center, up) {
  const z = normalize3([eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]]);
  const x = normalize3(cross3(up, z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
  ]);
}

function multiply4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

/* ---------- CompilaciÃ³n de programas ---------- */

function compile(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`[Catamaran3D] shader: ${info}`);
  }
  return sh;
}

function program(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`[Catamaran3D] link: ${info}`);
  }
  return p;
}

/* ---------- Shaders ---------- */

const SKY_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTop;
uniform vec3 uHorizon;
out vec4 outColor;
void main() {
  float t = pow(clamp(vUv.y, 0.0, 1.0), 0.85);
  vec3 col = mix(uHorizon, uTop, t);
  // Bruma cÃ¡lida pegada al horizonte: da profundidad sin coste de niebla volumÃ©trica
  col += vec3(0.10, 0.075, 0.045) * pow(1.0 - t, 6.0);
  outColor = vec4(col, 1.0);
}`;

const BOAT_VS = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec3 aColor;
uniform mat4 uViewProj;
uniform vec3 uBob;
out vec3 vNormal;
out vec3 vColor;
out vec3 vWorld;
void main() {
  vec3 world = aPos + uBob;
  vNormal = aNormal;
  vColor = aColor;
  vWorld = world;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

const BOAT_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vColor;
in vec3 vWorld;
uniform vec3 uSun;
uniform vec3 uEye;
uniform vec3 uFog;
out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal);
  vec3 l = normalize(uSun);
  vec3 v = normalize(uEye - vWorld);

  // IluminaciÃ³n envolvente: las velas son tela translÃºcida y no deben
  // hundirse en negro cuando su normal apunta a sotavento
  float diff = max(dot(n, l), 0.0);
  float wrap = max(dot(n, l) * 0.5 + 0.5, 0.0);
  float sky = 0.5 + 0.5 * n.y;
  vec3 ambient = mix(vec3(0.20, 0.26, 0.30), vec3(0.50, 0.59, 0.66), sky);

  // Especular ancho: gelcoat de casco y cubierta de teca
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 48.0);

  // Fresnel: los cantos de cubierta recortan contra el mar
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);

  vec3 col = vColor * (ambient + diff * vec3(1.02, 0.99, 0.92) * 0.85 + wrap * 0.22);
  col += vec3(0.62, 0.71, 0.75) * fres * 0.22;
  col += vec3(1.0, 0.97, 0.90) * spec * 0.55;

  float d = length(uEye - vWorld);
  col = mix(col, uFog, clamp((d - 34.0) / 46.0, 0.0, 1.0));
  outColor = vec4(col, 1.0);
}`;

const SEA_VS = `#version 300 es
in vec2 aXZ;
uniform mat4 uViewProj;
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out float vHeight;
out float vSlope;

// Ola de Gerstner acumulada. Sin arrays const: el driver integrado evita
// indexaciÃ³n dinÃ¡mica de arrays uniformes/const.
void gerstner(vec2 xz, vec2 dir, float len, float amp, float steep, float t,
              inout vec3 p, inout vec3 tangent, inout vec3 binormal) {
  vec2 d = normalize(dir);
  float k = 6.2831853 / len;
  float c = sqrt(9.81 / k);
  float f = k * (dot(d, xz) - c * t);
  float q = steep / (k * amp * 3.0);

  p.x += q * amp * d.x * cos(f);
  p.z += q * amp * d.y * cos(f);
  p.y += amp * sin(f);

  float wa = k * amp;
  tangent += vec3(-q * d.x * d.x * wa * sin(f), d.x * wa * cos(f), -q * d.x * d.y * wa * sin(f));
  binormal += vec3(-q * d.x * d.y * wa * sin(f), d.y * wa * cos(f), -q * d.y * d.y * wa * sin(f));
}

void main() {
  vec3 p = vec3(aXZ.x, 0.0, aXZ.y);
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);

  // Mar de costa con viento de traviesa: tres trenes, no ocÃ©ano abierto
  gerstner(aXZ, vec2(1.0, 0.35), 17.0, 0.30, 0.60, uTime, p, tangent, binormal);
  gerstner(aXZ, vec2(-0.62, 1.0), 9.5, 0.16, 0.55, uTime, p, tangent, binormal);
  gerstner(aXZ, vec2(0.24, -1.0), 5.25, 0.075, 0.50, uTime, p, tangent, binormal);

  vec3 normal = normalize(cross(binormal, tangent));

  // AtenuaciÃ³n cerca del casco: el agua no debe atravesar las obras vivas
  float fade = smoothstep(3.0, 11.0, length(aXZ));
  p.y *= mix(0.28, 1.0, fade);

  vWorld = p;
  vNormal = normal;
  vHeight = p.y;
  // Pendiente: la espuma solo nace donde la ola rompe, no en el mar plano
  vSlope = clamp(length(normal.xz) * 1.9, 0.0, 1.0);
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const SEA_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in float vHeight;
in float vSlope;
uniform vec3 uSun;
uniform vec3 uEye;
uniform vec3 uFog;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform float uTime;
out vec4 outColor;

// Semiejes del casco en XZ: definen la sombra proyectada y el collar de espuma
const vec2 HULL_HALF = vec2(3.5, 6.0);

// Distancia a un rectÃ¡ngulo redondeado: es la forma real de la huella en el
// agua, no una elipse, y evita que el collar se vaya fuera del casco
float rectDist(vec2 p, vec2 half_) {
  vec2 q = abs(p) - half_;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

// Ruido de valor barato (sin texturas): dos octavas de hash bastan para
// romper el reflejo y la espuma sin coste apreciable en GPU integrada
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 l = normalize(uSun);
  vec3 v = normalize(uEye - vWorld);

  float heightT = clamp(vHeight * 1.6 + 0.42, 0.0, 1.0);
  vec3 water = mix(uDeep, uShallow, heightT * heightT);

  float diff = max(dot(n, l), 0.0);
  vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.0);
  float spec = pow(nh, 220.0);
  float glint = pow(nh, 18.0) * 0.10;

  float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 skyReflect = mix(vec3(0.17, 0.26, 0.31), vec3(0.62, 0.74, 0.78), fres);

  vec3 col = water * (0.42 + diff * 0.72);
  col = mix(col, skyReflect, fres * 0.55);

  // Sendero de sol: el reflejo se rompe en chispas con el oleaje
  float sparkle = pow(noise2(vWorld.xz * 6.5 + vec2(uTime * 0.32, -uTime * 0.21)), 3.0);
  col += vec3(1.0, 0.97, 0.88) * (spec * 1.25 + glint + sparkle * spec * 3.4);

  // Sombra del casco en el agua, desplazada en contra del sol
  vec2 sunXZ = normalize(l.xz + vec2(1e-4, 0.0));
  float shadowDist = rectDist(vWorld.xz - sunXZ * 1.9, HULL_HALF + vec2(0.2, 0.2));
  float shadow = 1.0 - smoothstep(-0.2, 1.6, shadowDist);
  col *= mix(1.0, 0.60, shadow * 0.92);

  // Espuma: cresta que rompe + collar alrededor de las obras vivas
  float crest = smoothstep(0.20, 0.44, vHeight) * smoothstep(0.34, 0.86, vSlope);
  crest *= smoothstep(0.36, 0.76, noise2(vWorld.xz * 2.2 + vec2(uTime * 0.6, uTime * 0.4)));

  float hullDist = rectDist(vWorld.xz, HULL_HALF + vec2(0.15, 0.1));
  float collar = exp(-pow((hullDist - 0.30) / 0.42, 2.0));
  collar *= 0.40 + 0.60 * noise2(vWorld.xz * 3.4 + vec2(uTime * 0.9, 0.0));

  // Ola de proa: la espuma aprieta en el tercio delantero
  float bow = exp(-pow((vWorld.z + HULL_HALF.y + 0.3) / 1.7, 2.0)) * exp(-pow(vWorld.x / 3.2, 2.0));

  float foam = clamp(crest * 0.85 + collar * 0.9 + bow * 0.55, 0.0, 1.0);
  col = mix(col, vec3(0.93, 0.96, 0.97), foam * 0.72);

  float d = length(uEye - vWorld);
  col = mix(col, uFog, clamp((d - 46.0) / 74.0, 0.0, 1.0));
  outColor = vec4(col, 1.0);
}`;

export { perspective, lookAt, multiply4, normalize3, cross3, dot3, program, SKY_TOP, SKY_HORIZON, FOG, SUN_DIR, SKY_VS, SKY_FS, BOAT_VS, BOAT_FS, SEA_VS, SEA_FS };
