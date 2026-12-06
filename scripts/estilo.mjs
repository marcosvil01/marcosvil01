// Estilo común de las tarjetas del perfil: mismo fondo y colores que el banner (siempre oscuro).
export const C = { fondo: "#0B1020", texto: "#EEF2FA", suave: "#8E99B3", tenue: "#5B6782", acento: "#7DD3C0", punto: "#34D399" };
export const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
export const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Ancho del texto con las medidas de Arial a 13px (de las fuentes habituales, de las más anchas).
const ANCHOS = [["ijl", 2.89], ["ft I.", 3.61], ["r-", 4.33], ["cksvxyzJ", 6.5], ["L", 7.23], ["FTZ", 7.94], ["wCDHNRU", 9.39], ["GOQ", 10.11], ["mM", 10.83], ["W", 12.27]];
export const ancho = (s, size = 13, bold = false) =>
  ([...s].reduce((a, ch) => a + (ANCHOS.find(([g]) => g.includes(ch))?.[1] ?? (/[A-Z]/.test(ch) ? 8.67 : 7.23)), 0) * size) / 13 * (bold ? 1.07 : 1);

// Fondo de marca: azul arriba a la derecha, verde abajo, rejilla de puntos que se desvanece.
export function tarjeta(W, H, contenido, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<defs>
  <radialGradient id="fa" cx="1" cy="0" r=".8"><stop offset="0" stop-color="#3B5BDB" stop-opacity=".42"/><stop offset="1" stop-color="#3B5BDB" stop-opacity="0"/></radialGradient>
  <radialGradient id="fb" cx="1" cy="1" r=".65"><stop offset="0" stop-color="#14B8A6" stop-opacity=".22"/><stop offset="1" stop-color="#14B8A6" stop-opacity="0"/></radialGradient>
  <pattern id="pt" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="#fff" fill-opacity=".07"/></pattern>
  <linearGradient id="mg"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <mask id="mk"><rect width="${W}" height="${H}" fill="url(#mg)"/></mask>
  <clipPath id="cl"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#cl)">
  <rect width="${W}" height="${H}" fill="${C.fondo}"/>
  <rect width="${W}" height="${H}" fill="url(#fa)"/>
  <rect width="${W}" height="${H}" fill="url(#fb)"/>
  <rect width="${W}" height="${H}" fill="url(#pt)" mask="url(#mk)"/>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="none" stroke="#fff" stroke-opacity=".09"/>
<g font-family="${SANS}">
${contenido}
</g>
</svg>
`;
}
