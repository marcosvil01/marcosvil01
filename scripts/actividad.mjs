// Genera la tarjeta de actividad del perfil (tema claro y oscuro) a partir de la API de GitHub.
// Uso: GH_TOKEN=... node scripts/actividad.mjs <carpeta-salida>   |   node scripts/actividad.mjs --check
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { C, MONO, ancho, esc, tarjeta } from "./estilo.mjs";

const USER = "marcosvil01";
const DAY = 864e5;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const num = (n) => new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(n);
const fecha = (d) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }).format(d);

function hace(iso, now) {
  const d = Math.floor((now - Date.parse(iso)) / DAY);
  if (d <= 0) return "hoy";
  if (d === 1) return "ayer";
  if (d < 14) return `hace ${d} días`;
  if (d < 60) return `hace ${Math.floor(d / 7)} semanas`;
  return `hace ${Math.floor(d / 30)} meses`;
}

function meses(now) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  return Array.from({ length: 12 }, (_, i) => ({
    since: new Date(Date.UTC(y, m - 11 + i, 1)),
    until: new Date(Date.UTC(y, m - 10 + i, 1)),
  }));
}

async function datos(token, now) {
  const ms = meses(now);
  const hist = ms.map((x, i) => `m${i}:history(since:"${x.since.toISOString()}",until:"${x.until.toISOString()}"){totalCount}`).join(" ");
  const r30 = new Date(now - 30 * DAY).toISOString();
  // De 20 en 20: con 100 repos de golpe GitHub corta a los 10 s y devuelve un 502 en HTML.
  const todos = [];
  for (let after = null; ;) {
    const query = `{user(login:"${USER}"){repositories(first:20${after ? `,after:"${after}"` : ""},ownerAffiliations:OWNER,isFork:false,orderBy:{field:PUSHED_AT,direction:DESC}){pageInfo{hasNextPage endCursor} nodes{name isPrivate pushedAt defaultBranchRef{target{... on Commit{r30:history(since:"${r30}"){totalCount} ${hist}}}}}}}}`;
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "perfil-actividad" },
      body: JSON.stringify({ query }),
    });
    const texto = await res.text();
    let json;
    try { json = JSON.parse(texto); } catch { throw new Error(`GitHub API ${res.status}: respuesta no JSON: ${texto.slice(0, 120)}`); }
    if (!res.ok || json.errors) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json.message)}`);
    const { nodes, pageInfo } = json.data.user.repositories;
    todos.push(...nodes);
    if (!pageInfo.hasNextPage) break;
    after = pageInfo.endCursor;
  }
  // El repo del perfil se excluye: sus commits son del bot.
  const repos = todos.filter((r) => r.name !== USER);
  const porMes = ms.map(() => 0);
  let proyectos = 0, activos = 0;
  for (const r of repos) {
    const t = r.defaultBranchRef?.target;
    if (!t) continue;
    let total = 0;
    ms.forEach((_, i) => { porMes[i] += t[`m${i}`].totalCount; total += t[`m${i}`].totalCount; });
    if (total) proyectos++;
    if (t.r30.totalCount) activos++;
  }
  console.log(`repos: ${repos.length} (privados visibles: ${repos.filter((r) => r.isPrivate).length})`);
  return {
    now,
    porMes: porMes.map((n, i) => ({ n, mes: MESES[ms[i].since.getUTCMonth()] })),
    proyectos,
    activos,
    recientes: repos.filter((r) => !r.isPrivate).slice(0, 3).map((r) => ({ name: r.name, cuando: hace(r.pushedAt, now) })),
  };
}

export function svg(d) {
  const W = 880, H = 292;
  const total = d.porMes.reduce((a, b) => a + b.n, 0);
  const max = Math.max(1, ...d.porMes.map((m) => m.n));
  const x0 = 404, x1 = 848, base = 182, alto = 118, paso = (x1 - x0) / 12, w = paso - 14;
  const iMax = d.porMes.findIndex((m) => m.n === max);
  const barras = d.porMes.map((m, i) => {
    const x = (x0 + i * paso + 7).toFixed(1), cx = (x0 + i * paso + paso / 2).toFixed(1);
    const h = m.n ? Math.max(5, Math.round((m.n / max) * alto)) : 0;
    const actual = i === 11;
    return [
      `<rect x="${x}" y="${base - alto}" width="${w.toFixed(1)}" height="${alto}" rx="5" fill="#fff" fill-opacity=".035"/>`,
      h && actual ? `<rect x="${x}" y="${base - h}" width="${w.toFixed(1)}" height="${h}" rx="5" fill="url(#g)" filter="url(#glow)" opacity=".7"/>` : "",
      h ? `<rect x="${x}" y="${base - h}" width="${w.toFixed(1)}" height="${h}" rx="5" fill="url(#g)"><title>${m.mes}: ${num(m.n)} commits</title></rect>` : "",
      i === iMax ? `<text x="${cx}" y="${base - h - 9}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${C.suave}">${num(m.n)}</text>` : "",
      `<text x="${cx}" y="${base + 20}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${actual ? C.texto : C.tenue}">${m.mes}</text>`,
    ].join("");
  }).join("\n  ");
  let x = 236;
  const chips = d.recientes.map((r) => {
    const wn = ancho(r.name, 13, true), wc = ancho(r.cuando, 12), cw = 14 + 8 + wn + 8 + wc + 14;
    const s = `<g transform="translate(${x.toFixed(1)} 238)"><rect width="${cw.toFixed(1)}" height="30" rx="15" fill="#fff" fill-opacity=".04" stroke="#fff" stroke-opacity=".09"/><circle cx="16" cy="15" r="3" fill="${C.acento}"/><text x="26" y="19.5" font-size="13" font-weight="600" fill="${C.texto}">${esc(r.name)}<tspan dx="8" font-size="12" font-weight="400" fill="${C.suave}">${esc(r.cuando)}</tspan></text></g>`;
    x += cw + 8;
    return s;
  }).join("");
  return tarjeta(W, H, `  <defs>
    <linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${base - alto}"><stop offset="0" stop-color="#3B5BDB"/><stop offset="1" stop-color="#2DD4BF"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  <text x="32" y="46" font-family="${MONO}" font-size="13" fill="${C.acento}">actividad<tspan fill="${C.tenue}"> · últimos 12 meses</tspan></text>
  <text x="30" y="122" font-size="62" font-weight="700" letter-spacing="-2" fill="${C.texto}">${num(total)}<tspan dx="12" font-size="18" font-weight="500" letter-spacing="0" fill="${C.suave}">commits</tspan></text>
  <text x="32" y="156" font-size="15" fill="${C.suave}">en ${d.proyectos} proyectos, privados incluidos</text>
  <circle cx="37" cy="181" r="4" fill="${C.punto}"/><circle cx="37" cy="181" r="8" fill="${C.punto}" fill-opacity=".18"/>
  <text x="52" y="186" font-size="15" font-weight="500" fill="${C.texto}">${d.activos} proyectos activos este mes</text>
  ${barras}
  <line x1="32" y1="220" x2="${W - 32}" y2="220" stroke="#fff" stroke-opacity=".08"/>
  <text x="32" y="258" font-family="${MONO}" font-size="12" fill="${C.acento}">último trabajo<tspan fill="${C.tenue}"> público</tspan></text>
  ${chips}
  <text x="${W - 32}" y="${H - 14}" text-anchor="end" font-family="${MONO}" font-size="10" fill="${C.tenue}">actualizado ${fecha(d.now)}</text>`,
  `Actividad en GitHub: ${num(total)} commits en los últimos 12 meses en ${d.proyectos} proyectos`);
}

if (process.argv[2] === "--check") {
  const now = new Date("2026-12-06T10:00:00Z");
  assert.equal(num(2083), "2.083");
  assert.equal(hace("2026-12-05T09:00:00Z", now), "ayer");
  assert.equal(meses(now)[11].since.toISOString(), "2026-12-01T00:00:00.000Z");
  const s = svg({ now, porMes: MESES.map((mes, i) => ({ mes, n: i * 10 })), proyectos: 9, activos: 3, recientes: [{ name: "a<b", cuando: "hoy" }] });
  assert.ok(s.includes("660") && s.includes("a&lt;b") && !s.includes("a<b"));
  console.log("ok");
} else {
  const out = process.argv[2] ?? "out";
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error("Falta GH_TOKEN");
  const d = await datos(token, new Date());
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "actividad.svg"), svg(d));
  console.log(`ok: ${d.porMes.reduce((a, b) => a + b.n, 0)} commits, ${d.proyectos} proyectos, ${d.activos} activos`);
}
