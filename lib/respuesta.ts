import { NextResponse } from "next/server";
import { FuenteNoDisponibleError, leerConRespaldo } from "./datos";

// Caché de 10 minutos (600 s).
const CACHE_10_MIN = "public, max-age=600, s-maxage=600";

/**
 * Sirve un JSON de datos con el respaldo y la caché estándar.
 * - 200 con Cache-Control de 10 min y cabecera X-Origen (generated|backup).
 * - 503 con mensaje JSON claro si no hay ni principal ni respaldo.
 */
export async function servirJson(archivo: string): Promise<NextResponse> {
  try {
    const { datos, origen } = await leerConRespaldo<unknown>(archivo);
    return NextResponse.json(datos, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": CACHE_10_MIN,
        "X-Origen": origen,
      },
    });
  } catch (err) {
    if (err instanceof FuenteNoDisponibleError) {
      return NextResponse.json(
        { error: "fuente_no_disponible", mensaje: err.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw err;
  }
}
