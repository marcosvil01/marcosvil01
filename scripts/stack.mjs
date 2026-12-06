// Genera la tarjeta del stack (tema claro y oscuro) con logos de Simple Icons (CC0).
// Uso: node scripts/stack.mjs <carpeta-salida>   (se ejecuta a mano al cambiar el stack)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SIMPLE_ICONS = "16.39.0";
// [nombre visible, slug de simple-icons]
const GRUPOS = [
  ["Lenguajes", [["TypeScript", "typescript"], ["JavaScript", "javascript"], ["Python", "python"], ["Java", "openjdk"]]],
  ["Frontend", [["React", "react"], ["Next.js", "nextdotjs"], ["Vite", "vite"], ["Tailwind CSS", "tailwindcss"], ["Svelte", "svelte"], ["Astro", "astro"], ["PWA", "pwa"]]],
  ["Backend", [["Node.js", "nodedotjs"], ["NestJS", "nestjs"], ["Express", "express"], ["Fastify", "fastify"], ["Supabase", "supabase"], ["Zod", "zod"], ["Stripe", "stripe"], ["Socket.IO", "socketdotio"]]],
  ["Datos", [["PostgreSQL", "postgresql"], ["MariaDB", "mariadb"], ["SQLite", "sqlite"], ["Redis", "redis"], ["Drizzle", "drizzle"], ["TypeORM", "typeorm"]]],
  ["Infraestructura", [["Docker", "docker"], ["Linux", "linux"], ["Nginx", "nginx"], ["Traefik", "traefikproxy"], ["Cloudflare", "cloudflare"], ["VPS OVH", "ovh"], ["GitHub Actions", "githubactions"], ["Git", "git"]]],
  ["Calidad", [["Vitest", "vitest"], ["Jest", "jest"]]],
];

const TEMAS = {
  dark: { bg: "#0B1020", borde: "#1F2A44", texto: "#E8ECF4", suave: "#8B95AB", chip: "#111830", chipBorde: "#222D4A" },
  light: { bg: "#FFFFFF", borde: "#D0D7DE", texto: "#1F2328", suave: "#57606A", chip: "#F6F8FA", chipBorde: "#E1E5EA" },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const lum = (hex) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i + 1, i + 3), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Ancho del texto a 13px con las medidas de Arial (de las fuentes habituales, de las más anchas).
const ANCHOS = [["ijl", 2.89], ["ft I.", 3.61], ["r-", 4.33], ["cksvxyzJ", 6.5], ["L", 7.23], ["FTZ", 7.94], ["wCDHNRU", 9.39], ["GOQ", 10.11], ["mM", 10.83], ["W", 12.27]];
const ancho = (s) => [...s].reduce((a, ch) => a + (ANCHOS.find(([g]) => g.includes(ch))?.[1] ?? (/[A-Z]/.test(ch) ? 8.67 : 7.23)), 0);

async function iconos() {
  const meta = await (await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS}/data/simple-icons.json`)).json();
  const out = {};
  for (const [, items] of GRUPOS) for (const [, slug] of items) {
    const svg = await (await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS}/icons/${slug}.svg`)).text();
    const d = svg.match(/ d="([^"]+)"/)?.[1];
    // Solo se acepta un trazado SVG: nada de scripts ni atributos externos.
    if (!d || !/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/.test(d)) throw new Error(`Icono no válido: ${slug}`);
    out[slug] = { d, hex: "#" + meta.find((m) => m.slug === slug).hex };
  }
  return out;
}

function svg(ic, tema) {
  const c = TEMAS[tema];
  const W = 880, X0 = 182, XMAX = W - 32, H_CHIP = 30, GAP = 8;
  let y = 68;
  const filas = [];
  for (const [grupo, items] of GRUPOS) {
    let x = X0;
    const top = y;
    const chips = items.map(([nombre, slug]) => {
      const tw = Math.ceil(ancho(nombre));
      const w = 34 + tw + 12;
      if (x + w > XMAX) { x = X0; y += H_CHIP + GAP; }
      const { d, hex } = ic[slug];
      const color = contraste(hex, c.chip) < 2.2 ? c.texto : hex;
      const s = `<g transform="translate(${x} ${y})"><rect width="${w}" height="${H_CHIP}" rx="8" fill="${c.chip}" stroke="${c.chipBorde}"/><path transform="translate(11 7) scale(.6667)" fill="${color}" d="${d}"/><text x="34" y="19.5" font-size="13" fill="${c.texto}">${esc(nombre)}</text></g>`;
      x += w + GAP;
      return s;
    });
    filas.push(`<text x="32" y="${top + 19.5}" font-size="12" font-weight="600" letter-spacing="1.2" fill="${c.suave}">${grupo.toUpperCase()}</text>`, ...chips);
    y += H_CHIP + 16;
  }
  const H = y + 8;
  const font = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
  const nombres = GRUPOS.flatMap(([, i]) => i.map(([n]) => n)).join(", ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stack: ${esc(nombres)}">
<g font-family="${font}">
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${c.bg}" stroke="${c.borde}"/>
  <text x="32" y="42" font-size="12" font-weight="600" letter-spacing="1.2" fill="${c.suave}">STACK · CON LO QUE CONSTRUYO</text>
  ${filas.join("\n  ")}
</g>
</svg>
`;
}

const out = process.argv[2] ?? "assets";
const ic = await iconos();
mkdirSync(out, { recursive: true });
for (const t of Object.keys(TEMAS)) writeFileSync(join(out, `stack-${t}.svg`), svg(ic, t));
console.log(`ok: ${Object.keys(ic).length} logos`);
