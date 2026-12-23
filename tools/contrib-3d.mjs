// Draws the last year of contributions as an isometric 3D graph, with a snake
// that crawls from one commit day to the next, eats each block and grows longer.
// A score counts what it has eaten. When the last block is gone, the graph
// regrows and the loop starts again. The sky matches the profile banner.
// Pure SVG + CSS @keyframes, so it animates inside a README <img>.
//
//   GH_TOKEN=... node tools/contrib-3d.mjs [out-dir]
//
// Writes profile-3d-dark.svg and profile-3d-light.svg.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const USER = process.env.GH_USER ?? "Aditya-Bhoye";
const TOKEN = process.env.GH_TOKEN;
const OUT = process.argv[2] ?? "dist";
if (!TOKEN) throw new Error("GH_TOKEN is not set");

// ---------------------------------------------------------------- data

async function calendar() {
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date weekday contributionCount } }
        }
      }
    }
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { login: USER } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  const cal = json.data.user.contributionsCollection.contributionCalendar;
  const cells = cal.weeks.flatMap((week, w) =>
    week.contributionDays.map((day) => ({
      w, d: day.weekday, date: day.date, count: day.contributionCount,
    })));
  return { total: cal.totalContributions, weeks: cal.weeks.length, cells };
}

// ---------------------------------------------------------------- geometry

// Oblique axes: weeks run right and slightly down, days run down-left. This
// keeps a year wide and short instead of a long isometric diagonal.
const U = { x: 12, y: 3.2 };   // one week
const V = { x: -8, y: 8 };     // one day
const GAP = 0.82;              // block footprint, so the grid reads as cells
const MIN_H = 4;
const MAX_H = 46;
const MARGIN = 26;

function layout(weeks) {
  const ox = MARGIN + 7 * -V.x;
  const oy = MARGIN + MAX_H + 8;
  return {
    // centre of a cell on the ground
    at: (w, d) => ({ x: ox + (w + 0.5) * U.x + (d + 0.5) * V.x, y: oy + (w + 0.5) * U.y + (d + 0.5) * V.y }),
    width: Math.ceil(ox + weeks * U.x + MARGIN),
    height: Math.ceil(oy + weeks * U.y + 7 * V.y + MARGIN + 18),
  };
}

const f = (n) => +n.toFixed(2);
const f4 = (n) => +n.toFixed(3); // finer, for keyframe times
// A cell's top face, centred on 0,0 and scaled by k.
const face = (k) => {
  const ux = (U.x * k) / 2, uy = (U.y * k) / 2, vx = (V.x * k) / 2, vy = (V.y * k) / 2;
  return [[-ux - vx, -uy - vy], [ux - vx, uy - vy], [ux + vx, uy + vy], [-ux + vx, -uy + vy]]
    .map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
};
// The two side faces that face the viewer hang below the +V edge (front) and
// the +U edge (right). Each gets a frame whose x axis runs along that edge and
// whose y axis points down the screen, so scaleY(0) folds it onto the ground.
const sides = (x, y, k) => {
  const u = { x: U.x * k, y: U.y * k }, v = { x: V.x * k, y: V.y * k };
  const p3 = { x: x - u.x / 2 + v.x / 2, y: y - u.y / 2 + v.y / 2 }; // start of +V edge
  const p1 = { x: x + u.x / 2 - v.x / 2, y: y + u.y / 2 - v.y / 2 }; // start of +U edge
  return {
    front: `matrix(${f(u.x)},${f(u.y)},0,1,${f(p3.x)},${f(p3.y)})`,
    right: `matrix(${f(v.x)},${f(v.y)},0,1,${f(p1.x)},${f(p1.y)})`,
  };
};

// ---------------------------------------------------------------- route

