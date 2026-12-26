// Draws the two screens the shader needs, in every look, as JPEG files: simple widgets drawn from scratch and open source
// icons (Lucide, ISC). You can also skip this and use two screenshots of your own app.
// Run: npm i playwright && npx playwright install chromium && node tools/textures.mjs
// Your own icons: ICONS=folder node tools/textures.mjs, with mail.png, mail-clear.png, mail-tinted.png, and labels.json.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const own = process.env.ICONS, labels = own && fs.existsSync(path.join(own, 'labels.json')) ? JSON.parse(fs.readFileSync(path.join(own, 'labels.json'), 'utf8')) : {};
const picture = (name, look) => { const f = own && path.join(own, `${name}${look === 'color' ? '' : '-' + look}.png`); return f && fs.existsSync(f) ? `data:image/png;base64,${fs.readFileSync(f).toString('base64')}` : null; };
const svg = (name) => fs.readFileSync(path.join(here, 'icons', `${name}.svg`), 'utf8').replace(/<!--.*?-->/s, '');

const APPS = [
  ['mail', 'Mail', '#3b8cf0'], ['video', 'Video', '#35b86b'], ['map', 'Maps', '#e9a23b'], ['music', 'Music', '#e4566e'],
  ['newspaper', 'News', '#d9534a'], ['wallet', 'Wallet', '#4a4f5c'], ['heart', 'Health', '#ec7aa0'], ['tv', 'Shows', '#2b2b30'],
];
const DOCK = [['phone', '#35b86b'], ['message-circle', '#42b8a6'], ['compass', '#3b8cf0'], ['camera', '#6d7380']];
const THEME = {
  day: { ink: '#3b2a20', wall: 'radial-gradient(circle at 65% 32%, rgba(247,214,186,.9), transparent 55%), linear-gradient(#f4ede5, #e3d6c8)', glass: 'rgba(226,205,183,.62)' },
  night: { ink: '#f2e6da', wall: 'radial-gradient(circle at 65% 32%, rgba(226,115,58,.35), transparent 55%), linear-gradient(#2a1c14, #0a0807)', glass: 'rgba(255,240,226,.16)' },
};
const at = (x, y, w, h, css, html = '') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}">${html}</div>`;

