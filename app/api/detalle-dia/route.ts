import { NextRequest, NextResponse } from "next/server";
import { FuenteNoDisponibleError, leerDetalleLecturas } from "@/lib/datos";

export const dynamic = "force-dynamic";

const CACHE_10_MIN = "public, max-age=600, s-maxage=600";

/**
 * Lecturas de un día concreto, para la pantalla de detalle.
 *   GET /api/detalle-dia?fecha=2026-05-20
 * Devuelve, para ese día, las lecturas de TODAS las estaciones que tengan dato,
 * para que el cliente muestre la seleccionada y una de contraste.
 */
export async function GET(req: NextRequest) {
  const fecha = req.nextUrl.searchParams.get("fecha");
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return NextResponse.json(
      { error: "fecha_invalida", mensaje: "Falta el parámetro 'fecha' (AAAA-MM-DD)." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const detalle = await leerDetalleLecturas();
    const estaciones: Record<string, { hora: string; valor: number }[]> = {};
    for (const [cod, dias] of Object.entries(detalle.estaciones)) {
      const lecturas = dias[fecha];
      if (lecturas && lecturas.length) {
        estaciones[cod] = lecturas;
      }
    }

    return NextResponse.json(
      {
        fecha,
        sensor_por_estacion: detalle.sensor_por_estacion,
        generado_en: detalle.generado_en,
        ultimo_dato: detalle.ultimo_dato,
        estaciones,
      },
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": CACHE_10_MIN,
        },
      },
    );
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