// Nearest unvisited commit day next, walked cell by cell (weeks, then days).
// Any commit day the snake crosses on the way is eaten there and then.
function route(cells) {
  const food = new Map(cells.filter((c) => c.count > 0).map((c) => [`${c.w},${c.d}`, c]));
  if (!food.size) return { steps: [], eatenAt: new Map() };
  const first = [...food.values()].sort((a, b) => a.w - b.w || a.d - b.d)[0];
  const steps = [{ w: first.w, d: first.d }];
  const eatenAt = new Map([[`${first.w},${first.d}`, 0]]);
  food.delete(`${first.w},${first.d}`);
  let pos = first;
  while (food.size) {
    let next = null;
    let best = Infinity;
    for (const c of food.values()) {
      const dist = Math.abs(c.w - pos.w) + Math.abs(c.d - pos.d);
      if (dist < best) { best = dist; next = c; }
    }
    let { w, d } = pos;
    while (w !== next.w || d !== next.d) {
      if (w !== next.w) w += Math.sign(next.w - w);
      else d += Math.sign(next.d - d);
      steps.push({ w, d });
      const key = `${w},${d}`;
      if (food.has(key)) { eatenAt.set(key, steps.length - 1); food.delete(key); }
    }
    pos = next;
  }
  return { steps, eatenAt };
}

// ---------------------------------------------------------------- themes

const THEMES = {
  dark: { sky: ["#0a5fd6", "#2f8df5", "#7fbcff"] },
  light: { sky: ["#0a84ff", "#4aa5ff", "#b9dcff"] },
};
const LEVELS = ["#ffd3e8", "#ff9ccd", "#ff4fa0", "#c9006b"];
// Front and right faces: deeper pinks, not greys.
const SIDES = [["#ffa9d2", "#ee7db4"], ["#f56bb0", "#d94894"], ["#d82580", "#b01066"], ["#99004f", "#74003c"]];
const GREEN = { light: "#d8ff7a", mid: "#4fd64a", deep: "#0b8a3a" };

const SPARK = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return `<circle cx="${f(Math.cos(a) * 15)}" cy="${f(Math.sin(a) * 11 - 5)}" r="1.7" fill="${["#ffe14d", "#fff", "#ff7dbd"][i % 3]}"/>`; }).join("");

// ---------------------------------------------------------------- svg

