// A foldable phone that opens: two panes of glass with a real curve between them, no seam.
// The picture stays flat behind the glass, so it is sharp at the hinge and blurred at the far edge.
// MIT licence. Idea and easing exponents from Mac Duo by Makito (Apache 2.0): https://github.com/sumimakito/Mac-Duo
const CORE = `
// units: points of the closed phone. x from the hinge, y down, z towards the viewer.
const float BW = 484.0;  // one half of the phone: width, height, thickness
const float BH = 692.0;
const float TH = 20.0;

float box(vec2 q, vec2 a, vec2 b, float rIn, float rOut) {
  vec2 h = 0.5 * (b - a), p = q - 0.5 * (a + b);
  float r = p.x > 0.0 ? rOut : rIn;
  vec2 k = abs(p) - h + r;
  return min(max(k.x, k.y), 0.0) + length(max(k, vec2(0.0))) - r;
}
float body(vec2 q) { return box(q, vec2(0.0, -346.0), vec2(484.0, 346.0), 1.5, 79.0); }
float inner(vec2 q) { return box(q, vec2(-90.0, -334.5), vec2(475.5, 334.5), 1.0, 70.0); }
float outer(vec2 q) { return box(q, vec2(9.0, -339.0), vec2(475.0, 339.0), 5.0, 70.0); }
vec2 slope(vec2 q) { return normalize(vec2(body(q + vec2(0.7, 0.0)) - body(q - vec2(0.7, 0.0)), body(q + vec2(0.0, 0.7)) - body(q - vec2(0.0, 0.7))) + vec2(1e-5)); }

// ray against one half: 1 = top face, 2 = bottom face, 3 = side wall, 0 = nothing
float trace(vec3 o, vec3 d, float w0, float w1, out vec2 q, out float w, out float t, out float edge) {
  float dz = abs(d.z) < 0.0001 ? (d.z < 0.0 ? -0.0001 : 0.0001) : d.z;
  float ta = ((dz < 0.0 ? w1 : w0) - o.z) / dz, tb = ((dz < 0.0 ? w0 : w1) - o.z) / dz;
  vec2 oc = o.xy - vec2(242.0, 0.0);
  float A = max(dot(d.xy, d.xy), 1e-7), B = dot(oc, d.xy), D = B * B - A * (dot(oc, oc) - 186000.0);
  q = vec2(0.0); w = 0.0; t = 0.0; edge = 1000.0;
  if (D <= 0.0) return 0.0;
  float t1 = (-B - sqrt(D)) / A, t2 = (-B + sqrt(D)) / A;
  bool onFace = ta >= t1;
  t = max(ta, t1); tb = min(tb, t2);
  if (tb < t || tb < 0.0) return 0.0;
  q = o.xy + d.xy * t; w = o.z + d.z * t;
  float s = body(q); edge = s;
  if (onFace && s < 0.02) return dz < 0.0 ? 1.0 : 2.0; // 0.02: a pixel exactly on the hinge belongs to both halves
  float L = sqrt(A), near = s;
  for (int i = 0; i < 26; i++) {
    t += max(s, 0.2) / L;
    if (t > tb) break;
    q = o.xy + d.xy * t; s = body(q); near = min(near, s);
    if (s < 0.12) { w = o.z + d.z * t; edge = -1.0; return 3.0; }
  }
  edge = near; w = o.z + d.z * min(t, tb);
  return 0.0;
}
`;

