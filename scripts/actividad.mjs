// Genera la tarjeta de actividad del perfil (tema claro y oscuro) a partir de la API de GitHub.
// Uso: GH_TOKEN=... node scripts/actividad.mjs <carpeta-salida>   |   node scripts/actividad.mjs --check
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const USER = "marcosvil01";
const DAY = 864e5;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const num = (n) => new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(n);
const fecha = (d) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }).format(d);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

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
  const query = `{user(login:"${USER}"){repositories(first:100,ownerAffiliations:OWNER,isFork:false,orderBy:{field:PUSHED_AT,direction:DESC}){nodes{name isPrivate pushedAt defaultBranchRef{target{... on Commit{r30:history(since:"${r30}"){totalCount} ${hist}}}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "perfil-actividad" },
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json.message)}`);
  // El repo del perfil se excluye: sus commits son del bot.
  const repos = json.data.user.repositories.nodes.filter((r) => r.name !== USER);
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

const TEMAS = {
  dark: { bg: "#0B1020", borde: "#1F2A44", texto: "#E8ECF4", suave: "#8B95AB", linea: "#1F2A44", vacio: "#1A2338", punto: "#34D399" },
  light: { bg: "#FFFFFF", borde: "#D0D7DE", texto: "#0B1020", suave: "#57606A", linea: "#E5E8EC", vacio: "#EEF1F5", punto: "#10B981" },
};

export function svg(d, tema) {
  const c = TEMAS[tema];
  const W = 880, H = 262;
  const font = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
  const total = d.porMes.reduce((a, b) => a + b.n, 0);
  const max = Math.max(1, ...d.porMes.map((m) => m.n));
  const x0 = 392, x1 = 848, base = 150, alto = 96, paso = (x1 - x0) / 12, ancho = paso - 12;
  const barras = d.porMes.map((m, i) => {
    const x = x0 + i * paso + 6;
    const h = m.n ? Math.max(4, Math.round((m.n / max) * alto)) : 3;
    const ultimo = i === 11;
    return `<rect x="${x.toFixed(1)}" y="${base - h}" width="${ancho.toFixed(1)}" height="${h}" rx="3" fill="${m.n ? "url(#g)" : c.vacio}"${ultimo ? "" : ' opacity=".85"'}><title>${m.mes}: ${num(m.n)} commits</title></rect>
  <text x="${(x + ancho / 2).toFixed(1)}" y="${base + 20}" text-anchor="middle" font-size="11" fill="${ultimo ? c.texto : c.suave}">${m.mes}</text>`;
  }).join("\n  ");
  const recientes = d.recientes.map((r, i) => `<tspan dx="${i ? 22 : 14}" fill="${c.texto}" font-weight="600">${esc(r.name)}</tspan><tspan dx="6" fill="${c.suave}">${esc(r.cuando)}</tspan>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Actividad en GitHub: ${num(total)} commits en los últimos 12 meses en ${d.proyectos} proyectos">
<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${base - alto}"><stop offset="0" stop-color="#3B5BDB"/><stop offset="1" stop-color="#14B8A6"/></linearGradient></defs>
<g font-family="${font}">
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${c.bg}" stroke="${c.borde}"/>
  <text x="32" y="42" font-size="12" font-weight="600" letter-spacing="1.2" fill="${c.suave}">ACTIVIDAD · ÚLTIMOS 12 MESES</text>
  <text x="30" y="104" font-size="52" font-weight="700" letter-spacing="-1.5" fill="${c.texto}">${num(total)}</text>
  <text x="32" y="132" font-size="15" fill="${c.suave}">commits en ${d.proyectos} proyectos</text>
  <circle cx="37" cy="157" r="4" fill="${c.punto}"/>
  <text x="49" y="162" font-size="15" fill="${c.texto}">${d.activos} activos este mes</text>
  ${barras}
  <line x1="32" y1="194" x2="${W - 32}" y2="194" stroke="${c.linea}"/>
  <text x="32" y="227" font-size="13"><tspan fill="${c.suave}">Último trabajo público</tspan>${recientes}</text>
  <text x="${W - 32}" y="${H - 12}" text-anchor="end" font-size="10" fill="${c.suave}" opacity=".8">Incluye repositorios privados · actualizado ${fecha(d.now)}</text>
</g>
</svg>
`;
}

if (process.argv[2] === "--check") {
  const now = new Date("2026-12-06T10:00:00Z");
  assert.equal(num(2083), "2.083");
  assert.equal(hace("2026-12-05T09:00:00Z", now), "ayer");
  assert.equal(meses(now)[11].since.toISOString(), "2026-12-01T00:00:00.000Z");
  const s = svg({ now, porMes: MESES.map((mes, i) => ({ mes, n: i * 10 })), proyectos: 9, activos: 3, recientes: [{ name: "a<b", cuando: "hoy" }] }, "dark");
  assert.ok(s.includes("660") && s.includes("a&lt;b") && !s.includes("a<b"));
  console.log("ok");
} else {
  const out = process.argv[2] ?? "out";
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error("Falta GH_TOKEN");
  const d = await datos(token, new Date());
  mkdirSync(out, { recursive: true });
  for (const t of Object.keys(TEMAS)) writeFileSync(join(out, `actividad-${t}.svg`), svg(d, t));
  console.log(`ok: ${d.porMes.reduce((a, b) => a + b.n, 0)} commits, ${d.proyectos} proyectos, ${d.activos} activos`);
}
