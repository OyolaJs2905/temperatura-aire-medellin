// Utilidades de formato compartidas por la UI.

export const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** '2026-05-20' -> '20 de mayo de 2026'. Entrada tal como viene (sin zona horaria). */
export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-");
  const mi = Number(m) - 1;
  return `${Number(d)} de ${MESES_LARGOS[mi] ?? m} de ${a}`;
}

/** '2026-05-20' -> '20 may'. */
export function fechaCorta(iso: string): string {
  const [, m, d] = iso.split("-");
  const mi = Number(m) - 1;
  return `${Number(d)} ${MESES_CORTOS[mi] ?? m}`;
}

/** Marca ISO con hora UTC -> texto legible, sin depender de Intl del navegador. */
export function marcaLegible(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // Formateo manual en hora local, sin toLocaleString (que falla en algunos
  // navegadores Android con datos de internacionalización recortados).
  const dia = d.getDate();
  const mes = MESES_CORTOS[d.getMonth()] ?? String(d.getMonth() + 1);
  const anio = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${dia} ${mes} ${anio}, ${hh}:${mm}`;
}

/** Entero con separador de miles de puntos (es-CO), sin Intl. '10900' -> '10.900'. */
export function miles(n: number): string {
  const neg = n < 0;
  const s = String(Math.abs(Math.trunc(n)));
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ".";
    out += s[i];
  }
  return neg ? `-${out}` : out;
}

/** Días del año (366 en bisiesto). */
export function diasDelAnio(anio: number): number {
  const bis = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
  return bis ? 366 : 365;
}

/** Índice 0..(n-1) del día dentro de su año. '2026-01-01' -> 0. */
export function diaDelAnio(iso: string): number {
  const [a, m, d] = iso.split("-").map(Number);
  const inicio = Date.UTC(a, 0, 1);
  const fecha = Date.UTC(a, m - 1, d);
  return Math.round((fecha - inicio) / 86_400_000);
}

/** Nombre corto de estación para la UI, en Título (como el prototipo).
 *  "AEROPUERTO OLAYA HERRERA - TX GPRS" -> "Olaya Herrera"; "SANTA ELENA" -> "Santa Elena". */
export function nombreEstacionCorto(nombre: string): string {
  const limpio = nombre
    .replace(/\s*-\s*(AUT|TX GPRS|AUT.*)$/i, "")
    .replace(/\s*\[.*\]\s*/g, "")
    .replace(/^AEROPUERTO\s+/i, "")
    .trim();
  return limpio
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}