const MAIN = `
uniform vec2 uRes; uniform float uUnit;      // pixels per point
uniform float uAlpha, uPsi, uD;              // lid and base angles (radians), eye distance
uniform vec2 uHinge, uTurn, uPivot;          // hinge (x, z); phone rotation (yaw, pitch); its centre (x, z)
uniform float uSoftIn, uSoftBase, uSoftOut;  // blur at the edge opposite the hinge: 0 to 1
uniform float uBlur, uDim, uFrost, uFog, uRec, uWake, uZoom, uGlare, uNight, uOuterOn;
uniform vec4 uArc; uniform vec3 uBow;         // the crease: centre (x, z), radius, half width; opening direction (x, z), half angle
uniform float uKey;                          // key light, from the left
uniform sampler2D uClosed, uOpen;
out vec4 frag;

vec3 SAMPLE(sampler2D t, vec2 uv, float radius, float texPerPt) {
  // 20 taps in a disc, on an already reduced mip level: close to a gaussian, without blocks
  float px = radius * texPerPt, sharp = max(log2(texPerPt / uUnit) - 0.4, 0.0);
  if (px < 0.6) return textureLod(t, clamp(uv, vec2(0.001), vec2(0.999)), sharp).rgb;
  float lod = max(log2(px * 0.42), sharp);
  vec2 s = vec2(radius * texPerPt) / vec2(textureSize(t, 0));
  vec3 c = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 20; i++) {
    float k = (float(i) + 0.5) / 20.0, a = float(i) * 2.39996323, r = sqrt(k);
    float g = exp(-1.6 * k);
    c += g * textureLod(t, clamp(uv + r * s * vec2(cos(a), sin(a)), vec2(0.002), vec2(0.998)), lod).rgb; w += g;
  }
  return c / w;
}

vec3 turn(vec3 v) { // world space to phone space
  float c = cos(uTurn.y), s = sin(uTurn.y);
  v = vec3(v.x, v.y * c + v.z * s, v.z * c - v.y * s);
  c = cos(uTurn.x); s = sin(uTurn.x);
  return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}

// frosted glass: a little more colour, a light veil, and less light towards the far edge
vec3 frost(vec3 rgb, float soft, float far) {
  float l = dot(rgb, vec3(0.30, 0.59, 0.11)), k = clamp(soft * mix(0.25, 1.0, smoothstep(0.0, 0.7, far)), 0.0, 1.0);
  rgb = max(mix(vec3(l), rgb, 1.0 + 0.35 * k), 0.0);
  rgb = mix(rgb, mix(vec3(1.0, 0.985, 0.965), vec3(0.20, 0.16, 0.14), uNight), uFrost * k);
  return rgb * (1.0 - uDim * k);
}

// the room, reflected in the glass: a narrow soft window and a thin line. r is in world space.
float window(vec3 r) {
  float a = (r.x + 0.60 - 0.45 * r.y) / 0.085, b = (r.x + 0.44 - 0.45 * r.y) / 0.022, c = (r.x - 0.72 + 0.35 * r.y) / 0.12;
  return exp(-a * a) + 0.5 * exp(-b * b) + 0.6 * exp(-c * c);
}

vec3 metal(vec2 g, float bend, vec3 u, vec3 n, vec3 X, vec3 Y, vec3 Z, vec3 dir) {
  vec3 N = normalize(u * g.x + vec3(0.0, g.y, 0.0) + n * bend * 0.95);
  vec3 V = vec3(dot(N, X), dot(N, Y), dot(N, Z)), R = reflect(dir, N); R = vec3(dot(R, X), dot(R, Y), dot(R, Z));
  float l = 0.5 + 0.5 * dot(V, normalize(vec3(-0.35, -0.75, 0.55)));
  float band = smoothstep(0.15, 0.55, -R.y) * 0.5 + 0.55 * exp(-pow((R.x + 0.35) / 0.22, 2.0)) + 0.35 * exp(-pow((R.x - 0.65) / 0.16, 2.0));
  vec3 day = mix(vec3(0.34, 0.305, 0.27), vec3(0.83, 0.78, 0.72), l) + band * 0.17;
  vec3 night = mix(vec3(0.21, 0.185, 0.165), vec3(0.66, 0.585, 0.52), l) + band * 0.20;
  return mix(day, night, uNight);
}

// Inner screen. Both halves and the crease read it the same way, so nothing breaks at the fold.
// at.x: signed distance to the hinge (right +, left -). nx: the glass faces right (+) or left (-).
vec3 screen(vec2 at, vec3 o, vec3 d, float nx) {
  float far = clamp(abs(at.x) / BW, 0.0, 1.0), grow = 0.06 + 0.94 * pow(far, 1.3);
  float soft = mix(0.5 * (uSoftBase + uSoftIn), at.x > 0.0 ? uSoftBase : uSoftIn, smoothstep(0.0, 120.0, abs(at.x)));
  vec3 p = o + d * ((uHinge.y - o.z) / d.z);
  vec2 pic = mix(at, vec2(p.x - uHinge.x, p.y), uRec) * uZoom, uv = vec2(475.5 + pic.x, 334.5 + pic.y) / vec2(951.0, 669.0);
  vec3 c = frost(SAMPLE(uOpen, uv, uBlur * (soft * grow + uFog), TEXO), soft + uFog, far) * uWake;
  if (at.x > 0.0) c *= mix(smoothstep(-0.35, 1.0, far) * 0.75, 1.0, smoothstep(0.0, 1.0, clamp((uAlpha - 0.15) / 1.75, 0.0, 1.0)));
  return c * (1.0 - uKey * nx);
}

// the crease: the inside of a cylinder, tangent to both halves
vec4 fold(vec3 o, vec3 d, vec3 dir, vec3 X, vec3 Y, vec3 Z, out float t) {
  t = 1000000.0;
  vec2 e = o.xz - uArc.xy; float A = dot(d.xz, d.xz), B = dot(e, d.xz), D = B * B - A * (dot(e, e) - uArc.z * uArc.z);
  if (uArc.z < 1.0 || D <= 0.0) return vec4(0.0);
  float h = (sqrt(D) - B) / A; vec3 p = o + d * h; vec2 r = (p.xz - uArc.xy) / uArc.z;
  float turnBy = atan(dot(r, vec2(uBow.y, -uBow.x)), -dot(r, uBow.xy));
  if (abs(turnBy) > uBow.z || abs(p.y) > 350.0) return vec4(0.0);
  t = h; float aa = 0.75 * h / uUnit, y = abs(p.y);
  vec3 c = mix(screen(vec2(uArc.w * turnBy / uBow.z, p.y), o, d, -r.x * X.x - r.y * X.z), vec3(0.028), smoothstep(-aa, aa, y - 334.5));
  vec3 edge = metal(vec2(0.0, sign(p.y)), 1.0, vec3(0.0), vec3(-r.x, 0.0, -r.y), X, Y, Z, dir);
  return vec4(mix(c, edge, smoothstep(-2.6 - aa, -2.6 + aa, y - 346.0)), 1.0) * (1.0 - smoothstep(-aa, aa, y - 346.0));
}

// lid: 0 = base, 1 = lid. kind: 1 = inner screen, 2 = anything else, -1 = the ray grazes the hinge, 0 = nothing.
vec4 side(float lid, vec3 o, vec3 d, vec3 dir, vec3 H, vec3 X, vec3 Y, vec3 Z, out float t, out float kind) {
  float a = lid < 0.5 ? uPsi : uAlpha, w0 = lid < 0.5 ? -TH : 0.0, w1 = w0 + TH;
  vec3 u = vec3(cos(a), 0.0, sin(a)), n = vec3(-sin(a), 0.0, cos(a));
  vec3 lo = vec3(dot(o - H, u), o.y, dot(o - H, n)), ld = vec3(dot(d, u), d.y, dot(d, n));
  vec2 q; float w, edge, part = trace(lo, ld, w0, w1, q, w, t, edge);
  kind = 0.0;
  if (part < 0.5 && edge > 40.0) { t = 1000000.0; return vec4(0.0); }
  float dn = max(abs(ld.z) / length(d), 0.06), aa = 0.75 * t / uUnit;
  vec2 g = slope(q); float along = dot(g, normalize(ld.xy + vec2(0.000001)));
  aa *= sqrt(1.0 + along * along * (1.0 / (dn * dn) - 1.0));
  float bend = clamp((w - 0.5 * (w0 + w1)) / (0.5 * TH), -1.0, 1.0);
  vec3 rgb = metal(g, bend * bend * bend, u, n, X, Y, Z, dir);
  if (part < 0.5) { kind = g.x < -0.5 ? -1.0 : 2.0; return vec4(rgb, 1.0) * (1.0 - smoothstep(-aa, aa, edge)); }
  kind = 2.0;
  if (part > 2.5) return vec4(rgb, 1.0);

  vec3 N = part < 1.5 ? n : -n, R = reflect(dir, N); R = vec3(dot(R, X), dot(R, Y), dot(R, Z));
  vec3 V = vec3(dot(N, X), dot(N, Y), dot(N, Z)), face;
  float far = clamp(q.x / BW, 0.0, 1.0), grow = 0.06 + 0.94 * pow(far, 1.3), back = 0.0;
  if (lid < 0.5 && part > 1.5) { face = mix(vec3(0.80, 0.755, 0.70), vec3(0.235, 0.20, 0.175), uNight) * (0.86 + 0.14 * V.z); back = 1.0; }
  else if (lid > 0.5 && part < 1.5) { // outer screen
    float cov = 1.0 - smoothstep(-aa, aa, outer(q));
    vec3 p = o + d * ((H.z + TH - o.z) / d.z) - H; vec2 pic = mix(q, p.xy, uRec);
    vec3 c = vec3(0.03) + (0.07 + 0.05 * uNight) * smoothstep(0.7, -0.7, R.y + 0.35 * R.x) + 0.20 * window(R); // off: it reflects the room
    if (uOuterOn > 0.0 && cov > 0.0) {
      vec2 uv = vec2(pic.x - 9.0, 339.0 + pic.y) / vec2(466.0, 678.0);
      vec3 lit = frost(SAMPLE(uClosed, uv, uBlur * (uSoftOut * grow + uFog), TEXC), uSoftOut + uFog, far) * (1.0 - uKey * V.x) + uGlare * window(R) * 0.10;
      c = mix(c, lit, uOuterOn);
    }
    face = mix(vec3(0.028), c, cov);
  } else { // inner screen
    kind = 1.0; if (g.x < -0.5) edge = -100.0; // the screen goes on past the hinge
    face = mix(vec3(0.028), screen(vec2(lid < 0.5 ? q.x : -q.x, q.y), o, d, V.x), 1.0 - smoothstep(-aa, aa, inner(q)));
  }
  // edge of the face: a thin metal rim, then the side wall or nothing
  float rim = smoothstep(-2.6 - aa, -2.6 + aa, edge) * (1.0 - 0.5 * back);
  return vec4(mix(face, rgb, rim), 1.0) * (along < 0.0 || edge < -50.0 ? 1.0 : 1.0 - smoothstep(-aa, aa, edge));
}

void main() {
  vec2 s = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - 0.5 * uRes) / uUnit;
  vec3 pivot = vec3(uPivot.x, 0.0, uPivot.y), H = vec3(uHinge.x, 0.0, uHinge.y);
  vec3 o = turn(vec3(0.0, 0.0, uD) - pivot) + pivot, d = turn(vec3(s, -uD)), dir = normalize(d);
  vec3 X = turn(vec3(1.0, 0.0, 0.0)), Y = turn(vec3(0.0, 1.0, 0.0)), Z = turn(vec3(0.0, 0.0, 1.0));
  float ta, tb, ka, kb;
  vec4 a = side(0.0, o, d, dir, H, X, Y, Z, ta, ka), b = side(1.0, o, d, dir, H, X, Y, Z, tb, kb);
  if (ka < 0.0 && kb > 0.5 && kb < 1.5) a = vec4(0.0);
  if (kb < 0.0 && ka > 0.5 && ka < 1.5) b = vec4(0.0);
  vec4 c = ta < tb ? a + b * (1.0 - a.a) : b + a * (1.0 - b.a); // premultiplied
  float tc; vec4 f = fold(o, d, dir, X, Y, Z, tc); // the curve sits in front of the hinge edge, behind the lid
  if (f.a > 0.0 && tc < min(a.a > 0.5 ? ta : 1000000.0, b.a > 0.5 ? tb : 1000000.0) + 0.0005) c = f + c * (1.0 - f.a);
  frag = c;
}
`;
const GLSL = CORE + MAIN.replace('TEXC', 'float(textureSize(uClosed, 0).x) / 466.0').replace('TEXO', 'float(textureSize(uOpen, 0).x) / 951.0');