function render(data, theme) {
  const t = THEMES[theme];
  const g = layout(data.weeks);
  const { steps, eatenAt } = route(data.cells);

  // Heights and tones scale against the 95th percentile, so one huge day
  // does not flatten the rest of the year.
  const counts = data.cells.map((c) => c.count).filter(Boolean).sort((a, b) => a - b);
  const cap = counts[Math.floor((counts.length - 1) * 0.95)] || 1;
  const level = (n) => Math.min(3, Math.floor((Math.min(n, cap) / cap) * 3.999));
  const height = (n) => MIN_H + (Math.min(n, cap) / cap) * (MAX_H - MIN_H);

  // Timeline, in seconds: fade in, crawl, pause, regrow, hold.
  const FADE = 0.4;
  const step = steps.length ? Math.min(0.16, Math.max(0.07, 30 / steps.length)) : 0;
  const crawl = Math.max(0, steps.length - 1) * step;
  const PAUSE = 1;
  const REGROW = 1.4;
  const HOLD = 0.6;
  const T = Math.max(20, FADE + crawl + PAUSE + REGROW + HOLD);
  const regrowAt = FADE + crawl + PAUSE;
  const pct = (sec) => f((sec / T) * 100);
  const SINK = 0.22;

  const css = [];
  const tiles = [];
  const blocks = [];

  for (const c of data.cells) {
    const { x, y } = g.at(c.w, c.d);
    tiles.push(`<polygon points="${face(GAP)}" transform="translate(${f(x)},${f(y)})"/>`);
  }

  // Back to front, so nearer blocks paint over farther ones.
  const depth = (c) => c.w * U.y + c.d * V.y;
  const active = data.cells.filter((c) => c.count > 0).sort((a, b) => depth(a) - depth(b));
  active.forEach((c, i) => {
    const { x, y } = g.at(c.w, c.d);
    const h = f(height(c.count));
    const top = LEVELS[level(c.count)];
    const eat = FADE + eatenAt.get(`${c.w},${c.d}`) * step;
    const grow = regrowAt + (c.w / data.weeks) * (REGROW - 0.5);
    const keys = [pct(eat), pct(eat + SINK), pct(grow), pct(grow + 0.5)];
    css.push(
      `@keyframes s${i}{0%,${keys[0]}%{transform:scaleY(1)}${keys[1]}%,${keys[2]}%{transform:scaleY(0)}${keys[3]}%,100%{transform:scaleY(1)}}`,
      // The top sinks to the ground and fades, so an eaten day is a plain tile again.
      `@keyframes t${i}{0%,${keys[0]}%{transform:translateY(0);opacity:1}${keys[1]}%,${keys[2]}%{transform:translateY(${h}px);opacity:0}${keys[3]}%,100%{transform:translateY(0);opacity:1}}`,
      `.s${i}{animation:s${i} ${T}s linear infinite}.t${i}{animation:t${i} ${T}s linear infinite}`,
    );
    const { front, right } = sides(x, y, GAP);
    blocks.push(
      `<g><title>${c.date}: ${c.count} contribution${c.count === 1 ? "" : "s"}</title>` +
        `<g transform="${front}"><rect class="s${i}" y="${-h}" width="1" height="${h}" fill="${SIDES[level(c.count)][0]}"/></g>` +
        `<g transform="${right}"><rect class="s${i}" y="${-h}" width="1" height="${h}" fill="${SIDES[level(c.count)][1]}"/></g>` +
        `<g transform="translate(${f(x)},${f(y - h)})"><polygon class="t${i}" points="${face(GAP)}" fill="${top}" stroke="#fff" stroke-opacity=".55" stroke-width=".6"/></g></g>`,
    );
  });

  // The snake: one keyframe stop per grid step; body segments replay the
  // head's track a little later, close enough together to read as one body.
  const move = (p) => { const { x, y } = g.at(p.w, p.d); return `translate(${f(x)}px,${f(y)}px)`; };
  const snake = [];
  const pops = [];
  const score = [];
  const eaten = active.map((c) => ({ c, i: eatenAt.get(`${c.w},${c.d}`) })).sort((a, b) => a.i - b.i);
  const eatTime = (i) => FADE + i * step;
  if (steps.length) {
    const stops = [`0%{transform:${move(steps[0])};opacity:0}`, `${pct(FADE)}%{opacity:1}`];
    // Straight runs need only their two ends.
    steps.forEach((p, i) => {
      const a = steps[i - 1], b = steps[i + 1];
      if (a && b && b.w - p.w === p.w - a.w && b.d - p.d === p.d - a.d) return;
      stops.push(`${f4(eatTime(i) / T * 100)}%{transform:${move(p)}}`);
    });
    stops.push(`${pct(FADE + crawl + PAUSE * 0.6)}%{opacity:1}`, `${pct(regrowAt)}%,100%{transform:${move(steps.at(-1))};opacity:0}`);
    css.push(`@keyframes snake{${stops.join("")}}`);

    // It starts short and gains a segment each time it eats its next share.
    const START = 6;
    const FULL = 20;
    for (let n = FULL - 1; n >= 1; n--) {
      const r = f(6.6 - 3.4 * (n / FULL) ** 1.6);
      css.push(`.k${n}{animation:snake ${T}s linear ${f(n * step * 0.52)}s infinite both}`);
      let grow = "";
      if (n >= START) {
        const e = eaten[Math.floor(((n - START + 1) / (FULL - START + 1)) * (eaten.length - 1))];
        const at = eatTime(e.i);
        css.push(`@keyframes g${n}{0%,${pct(at)}%{transform:scale(0)}${pct(at + 0.35)}%,100%{transform:scale(1)}}.g${n}{animation:g${n} ${T}s ease-out infinite}`);
        grow = ` class="g${n}"`;
      }
      snake.push(`<g class="k${n}"><g${grow}><ellipse cy="1.5" rx="${r}" ry="${f(r * 0.55)}" fill="#04306b" opacity=".22"/><circle cy="${f(-r * 0.75)}" r="${r}" fill="url(#${n % 4 === 2 ? "bandy" : "skin"})"/></g></g>`);
    }

    // The head: a ball with a face for each of the four headings.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const heading = steps.map((p, i) => {
      const q = steps[i + 1] ?? p, o = steps[i + 1] ? p : steps[i - 1] ?? p;
      return Math.max(0, dirs.findIndex(([w, d]) => w === q.w - o.w && d === q.d - o.d));
    });
    const faces = dirs.map(([w, d], k) => {
      const vx = w * U.x + d * V.x, vy = w * U.y + d * V.y, len = Math.hypot(vx, vy);
      const x = vx / len, y = vy / len;
      const keys = [];
      heading.forEach((h, i) => { if (i === 0 || (h === k) !== (heading[i - 1] === k)) keys.push(`${i ? f4(eatTime(i) / T * 100) : 0}%{opacity:${h === k ? 1 : 0}}`); });
      keys.push(`100%{opacity:${heading.at(-1) === k ? 1 : 0}}`);
      css.push(`@keyframes h${k}{${keys.join("")}}.h${k}{animation:h${k} ${T}s step-end infinite both}`);
      const eye = (s) => {
        const ex = f(x * 3 - y * 4 * s), ey = f(-7.4 + y * 2 + x * 3.1 * s);
        return `<circle cx="${ex}" cy="${ey}" r="2.9" fill="#fff"/><circle cx="${f(ex + x * 1.1)}" cy="${f(ey + y * 1.1)}" r="1.5" fill="#10203a"/><circle cx="${f(ex + x * 1.1 - 0.5)}" cy="${f(ey + y * 1.1 - 0.6)}" r=".5" fill="#fff"/>`;
      };
      const tx = x * 8, ty = -4.5 + y * 7;
      const tongue = `<g class="tongue" style="transform-origin:${f(tx)}px ${f(ty)}px"><path d="M${f(tx)},${f(ty)}l${f(x * 5)},${f(y * 5)}m0,0l${f(x * 2.4 - y * 1.8)},${f(y * 2.4 + x * 1.8)}m${f(-x * 2.4 + y * 1.8)},${f(-y * 2.4 - x * 1.8)}l${f(x * 2.4 + y * 1.8)},${f(y * 2.4 - x * 1.8)}" fill="none" stroke="#ff2d55" stroke-width="1.4" stroke-linecap="round"/></g>`;
      return `<g class="h${k}">${tongue}${eye(1)}${eye(-1)}</g>`;
    });
    css.push(`.k0{animation:snake ${T}s linear infinite both}`,
      `.tongue{animation:lick 1.1s ease-in-out infinite}@keyframes lick{0%,55%,100%{transform:scale(0)}65%,85%{transform:scale(1)}75%{transform:scale(.7)}}`);
    snake.push(`<g class="k0"><ellipse cy="2" rx="8" ry="4.4" fill="#04306b" opacity=".25"/><circle cy="-6" r="8.2" fill="url(#skin)"/>${faces.join("")}</g>`);

    // A burst and a "+n" for each day eaten. One set of keyframes, shifted by delay.
    css.push(`@keyframes burst{0%{transform:scale(.2);opacity:1}${pct(0.5)}%{transform:scale(1);opacity:0}100%{transform:scale(1);opacity:0}}`,
      `@keyframes plus{0%{transform:translateY(0);opacity:0}${pct(0.12)}%{opacity:1}${pct(0.7)}%{transform:translateY(-20px);opacity:1}${pct(1)}%,100%{transform:translateY(-26px);opacity:0}}`,
      `.b{animation:burst ${T}s linear infinite backwards;opacity:0}.p{animation:plus ${T}s linear infinite;opacity:0}`);
    let last = -9;
    for (const { c, i } of eaten) {
      const { x, y } = g.at(c.w, c.d);
      const at = eatTime(i);
      // Negative delay puts the start of each cycle at the eating time.
      const delay = f(at - T);
      pops.push(`<g transform="translate(${f(x)},${f(y)})"><use href="#spark" class="b" style="animation-delay:${delay}s"/>`);
      if (at - last > 0.5) { pops.push(`<text class="p plus" y="-16" style="animation-delay:${delay}s">+${c.count}</text>`); last = at; }
      pops.push("</g>");
    }

    // Score and progress bar, updated at up to 40 points in the run.
    const marks = [];
    let sum = 0;
    const every = Math.max(1, Math.ceil(eaten.length / 40));
    eaten.forEach(({ c, i }, n) => { sum += c.count; if (n % every === every - 1 || n === eaten.length - 1) marks.push({ at: eatTime(i), sum }); });
    const all = [{ at: 0, sum: 0 }, ...marks];
    const X = MARGIN, Y = g.height - MARGIN;
    all.forEach((m, n) => {
      const end = all[n + 1]?.at ?? regrowAt + REGROW * 0.5;
      css.push(`@keyframes n${n}{0%{opacity:${n ? 0 : 1}}${n ? `${pct(m.at)}%{opacity:1}` : ""}${pct(end)}%{opacity:0}${n ? "" : `${pct(regrowAt + REGROW * 0.5)}%{opacity:1}`}100%{opacity:${n ? 0 : 1}}}.n${n}{animation:n${n} ${T}s step-end infinite}`);
      score.push(`<text class="n${n}" x="${X}" y="${Y - 14}" font-size="22" font-weight="800" fill="#fff"${n ? ' opacity="0"' : ""}>${m.sum}<tspan font-size="12" font-weight="600" dx="6">of ${data.total} eaten</tspan></text>`);
    });
    css.push(`@keyframes bar{${all.map((m) => `${pct(m.at)}%{transform:scaleX(${f4(m.sum / sum)})}`).join("")}${pct(regrowAt)}%{transform:scaleX(1)}${pct(regrowAt + REGROW)}%,100%{transform:scaleX(0)}}.bar{transform-origin:${X}px 0;animation:bar ${T}s linear infinite}`);
    score.push(`<clipPath id="pill"><rect x="${X}" y="${Y - 6}" width="190" height="8" rx="4"/></clipPath><g clip-path="url(#pill)"><rect x="${X}" y="${Y - 6}" width="190" height="8" fill="#fff" opacity=".35"/><rect class="bar" x="${X}" y="${Y - 6}" width="190" height="8" fill="url(#fill)"/></g>`);
  }

  // Month names along the front edge, at the first week of each month.
  const months = [];
  let seen = "", lastW = -9;
  for (const c of data.cells) {
    const m = c.date.slice(0, 7);
    if (m === seen) continue;
    seen = m;
    if (c.w - lastW < 3 || c.w > data.weeks - 2) continue;
    lastW = c.w;
    const p = g.at(c.w, 7.3);
    months.push(`<text x="${f(p.x)}" y="${f(p.y + 6)}">${new Date(`${m}-15`).toLocaleString("en", { month: "short", timeZone: "UTC" })}</text>`);
  }

  const R = g.width - MARGIN;
  const label =
    `<text x="${R}" y="${MARGIN + 22}" text-anchor="end" font-size="30" font-weight="800" fill="#fff">${data.total}</text>` +
    `<text x="${R}" y="${MARGIN + 41}" text-anchor="end" font-size="13" font-weight="600" fill="#fff">contributions in the last year</text>` +
    `<text x="${R}" y="${MARGIN + 58}" text-anchor="end" font-size="12" fill="#fff" opacity=".9">on ${active.length} active days</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}" role="img" aria-label="${data.total} contributions in the last year, drawn as a 3D graph that a snake eats">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset=".5" stop-color="${t.sky[1]}"/><stop offset="1" stop-color="${t.sky[2]}"/></linearGradient>
<radialGradient id="skin" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="${GREEN.light}"/><stop offset=".45" stop-color="${GREEN.mid}"/><stop offset="1" stop-color="${GREEN.deep}"/></radialGradient>
<radialGradient id="bandy" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff6b0"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#e08a00"/></radialGradient>
<linearGradient id="fill"><stop offset="0" stop-color="#ffe14d"/><stop offset="1" stop-color="#ff4fa0"/></linearGradient>
<g id="spark">${SPARK}</g>
</defs>
<style>
svg{font-family:Manrope,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
.plus{font-size:11px;font-weight:800;fill:#fff;text-anchor:middle;paint-order:stroke;stroke:#0a4fb0;stroke-width:2.5px}
${css.join("\n")}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.snake,.pops{display:none}}
</style>
<rect width="100%" height="100%" rx="20" fill="url(#sky)"/>
${label}
<g fill="#fff" fill-opacity=".2" stroke="#fff" stroke-opacity=".28" stroke-width="0.6">${tiles.join("")}</g>
<g font-size="10" font-weight="600" fill="#fff" text-anchor="middle">${months.join("")}</g>
<g>${blocks.join("")}</g>
<g class="snake">${snake.join("")}</g>
<g class="pops">${pops.join("")}</g>
${score.join("")}
</svg>
`;
}

// ---------------------------------------------------------------- main

const data = await calendar();
mkdirSync(OUT, { recursive: true });
for (const theme of Object.keys(THEMES)) {
  const svg = render(data, theme);
  const file = join(OUT, `profile-3d-${theme}.svg`);
  writeFileSync(file, svg);
  console.log(`${file}  ${(svg.length / 1024).toFixed(0)} KB`);
}
