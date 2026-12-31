// Paints the game with WebGL 2. The game hands over plain numbers each frame;
// nothing in here changes the game.
//
// clouds.webp is data, not a picture: red is sunlight, green is sky light and
// blue is coverage, so one image serves both the day and the night sky.
function makeScene(canvas, {HALF, CH}) {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'high-performance'});
  if (!gl) return null;

  const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 R;                 // view size, CSS px
uniform vec3 V;                 // world to view: scale, origin x, origin y
uniform vec2 S;                 // centre of the sun, CSS px
uniform float D, T, N;          // device pixels per CSS px, seconds, night 0 to 1
uniform sampler2D sky, glow, atlas;
const float HALF = ${HALF.toFixed(1)}, CH = ${CH.toFixed(1)};
const vec2 ATLAS = vec2(2048., 1136.);
// smoothstep with its edges the wrong way round is undefined, so falling edges get their own name
float fall(float a, float b, float x) { return 1. - smoothstep(a, b, x); }
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float luma(vec3 c) { return dot(c, vec3(.30, .59, .11)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
vec2 uvOf(vec2 p) { return vec2(p.x / R.x, 1. - p.y / R.y); }
// Light on a cloud texel: t is sunlight, sky light, coverage.
vec3 cloudLight(vec3 t, float warm) {
  t.r = max(t.r - .10, 0.) * 1.12;
  vec3 day = t.r * mix(vec3(1.06, .86, .74), vec3(1.30, .92, .62), warm) + t.g * mix(vec3(.34, .50, .86), vec3(.52, .52, .72), warm * .8);
  vec3 night = t.r * mix(vec3(.40, .56, .70), vec3(.78, .86, .86), warm) + t.g * vec3(.06, .13, .25);
  vec3 c = mix(day, night, N);
  return mix(c, 1. - .2 * exp(-(c - .8) / .2), step(.8, c));          // soft shoulder, no clipping
}
vec3 horizon() { return mix(vec3(1., .86, .74), vec3(.20, .42, .52), N); }
`;

  const FULL = HEAD + `
uniform vec4 rect;              // x0, y0, x1, y1 in CSS px
out vec2 p;
void main() {
  p = mix(rect.xy, rect.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = vec4(p.x / R.x * 2. - 1., 1. - p.y / R.y * 2., 0., 1.);
}`;

  const SKY = HEAD + `
uniform float H;                // horizon, CSS px
uniform float ready;            // clouds fade in once their image is here
uniform vec4 towers[5];         // x, base y, size (negative is mirrored), which
in vec2 p; out vec4 o;
void main() {
  float unit = V.x * HALF * 2., h = clamp(p.y / H, 0., 1.2), d = length(p - S) / unit;
  vec3 day = mix(vec3(.075, .36, .72), vec3(.30, .67, .90), smoothstep(.05, .62, h));
  day = mix(day, vec3(.72, .86, .93), smoothstep(.45, 1.05, h));
  vec3 night = mix(vec3(.020, .062, .145), vec3(.045, .185, .30), smoothstep(.05, .70, h));
  night = mix(night, vec3(.16, .40, .50), smoothstep(.5, 1.1, h));
  // stars
  vec2 g = p / 26., id = floor(g); float s = hash(id);
  vec2 at = vec2(hash(id + 7.), hash(id + 13.)) * .7 + .15;
  float star = fall(.0, .055, length(g - id - at)) * smoothstep(.62, 1., s) * (.6 + .4 * sin(T * (1. + s) + s * 60.));
  night += star * (1. - smoothstep(.3, .95, h));
  // sun or moon, with its haze
  vec3 haze = vec3(1., .74, .46) * exp(-d * d * 4.2) * .72 + vec3(1., .70, .58) * exp(-d * 1.5) * .55;
  day = 1. - (1. - day) * (1. - min(haze, 1.));
  day = mix(day, vec3(1., .995, .95), fall(.250, .262, d));
  night += vec3(.42, .58, .60) * (exp(-d * 2.4) * .50 + exp(-d * d * 14.) * .25);
  vec2 m = (p - S) / unit * 13. + 31.;
  float sea = smoothstep(.46, .74, noise(m) * .6 + noise(m * 2.1 + 5.) * .3 + noise(m * 4.7) * .1);
  night = mix(night, vec3(.97, .96, .88) * (1. - .13 * sea) * (1. - .14 * pow(d / .22, 4.)), fall(.214, .222, d));
  vec3 c = mix(day, night, N);

  float warm = exp(-d * 1.3);
  for (int i = 0; i < 5; i++) {
    vec4 t = towers[i]; if (t.z == 0.) continue;
    vec4 r = t.w < .5 ? vec4(0., 548., 836., 520.) : vec4(844., 548., 800., 575.);
    vec2 q = vec2((p.x - t.x) / t.z + r.z * .5, (p.y - t.y) / abs(t.z) + r.w - 34.);
    if (q.x < 1. || q.y < 1. || q.x > r.z - 1. || q.y > r.w - 1.) continue;
    vec3 k = textureLod(atlas, (r.xy + q) / ATLAS, 0.).rgb;
    float far = i < 2 ? .42 : .08;
    vec3 lit = mix(cloudLight(k, warm), horizon(), far + .25 * smoothstep(H - 60., H + 40., p.y));
    c = mix(c, lit, smoothstep(.03, .97, k.b) * ready * (1. - smoothstep(r.w - 46., r.w - 8., q.y)));
  }
  // the far edge of the cloud sea
  float f = clamp(unit / 470., .55, 1.15);
  vec2 q = vec2((p.x - V.y) / f + 520. + 14. * sin(T * .05), (p.y - H) / f + 62.);
  if (q.y > 0.) {
    vec3 k = textureLod(atlas, vec2(q.x, 361. + min(q.y, 172.)) / ATLAS, 0.).rgb;
    vec3 lit = mix(cloudLight(k, warm), horizon(), .34 - .20 * smoothstep(40., 110., q.y));
    lit = mix(lit, mix(cloudLight(vec3(.74, .92, 1.), warm), horizon(), .30), smoothstep(112., 160., q.y));
    c = mix(c, lit, smoothstep(.03, .97, k.b) * ready);
  }
  c = mix(c, mix(day, night, N), .80 * fall(20., 150., p.y));
  vec2 v = p / R - .5;
  c *= 1. - .16 * dot(v, v);
  o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  // The sky again at full size, tinted where the squares throw their colour.
  const BLIT = HEAD + `
in vec2 p; out vec4 o;
void main() {
  vec3 c = texture(sky, uvOf(p)).rgb;
  vec4 g = texture(glow, uvOf(p));
  vec3 t = g.rgb / max(g.a, .004);
  float a = min(g.a, 1.);
  c = mix(c, c * t * 1.25, a * .42 * (1. - N)) + t * a * .20 * N;
  o = vec4(c + (hash(gl_FragCoord.xy + 3.) - .5) / 255., 1.);
}`;

  // Everything that moves: squares, shards, sparks, rings, the aiming line, puffs.
  const SPRITE_V = HEAD + `
layout(location = 0) in vec4 a; // x, y, half size, angle
layout(location = 1) in vec4 b; // tint, seed
layout(location = 2) in vec4 c; // kind, alpha, light, length
uniform float map;              // 1 while drawing the glow map
out vec2 q, w;
flat out vec4 tint, k; flat out vec2 rot; flat out float hs;
void main() {
  q = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (map > .5 ? 2.4 : 1.05);
  rot = vec2(cos(a.w), sin(a.w)); tint = b; k = c; hs = a.z;
  vec2 r = q * a.z; if (c.x == 4.) r = q * vec2(a.z, c.w);
  w = a.xy + vec2(r.x * rot.x - r.y * rot.y, r.x * rot.y + r.y * rot.x);
  vec2 s = V.yz + w * V.x;
  gl_Position = vec4(s.x / R.x * 2. - 1., 1. - s.y / R.y * 2., 0., 1.);
}`;
  const SPRITE_F = HEAD + `
uniform float map;
in vec2 q, w;
flat in vec4 tint, k; flat in vec2 rot; flat in float hs;
out vec4 o;
// A block of coloured glass, looked at almost square on. You see the front face, the far face
// through it (a little smaller, shifted toward the eye line) and the four sides joining them.
vec4 square() {
  float px = 1. / (hs * V.x * D);                       // one device pixel, in local units
  float d = box(q, vec2(1.), .13);
  float cover = fall(-px * .7, px * .7, d);
  if (cover <= 0.) return vec4(0.);
  mat2 turn = mat2(rot.x, rot.y, -rot.y, rot.x);        // local to view
  vec2 f = turn * q;
  vec2 m = min(abs(q), 1.), e = m * m; e *= e * e; e *= m;
  vec2 n = turn * (sign(q) * e * (1. - .45 * e.yx));    // the front edge rolls away
  vec2 s = V.yz + w * V.x, centre = w - f * hs;
  vec2 eye = clamp((vec2(0., -CH * .9) - centre) / 900., -.16, .16) * turn;       // to local
  const float FAR = .76;
  vec2 b = (q - eye) / FAR;
  float db = box(b, vec2(1.), .10) * FAR;
  float side = smoothstep(-px, px, db);                 // 1 on the four sides, 0 on the far face
  vec2 ab = abs(q - eye * clamp(max(m.x, m.y), 0., 1.));
  vec2 nb = turn * (ab.x > ab.y ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y)));
  vec3 behind = texture(sky, uvOf(s - (n * .55 + nb * side * .42) * hs * V.x)).rgb;
  float L = luma(behind);
  behind = mix(vec3(L), behind, .45);
  vec3 hue = tint.rgb, deep = hue * hue * .80, pale = mix(hue, vec3(1.), .60);

  vec3 c = mix(deep, hue, clamp(.24 + L * .86 + .28 * N, 0., 1.));
  float lamp = exp(-dot(s - S, s - S) / (V.x * V.x * 14000.));                     // sun straight behind
  c = mix(c, pale, lamp * .24 * (1. - side));
  c = mix(c, behind * mix(hue, vec3(1.), .34), .32);
  c += hue * .16 * exp(-dot(f - vec2(.15, .45), f - vec2(.15, .45)) * 2.2);          // light pooling low in the block
  float up = dot(nb, vec2(-.30, -.95));                 // sides: the floor of the block glows, its ceiling is deep
  c = mix(c, up > 0. ? deep : pale, side * (up > 0. ? up * .40 : -up * .52));
  c = mix(c, pale, fall(-1.2, .5, dot(f, vec2(.30, .95))) * .26);                  // sheen falling from above
  float lo = max(dot(n, vec2(.45, .85)), 0.), hi = max(dot(n, vec2(-.45, -.85)), 0.);
  c += pale * lo * lo * .40 + hi * hi * .70;                                       // light caught in the rolled edge
  float see = fall(.03, .09, px);
  c = mix(c, pale, see * .42 * fall(px * .5, px * 1.8, abs(db)));                  // far edges, seen through the glass
  c += pale * k.z * .55 + k.z * k.z * .35;
  c = mix(c, mix(pale, vec3(1.), .65), .82 * fall(px * .4, px * 1.5, abs(d + px * 1.1)));   // the thin outline
  return vec4(c, 1.) * cover * k.y * .94;
}
void main() {
  float r2 = dot(q, q);
  if (map > .5) { float a = exp(-r2 * 1.1) * .25 * k.w * k.y; o = vec4(tint.rgb * a, a); return; }
  if (k.x == 0.) o = square();
  else if (k.x == 1.) {                                 // spark: a small four-pointed glint
    vec2 a = abs(q); float s = exp(-r2 * 26.) + exp(-a.x * 30.) * exp(-a.y * 4.5) + exp(-a.y * 30.) * exp(-a.x * 4.5);
    o = vec4(mix(tint.rgb, vec3(1.), .65) * s * k.y * fall(.7, 1., max(a.x, a.y)), 0.);
  } else if (k.x == 2.) {                               // ring
    float px = 1. / (hs * V.x * D), l = length(q), t = k.w;
    float a = fall(t, t + px, abs(l - .94 + t)) * k.y;
    o = vec4(mix(tint.rgb, vec3(1.), .55) * a, a * .6);
  } else if (k.x == 3.) {                               // flash
    float a = exp(-r2 * 5.) * k.y * fall(.6, 1., length(q));
    o = mix(vec4(mix(tint.rgb, vec3(1.), .55), 1.) * a * .75, vec4(mix(tint.rgb, vec3(1.), .35) * a * .8, 0.), N);
  } else if (k.x == 4.) {                               // aiming line, fading as it falls
    float a = k.y * fall(.0, 1., abs(q.x)) * (1. - (q.y * .5 + .5)) * step(.5, fract((q.y * k.w) / 11.));
    o = vec4(vec3(1.) * a, a);
  } else {                                              // puff
    vec3 t = texture(atlas, (vec2(1780., 676.) + q * 120.) / ATLAS).rgb;
    float a = smoothstep(.03, .97, t.b) * k.y * fall(.85, 1., max(abs(q.x), abs(q.y)));
    o = vec4(mix(cloudLight(t, .4), cloudLight(t, .4) * tint.rgb, .22) * a, a);
  }
}`;

  // The cup. A square glass tank seen from just above its rim: the back pane is the
  // front one shrunk toward a point overhead.
  const CUP = HEAD + `
uniform float front, door, level;
in vec2 p; out vec4 o;
const float WALL = 9., FLOOR = 15., BACK = .955;
float stroke(float d, float w, float px) { return fall(w, w + px, abs(d)); }
float seg(vec2 a, vec2 b, vec2 w) { vec2 v = b - a, u = w - a; return length(u - v * clamp(dot(u, v) / dot(v, v), 0., 1.)); }
void over(vec3 c, float a) { o = vec4(c * a, a) + o * (1. - a); }
void main() {
  vec2 w = (p - V.yz) / V.x;
  float px = 1. / (V.x * D), hair = max(px * .5, .28);
  float ax = abs(w.x), up = -w.y / CH;
  vec3 white = mix(vec3(1.), vec3(.80, .93, 1.), N);
  o = vec4(0.);
  vec4 g = texture(glow, uvOf(p)); vec3 t = g.rgb / max(g.a, .004); float ga = min(g.a, 1.);
  vec2 vp = vec2(0., -CH * 1.5);
  vec2 b1 = vp + (vec2(HALF, -CH) - vp) * BACK, b0 = vp + (vec2(HALF, 0.) - vp) * BACK;
  float shut = 1. - smoothstep(0., .25, door);
  if (front < .5) {
    float inside = step(ax, HALF) * step(-CH, w.y) * step(w.y, 0.);
    float bw = mix(b0.x, b1.x, clamp((w.y - b0.y) / (b1.y - b0.y), 0., 1.));
    float rimBand = step(ax, HALF) * step(b1.y, w.y) * step(w.y, -CH);
    over(white, inside * mix(.07, .05, N) * (1.2 - .5 * up));
    over(white, (inside + rimBand * step(ax, HALF)) * step(bw, ax) * mix(.16, .10, N));                // side panes, edge on
    float fl = inside * step(b0.y, w.y) * step(ax, mix(b0.x, HALF, (w.y - b0.y) / -b0.y)) * shut;        // floor
    over(mix(white, t, ga * .75), fl * mix(.34, .20, N));
    float e = 9.;
    e = min(e, seg(vec2(-b1.x, b1.y), b1, w));
    e = min(e, seg(vec2(b1.x * sign(w.x), b1.y), vec2(b0.x * sign(w.x), b0.y), w));
    e = min(e, seg(vec2(HALF * sign(w.x), -CH), vec2(b1.x * sign(w.x), b1.y), w));
    e = min(e, mix(9., min(seg(vec2(-b0.x, b0.y), b0, w), seg(vec2(HALF * sign(w.x), 0.), vec2(b0.x * sign(w.x), b0.y), w)), shut));
    over(white, stroke(e, hair, px) * mix(.60, .42, N));
    return;
  }
  // walls: thick glass, bright at both faces, bending the sky behind
  float wall = box(vec2(ax - HALF - WALL * .5, w.y + CH * .5 - FLOOR * .5), vec2(WALL * .5, CH * .5 + FLOOR * .5), 2.5);
  float c, across = clamp((ax - HALF) / WALL, 0., 1.);
  c = fall(-px * .5, px * .5, wall);
  vec3 bent = texture(sky, uvOf(p + vec2((across - .5) * -46. * sign(w.x), 0.) * V.x)).rgb;
  vec3 glass = bent * mix(vec3(.80, .93, .95), vec3(.85, 1., 1.05), N) + .10 * white;
  glass = mix(glass, glass * t * 1.5, ga * .7);
  glass += white * (.30 * exp(-across * 5.) + .42 * exp(-(1. - across) * 7.)) * (.55 + .45 * up);
  over(glass, c * .82);
  over(white, stroke(wall + px, hair * .8, px) * c * .85);
  // floor slab, hinged at the left corner
  float an = door * 1.72; vec2 hinge = vec2(-HALF - WALL * .5, FLOOR * .5), v = w - hinge;
  v = vec2(v.x * cos(an) + v.y * sin(an), -v.x * sin(an) + v.y * cos(an));
  float len = HALF + WALL * .5, slab = box(v - vec2(len, 0.), vec2(len, FLOOR * .5), 2.5), down = clamp(v.y / FLOOR + .5, 0., 1.);
  c = fall(-px * .5, px * .5, slab);
  bent = texture(sky, uvOf(p + vec2(0., (down - .5) * -70.) * V.x)).rgb;
  glass = bent * mix(vec3(.80, .93, .95), vec3(.85, 1., 1.05), N) + .12 * white;
  vec4 gu = texture(glow, uvOf(p - vec2(0., 26.) * V.x)); vec3 tu = gu.rgb / max(gu.a, .004);
  glass = mix(glass, tu * (1.05 + .3 * down), min(gu.a * 1.3, .85));
  glass += white * (.34 * exp(-down * 6.) + .30 * exp(-(1. - down) * 5.));
  over(glass, c * .86);
  over(white, stroke(slab + px, hair * .8, px) * c * .85);
  // front pane: its rim, a slanting reflection and an etched scale
  float pane = step(ax, HALF) * step(-CH, w.y) * step(w.y, 0.);
  over(white, stroke(w.y + CH, hair, px) * step(ax, HALF) * .70);
  float s = w.x + w.y * .42 + CH * .42;
  float band = smoothstep(-128., -126., s) * fall(-72., -70., s) + .6 * smoothstep(-58., -57., s) * fall(-45., -44., s);
  over(white, pane * band * mix(.15, .08, N) * smoothstep(.0, .75, up));
  for (float i = 1.; i < 4.; i++) {
    float y = w.y + CH * i * .25, l = i == 2. ? 20. : 12.;
    over(white, stroke(y, hair, px) * step(HALF - l, w.x) * step(w.x, HALF) * .85);
  }
  float lv = w.y + CH * level, tri = max(abs(lv) - (w.x - HALF + 11.) * .55, w.x - HALF + 2.5);   // how full it is
  over(mix(vec3(1.), white, .5), fall(-px, px, tri));
}`;

  // Cloud in front of the cup's foot, stained by whatever light falls through the squares.
  const BANK = HEAD + `
uniform float ready;
in vec2 p; out vec4 o;
void main() {
  float unit = V.x * HALF * 2., f = clamp(unit / 430., .62, 1.25);
  vec2 q = vec2((p.x - V.y) / f + 470. - 34. * sin(T * .06), (p.y - V.z - 13. * V.x) / f + 128.);
  if (q.y < 1.) discard;
  vec3 k = texture(atlas, vec2(q.x, min(q.y, 349.)) / ATLAS).rgb;
  float a = smoothstep(.03, .97, k.b) * ready;
  vec3 c = cloudLight(k * vec3(.92, 1., 1.), .10);
  c = mix(c, c * mix(vec3(.80, .88, 1.), vec3(.7), N), smoothstep(150., 340., q.y));
  float drop = p.y - V.z;
  vec4 g = vec4(0.);
  for (float i = -2.; i < 3.; i++) {
    vec2 at = vec2(p.x + i * (14. + max(drop, 0.) / V.x * .25) * V.x, V.z);
    g += (texture(glow, uvOf(at - vec2(0., 40. * V.x))) * .62 + texture(glow, uvOf(at - vec2(0., 130. * V.x))) * .38) * .2;
  }
  vec3 t = g.rgb / max(g.a, .004);
  float m = min(g.a * 1.5, 1.) * exp(-max(drop, 0.) / (V.x * 120.));
  c = mix(c, c * mix(t, vec3(1.), .12) * 1.22, m * .80 * (1. - N)) + t * m * N * (.16 + .55 * k.g);
  o = vec4(c, 1.) * a;
}`;

  let P, inst, buf, tex, fbo, view = {w: 0, h: 0, d: 1}, cloudsIn = 0, image = null, night = null, tick = 0, before = 0;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    const at = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      at[name] = gl.getUniformLocation(p, name);
    }
    return {p, at};
  }
  function texture(unit, wrap) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const UNIT = {sky: 0, glow: 1, atlas: 2};
  function build() {
    P = {sky: program(FULL, SKY), blit: program(FULL, BLIT), sprite: program(SPRITE_V, SPRITE_F), cup: program(FULL, CUP), bank: program(FULL, BANK)};
    tex = {sky: texture(0, gl.CLAMP_TO_EDGE), glow: texture(1, gl.CLAMP_TO_EDGE), atlas: texture(2, gl.REPEAT)};
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    fbo = {sky: gl.createFramebuffer(), glow: gl.createFramebuffer()};
    inst = gl.createVertexArray(); gl.bindVertexArray(inst);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1);
    }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    view.w = 0; cloudsIn = 0; tick = 0;
    if (image) upload();
  }
  function upload() {
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.atlas);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }
  function target(name, w, h) {
    gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D, tex[name]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[name]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[name], 0);
    fbo[name].w = w; fbo[name].h = h;
  }
  function resize(w, h, d) {
    view = {w, h, d};
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    const k = Math.min(d, 1.25);
    target('sky', Math.round(w * k), Math.round(h * k));
    target('glow', 128, Math.max(16, Math.round(128 * h / w)));
    tick = 0;
  }
  let now;
  function use(prog, more = {}) {
    const {p, at} = prog;
    gl.useProgram(p);
    gl.uniform2f(at.R, view.w, view.h); gl.uniform3f(at.V, now.scale, now.ox, now.oy); gl.uniform2f(at.S, now.sunX, now.sunY);
    gl.uniform1f(at.D, view.d); gl.uniform1f(at.T, now.time); gl.uniform1f(at.N, night);
    for (const n in UNIT) if (at[n]) gl.uniform1i(at[n], UNIT[n]);
    for (const n in more) if (at[n]) typeof more[n] === 'number' ? gl.uniform1f(at[n], more[n]) : gl.uniform4fv(at[n], more[n]);
  }
  const quad = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  function into(name) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, name ? fbo[name] : null);
    gl.viewport(0, 0, name ? fbo[name].w : canvas.width, name ? fbo[name].h : canvas.height);
  }
  function sprites(list, map) {
    if (!list.length) return;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW);
    use(P.sprite, {map});
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 12);
  }

  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', build);
  build();

  return {
    clouds(img) { image = img; upload(); tick = 0; },
    // f: {time, scale, ox, oy, night, calm, door, level, behind, ahead, light}; the last three are sprite lists
    draw(w, h, d, f) {
      if (gl.isContextLost()) return;
      now = f;
      if (w !== view.w || h !== view.h || d !== view.d) resize(w, h, d);
      const wanted = f.night ? 1 : 0;
      const t = performance.now(), gone = Math.min(.1, (t - before) / 1000); before = t;
      night = night === null || f.calm ? wanted : night + Math.sign(wanted - night) * Math.min(Math.abs(wanted - night), gone * 1.2);
      if (image) cloudsIn = f.calm ? 1 : Math.min(1, cloudsIn + gone * 2.5);
      const all = [0, 0, w, h], cup = f.scale * HALF * 2, horizon = f.oy - 66 * f.scale, size = f.scale * CH / 330;
      f.sunX = f.ox - cup * .10; f.sunY = f.oy - CH * f.scale * .60;

      if (tick++ % 4 === 0 || night !== wanted || cloudsIn < 1) {      // the sky drifts slowly, so it can be painted less often
        const far = Math.max(cup * .78, w * .36), out = Math.max(cup * 1.5, w * .56), b = horizon + 62 * size;
        into('sky'); gl.disable(gl.BLEND);
        use(P.sky, {rect: all, H: horizon, ready: cloudsIn, towers: [
          f.ox - cup * .34, b, size * .34, 1,  f.ox + cup * .30, b, -size * .28, 0,
          f.ox + out, b, -size * .70, 0,
          f.ox - far, b, size * .90, 0,  f.ox + far * 1.02, b, -size * .80, 1]});
        quad(); gl.enable(gl.BLEND);
      }
      into('glow'); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE); sprites(f.light, 1);

      into(null); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const tank = [f.ox - 190 * f.scale, f.oy - (CH + 20) * f.scale, f.ox + 190 * f.scale, f.oy + (f.door > 0 ? 350 : 24) * f.scale];
      use(P.blit, {rect: all}); quad();
      use(P.cup, {rect: tank, front: 0, door: f.door, level: f.level}); quad();
      sprites(f.behind, 0);
      use(P.cup, {rect: tank, front: 1, door: f.door, level: f.level}); quad();
      use(P.bank, {rect: [0, f.oy - 170 * f.scale, w, h], ready: cloudsIn}); quad();
      sprites(f.ahead, 0);
    }
  };
}