// Every uniform, from the opening angle (0 closed, 180 open). lag: the angle used by the blur. Give it a small delay
// (a spring without bounce) and the icons come into focus just after the hand stops.
function pose(deg, lag = deg, { yaw = 0, pitch = 0, fog = 0, k = {} } = {}) {
  const rad = Math.PI / 180, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const K = { pitch: 7, d: 2700, blur: 118, dim: 0.16, frost: 0.22, rec: 0.85, zoom: 0.06, key: 0.115, bow: 125, ...k };
  const o = clamp(deg, 0, 180), l = clamp(lag, 0, 180);
  // the base turns towards us, then both halves land flat together, like a book opened with two hands
  const psi = (x) => ((180 - x) / 2) * smooth(0, 112, x) * rad;
  const a = o * rad + psi(o), aL = l * rad + psi(l), u = o / 180;
  const inside = Math.pow(Math.sin(clamp(Math.PI - aL, 0, Math.PI / 2)), 1.2);
  const hx = -121 * (1 + Math.cos(a)), hz = -242 * Math.sin(psi(o)) - 27 * (1 - smooth(0, 1, u));
  // the crease: an arc tangent to both halves. On real photos the light turns over ~45 points on each side
  const half = (o * rad) / 2, mid = psi(o) + half, tau = Math.min(K.bow / Math.tan(Math.max(half, 0.05)), 118), rho = tau * Math.tan(half), far = rho / Math.max(Math.sin(half), 0.01);
  const arc = o > 179.4 || o < 24 ? [0, 0, 0, 0, 0, 1, 1] : [hx + Math.cos(mid) * far, hz + Math.sin(mid) * far, rho, tau, Math.cos(mid), Math.sin(mid), Math.PI / 2 - half];
  const away = Math.max(Math.abs(((yaw + 540) % 360) - 180), Math.abs(pitch)); // how far we turned around it
  return {
    uAlpha: a, uPsi: psi(o), uTurn: [yaw * rad, (pitch + K.pitch * Math.sin(Math.PI * u)) * rad], uD: K.d, uHinge: [hx, hz], uPivot: [0, hz + 121 * (Math.sin(psi(o)) + Math.sin(a)) - 13.5 * smooth(0, 1, u)],
    uSoftIn: inside, uSoftBase: Math.max(Math.pow(Math.sin(psi(l)), 1.2), 0.85 * (1 - smooth(30, 110, l))),
    uSoftOut: Math.pow(Math.sin(clamp(aL, 0, Math.PI / 2)), 1.6),
    uBlur: K.blur, uDim: K.dim, uFrost: K.frost, uFog: fog, uRec: K.rec * (1 - smooth(14, 50, away)), uWake: 0.45 + 0.55 * smooth(12, 78, o),
    uZoom: 1 - K.zoom * (1 - smooth(40, 180, l)), uGlare: Math.max(Math.sin(Math.PI * u), smooth(1, 12, away)), uOuterOn: 1 - smooth(95, 165, o), uKey: K.key, uArc: arc.slice(0, 4), uBow: arc.slice(4),
  };
}

// textures: { name: url }. The closed screen is 466 x 678 points, the open one 951 x 669. Any resolution works.
async function createFold(canvas, textures) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n' + GLSL));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const upload = (im) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const load = async (url) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode(); return upload(im); };
  const tex = {}; await Promise.all(Object.entries(textures).map(async ([n, url]) => { tex[n] = await load(url); }));
  const where = {}, at = (n) => (where[n] ??= gl.getUniformLocation(p, n));
  return {
    // unit: canvas pixels per point of the drawn phone. fog (0 to 1) frosts the whole glass, to hide a change of picture
    draw(deg, lag, unit, { closed, open, night = false, ...view } = {}) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at('uRes'), canvas.width, canvas.height); gl.uniform1f(at('uUnit'), unit); gl.uniform1f(at('uNight'), night ? 1 : 0);
      for (const [n, v] of Object.entries(pose(deg, lag, view))) Array.isArray(v) ? gl[`uniform${v.length}fv`](at(n), v) : gl.uniform1f(at(n), v);
      [[tex[closed], 'uClosed'], [tex[open], 'uOpen']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at(n), i); });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
if (typeof module !== 'undefined') module.exports = { CORE, MAIN, pose, createFold };
