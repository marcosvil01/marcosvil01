// Genera la tarjeta del stack (tema claro y oscuro) con logos de Simple Icons (CC0).
// Uso: node scripts/stack.mjs <carpeta-salida>   (se ejecuta a mano al cambiar el stack)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { C, MONO, ancho, esc, tarjeta } from "./estilo.mjs";

const SIMPLE_ICONS = "16.39.0";
// [nombre visible, slug de simple-icons]
const GRUPOS = [
  ["Lenguajes", [["TypeScript", "typescript"], ["JavaScript", "javascript"], ["Python", "python"], ["Java", "openjdk"]]],
  ["Frontend", [["React", "react"], ["Next.js", "nextdotjs"], ["Vite", "vite"], ["Tailwind CSS", "tailwindcss"], ["Svelte", "svelte"], ["Astro", "astro"], ["PWA", "pwa"]]],
  ["Backend", [["Node.js", "nodedotjs"], ["NestJS", "nestjs"], ["Express", "express"], ["Fastify", "fastify"], ["Zod", "zod"], ["Stripe", "stripe"], ["Socket.IO", "socketdotio"]]],
  ["Datos", [["PostgreSQL", "postgresql"], ["MariaDB", "mariadb"], ["SQLite", "sqlite"], ["Redis", "redis"], ["Supabase", "supabase"], ["Drizzle", "drizzle"]]],
  ["Infra", [["Docker", "docker"], ["Linux", "linux"], ["Nginx", "nginx"], ["Traefik", "traefikproxy"], ["Cloudflare", "cloudflare"], ["VPS OVH", "ovh"]]],
  ["Calidad y CI", [["Vitest", "vitest"], ["Jest", "jest"], ["GitHub Actions", "githubactions"], ["Git", "git"]]],
];

const lum = (hex) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i + 1, i + 3), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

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

function svg(ic) {
  const W = 880, X0 = 136, XMAX = W - 32, H_CHIP = 32, GAP = 7;
  let y = 76;
  const filas = [];
  for (const [grupo, items] of GRUPOS) {
    let x = X0;
    const top = y;
    const chips = items.map(([nombre, slug]) => {
      const tw = ancho(nombre);
      const w = Math.ceil(34 + tw + 12);
      if (x + w > XMAX) { x = X0; y += H_CHIP + GAP; }
      const { d, hex } = ic[slug];
      const color = contraste(hex, C.fondo) < 2.4 ? C.texto : hex;
      const s = `<g transform="translate(${x} ${y})"><rect width="${w}" height="${H_CHIP}" rx="9" fill="#fff" fill-opacity=".04" stroke="#fff" stroke-opacity=".09"/><path transform="translate(11 8) scale(.6667)" fill="${color}" d="${d}"/><text x="33" y="20.5" font-size="13" font-weight="500" fill="${C.texto}">${esc(nombre)}</text></g>`;
      x += w + GAP;
      return s;
    });
    filas.push(`<text x="32" y="${top + 20.5}" font-family="${MONO}" font-size="12" fill="${C.suave}">${grupo.toLowerCase()}</text>`, ...chips);
    y += H_CHIP + 18;
  }
  const H = y + 10;
  const nombres = GRUPOS.flatMap(([, i]) => i.map(([n]) => n)).join(", ");
  return tarjeta(W, H, `  <text x="32" y="46" font-family="${MONO}" font-size="13" fill="${C.acento}">stack<tspan fill="${C.tenue}"> · con lo que construyo</tspan></text>
  ${filas.join("\n  ")}`, `Stack: ${nombres}`);
}

const out = process.argv[2] ?? "assets";
const ic = await iconos();
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "stack.svg"), svg(ic));
console.log(`ok: ${Object.keys(ic).length} logos`);
