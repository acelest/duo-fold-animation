// Turns the WebGL shader of fold.js into SkSL, for Skia (React Native Skia, CanvasKit, Flutter, Android).
// The only difference: Skia cannot pick a mip level inside a shader, so it reads 5 copies of each screen, blurred beforehand.
// Run: node tools/sksl.cjs > fold.sksl
const { CORE, MAIN } = require('../fold.js');
const SIGMA = [0, 3, 9, 26, 62]; // gaussian blur of each copy, in points
// mix by variance (s squared): two blurs mixed this way have the right width, and sharp letters do not show through
const sample = (n) => `vec3 at${n}(vec2 uv, float radius) {
  vec2 p = clamp(uv, vec2(0.002), vec2(0.998)) * u${n}Size; float s = min(radius * 0.55, ${SIGMA.at(-1)}.0);
${SIGMA.slice(1).map((b, i) => { const a = SIGMA[i], last = i === SIGMA.length - 2; return `  ${last ? '' : `if (s < ${b}.0) `}return mix(u${n}${i}.eval(p).rgb, u${n}${i + 1}.eval(p).rgb, (s * s - ${a * a}.0) / ${b * b - a * a}.0);`; }).join('\n')}
}`;
let s = MAIN; const swap = (a, b) => { if (!s.includes(a)) throw new Error(`not found: ${a}`); s = s.replace(a, b); };
const from = s.indexOf('vec3 SAMPLE('), to = s.indexOf('vec3 turn('); s = s.slice(0, from) + ['Closed', 'Open'].map(sample).join('\n') + '\n\n' + s.slice(to);
swap('uniform sampler2D uClosed, uOpen;\nout vec4 frag;\n', `// the closed and the open screen: sharp, then blurred by ${SIGMA.slice(1).join(', ')} points\n${['Closed', 'Open'].flatMap((n) => SIGMA.map((_, i) => `uniform shader u${n}${i};`)).join('\n')}\nuniform vec2 uClosedSize, uOpenSize; // their size in pixels\n`);
s = s.replace(/SAMPLE\(u(Open|Closed), uv, (.+?), TEX[CO]\)/g, 'at$1(uv, $2)');
swap('void main() {', 'vec4 main(vec2 xy) {'); swap('vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)', 'xy'); swap('  frag = c;', '  return c;');
if (require.main === module) process.stdout.write(`// Generated from fold.js by tools/sksl.cjs. The values of the uniforms come from pose(angle), in fold.js. MIT licence.\n${CORE}${s}`);
