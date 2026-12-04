// Lectura de los JSON de datos desde el servidor, con respaldo.
//
// Orden de lectura:
//   1. data/generated/<archivo>  (fuente principal, regenerable)
//   2. data/backup/<archivo>      (respaldo que sí se sube a git)
// Si el archivo principal falta o está dañado (JSON inválido), se intenta el
// respaldo. Si tampoco hay respaldo válido, se lanza FuenteNoDisponibleError
// para que el route handler responda 503.

import { promises as fs } from "node:fs";
import path from "node:path";

const RAIZ = process.cwd();
const DIR_GENERATED = path.join(RAIZ, "data", "generated");
const DIR_BACKUP = path.join(RAIZ, "data", "backup");

export class FuenteNoDisponibleError extends Error {
  constructor(archivo: string) {
    super(
      `No hay datos disponibles para "${archivo}": ` +
        `faltan tanto data/generated/ como data/backup/, o ambos están dañados. ` +
        `Corré: python scripts/generar_agregados.py --csv data/clean/temperatura_limpia.csv`,
    );
    this.name = "FuenteNoDisponibleError";
  }
}

type ResultadoDatos<T> = { datos: T; origen: "generated" | "backup" };

async function leerJsonSiExiste<T>(ruta: string): Promise<T | null> {
  let texto: string;
  try {
    texto = await fs.readFile(ruta, "utf-8");
  } catch {
    return null; // no existe o no se puede leer
  }
  try {
    return JSON.parse(texto) as T;
  } catch {
    // Archivo presente pero dañado: lo tratamos como ausente para caer al respaldo.
    return null;
  }
}

/**
 * Lee <archivo> de generated; si falta o está dañado, de backup.
 * Devuelve los datos y de qué origen salieron. Lanza FuenteNoDisponibleError
 * si ninguno sirve.
 */
export async function leerConRespaldo<T>(archivo: string): Promise<ResultadoDatos<T>> {
  const principal = await leerJsonSiExiste<T>(path.join(DIR_GENERATED, archivo));
  if (principal !== null) {
    return { datos: principal, origen: "generated" };
  }
  const respaldo = await leerJsonSiExiste<T>(path.join(DIR_BACKUP, archivo));
  if (respaldo !== null) {
    return { datos: respaldo, origen: "backup" };
  }
  throw new FuenteNoDisponibleError(archivo);
}

// --------------------------------------------------------------------------- //
// Detalle de lecturas: archivo grande (~20 MB). Se lee UNA vez de disco y se
// cachea en memoria del servidor; las peticiones siguientes son instantáneas.
// No tiene respaldo (por tamaño), así que solo se busca en data/generated/.
// --------------------------------------------------------------------------- //
type DetalleLecturas = {
  generado_en: string;
  ultimo_dato: string | null;
  sensor_por_estacion: Record<string, string>;
  estaciones: Record<string, Record<string, { hora: string; valor: number }[]>>;
};

let cacheDetalle: DetalleLecturas | null = null;
let cargandoDetalle: Promise<DetalleLecturas> | null = null;

export async function leerDetalleLecturas(): Promise<DetalleLecturas> {
  if (cacheDetalle) return cacheDetalle;
  // Evita leer el archivo dos veces si llegan peticiones en paralelo.
  if (!cargandoDetalle) {
    cargandoDetalle = (async () => {
      const ruta = path.join(DIR_GENERATED, "detalle_lecturas.json");
      let texto: string;
      try {
        texto = await fs.readFile(ruta, "utf-8");
      } catch {
        throw new FuenteNoDisponibleError("detalle_lecturas.json");
      }
      let datos: DetalleLecturas;
      try {
        datos = JSON.parse(texto) as DetalleLecturas;
      } catch {
        throw new FuenteNoDisponibleError("detalle_lecturas.json");
      }
      cacheDetalle = datos;
      return datos;
    })();
  }
  try {
    return await cargandoDetalle;
  } finally {
    cargandoDetalle = null;
  }
}