// every size below is in points of the closed phone: 466 x 678, four columns of 88, rows of 98.7
function page(theme, look) {
  const t = THEME[theme], tinted = look === 'tinted', clear = look === 'clear';
  const tile = (color) => tinted ? 'background:#1c1c1e;color:#f08a4b' : clear ? `background:${theme === 'day' ? 'rgba(178,162,146,.34)' : 'rgba(255,240,226,.2)'};color:#fff` : `background:linear-gradient(color-mix(in srgb, ${color} 82%, #fff), ${color});color:#fff`;
  const icon = ([name, label, color], x, y, s = 60) => (picture(name, look) ? at(x, y, s, s, `border-radius:${s / 4}px;background:#8883 url(${picture(name, look)}) center/cover`) : at(x, y, s, s, `border-radius:${s / 4}px;display:grid;place-items:center;${tile(color)}`, svg(name).replace('<svg', `<svg style="width:${s * 0.52}px;height:${s * 0.52}px"`))) + (label ? at(x - 30, y + s + 4, s + 60, 16, `text-align:center;font:500 12px/16px Inter,sans-serif;color:${t.ink}`, labels[name] ?? label) : '');
  const card = tinted ? '#1c1c1e' : clear ? t.glass : '#fff', main = tinted ? '#f08a4b' : clear ? t.ink : '#111', soft = tinted ? '#7a4a2c' : clear ? (theme === 'day' ? 'rgba(59,42,32,.28)' : 'rgba(242,230,218,.35)') : '#c4c4c8';
  const widget = (x, y, w, h, bg, html, label) => at(x, y, w, h, `border-radius:26px;overflow:hidden;background:${bg};font-family:Inter,sans-serif`, html) + at(x, y + h + 5, w, 16, `text-align:center;font:500 12px/16px Inter,sans-serif;color:${t.ink}`, label);
  const plain = !tinted && !clear, wx = plain ? '#fff' : main;
  const weather = (x, y) => widget(x, y, 158, 158, plain ? 'linear-gradient(#3f86d8, #7db9ee)' : card, `<div style="padding:15px 16px;color:${wx}"><div style="font-size:15px;font-weight:600">Paris</div><div style="font-size:42px;font-weight:300;line-height:48px">21°</div><div style="width:15px;height:15px;border-radius:8px;margin:9px 0 6px;background:${plain ? '#ffd60a' : wx}"></div><div style="font-size:13px;font-weight:600;line-height:17px">Sunny<br>H:24° L:14°</div></div>`, 'Weather');
  const calendar = (x, y) => widget(x, y, 158, 158, card, `<div style="padding:15px 16px;color:${main}"><div style="font-size:12px;font-weight:700;color:${plain ? '#e5533d' : main}">SATURDAY</div><div style="font-size:34px;line-height:38px">26</div><div style="display:flex;gap:7px;margin-top:33px"><i style="width:3px;height:26px;border-radius:2px;background:${plain ? '#e5533d' : main}"></i><div><i style="display:block;width:102px;height:9px;border-radius:5px;background:${soft}"></i><i style="display:block;width:62px;height:8px;border-radius:4px;margin-top:7px;background:${soft};opacity:.6"></i></div></div></div>`, 'Calendar');
  const [sky, sun, far, near] = tinted ? ['#3a2a24', '#f08a4b', '#7a4a2c', '#b96a38'] : clear ? (theme === 'day' ? ['#d9c4ae', '#3b2a20', '#a58d77', '#6b5647'] : ['#8a5c43', '#f2e6da', '#ab8069', '#cdb8a8']) : ['#f6ca9f', '#fdeed2', '#d98d69', '#8e5955'];
  const photo = (x, y) => widget(x, y, 334, 352, sky, `<svg viewBox="0 0 334 352" width="334" height="352"><circle cx="238" cy="115" r="38" fill="${sun}"/><path d="M0 238 83 155 153 226 220 164 334 258V352H0Z" fill="${far}"/><path d="M0 291 105 238 206 300 334 254V352H0Z" fill="${near}"/></svg>`, 'Photos');
  const hand = (a, l, w, c) => `<line x1="32" y1="32" x2="${32 + l * Math.sin(a)}" y2="${32 - l * Math.cos(a)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const clocks = (x, y) => widget(x, y, 334, 158, plain ? '#333336' : card, `<div style="display:flex;justify-content:space-around;padding:37px 10px 0;color:${plain ? '#fff' : main};font:600 12px/16px Inter,sans-serif;text-align:center">${[['Paris', 10], ['New York', 4], ['Dakar', 9], ['Tokyo', 18]].map(([c, h]) => `<div><svg width="64" height="64"><circle cx="32" cy="32" r="31" fill="${plain ? '#fff' : soft}"/>${hand(((h % 12) + 9 / 60) * Math.PI / 6, 15, 3.4, plain ? '#111' : main)}${hand(9 * Math.PI / 30, 23, 3.4, plain ? '#111' : main)}</svg><div style="margin-top:4px">${c}</div></div>`).join('')}</div>`, 'Clock');
  // the page you see when the phone is closed
  const main4 = (dx) => weather(dx + 24.1, 54.6) + calendar(dx + 200.1, 54.6) + APPS.map((a, i) => icon(a, dx + 29.1 + (i % 4) * 88, 54.6 + (4 + Math.floor(i / 4)) * 98.7)).join('')
    + at(dx + 382, 252.5, 72, 263, `border-radius:25px;background:${t.glass}`) + DOCK.map(([n, c], i) => icon([n, '', c], dx + 394, 264 + i * 64, 48)).join('')
    + at(dx + 171, 652, 42, 6, 'display:flex;gap:9px;justify-content:center', `<i style="width:6.4px;height:6.4px;border-radius:4px;background:${t.ink}"></i><i style="width:6.4px;height:6.4px;border-radius:4px;background:${t.ink};opacity:.35"></i>`);
  const frame = (w, h, html) => `<body style="margin:0"><div style="position:relative;width:${w}px;height:${h}px;background:${t.wall};overflow:hidden">${html}</div>`;
  return { closed: () => frame(466, 678, main4(0)), open: () => frame(951, 669, photo(71, 54.1) + clocks(71, 446.5) + main4(475.5)) };
}

const browser = await chromium.launch();
const jobs = Object.keys(THEME).flatMap((theme) => ['color', 'clear', 'tinted'].flatMap((look) => {
  const p = page(theme, look); return [[`closed-${look}-${theme}`, p.closed(), 466, 678], [`open-${look}-${theme}`, p.open(), 951, 669]];
}));
await Promise.all(jobs.map(async ([name, html, width, height]) => {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await tab.setContent(html); await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(here, '..', 'textures', `${name}.jpg`), type: 'jpeg', quality: 88 }); await tab.close();
}));
await browser.close(); console.log(jobs.length, 'textures');
