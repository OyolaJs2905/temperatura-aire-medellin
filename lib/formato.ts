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

/** Marca ISO con hora UTC -> texto legible en hora local del navegador. */
export function marcaLegible(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-CO", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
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

/** Nombre corto de estación para la UI (quita sufijos técnicos). */
export function nombreEstacionCorto(nombre: string): string {
  return nombre
    .replace(/\s*-\s*(AUT|TX GPRS|AUT.*)$/i, "")
    .replace(/\s*\[.*\]\s*/g, "")
    .trim();
}
