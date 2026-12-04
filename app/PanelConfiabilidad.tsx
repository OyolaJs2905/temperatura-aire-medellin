"use client";

import { Confiabilidad } from "@/lib/tipos";
import { miles } from "@/lib/formato";

export function PanelConfiabilidad({ datos }: { datos: Confiabilidad }) {
  const { rechazados, maximo_sin_limpiar, maximo_limpio, unidad } = datos;
  const coma = (n: number | null) =>
    n === null ? "—" : n.toFixed(1).replace(".", ",");

  return (
    <section className="rounded-xl border border-borde bg-superficie p-4">
      <h2 className="text-sm font-semibold text-tinta">
        ¿Qué tan confiable es esta cifra?
      </h2>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-borde bg-tarjeta p-3">
          <div className="text-xs text-tinta2">Máximo en el dato limpio</div>
          <div className="text-xl font-bold text-terracota">
            {coma(maximo_limpio)} {unidad}
          </div>
        </div>
        <div className="rounded-lg border border-borde bg-tarjeta p-3">
          <div className="text-xs text-tinta2">Máximo sin limpiar</div>
          <div className="text-xl font-bold text-tinta2 line-through decoration-terracota/60">
            {coma(maximo_sin_limpiar)} {unidad}
          </div>
        </div>
      </div>

      <p className="mt-2 text-xs text-tinta2">
        El dato sin limpiar llegaba hasta {coma(maximo_sin_limpiar)} {unidad}, un
        valor imposible para esta variable. Tras quitar picos y duplicados, el
        máximo real es {coma(maximo_limpio)} {unidad}.
      </p>

      <div className="mt-4">
        <div className="text-sm font-medium text-tinta">
          Filas descartadas por la limpieza: {miles(rechazados.total)}
        </div>
        <ul className="mt-2 space-y-1">
          {rechazados.por_motivo.map((m) => (
            <li
              key={m.motivo}
              className="flex items-center justify-between gap-3 rounded-lg border border-borde bg-tarjeta px-3 py-1.5 text-sm"
            >
              <span className="min-w-0 text-tinta2">{etiquetaMotivo(m.motivo)}</span>
              <span className="shrink-0 font-semibold tabular-nums text-tinta">
                {miles(m.filas)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function etiquetaMotivo(motivo: string): string {
  switch (motivo) {
    case "duplicado_exacto":
      return "Filas idénticas repetidas (duplicados)";
    case "pico_aislado_vs_mediana_movil":
      return "Picos aislados fuera de rango (ruido del sensor)";
    default:
      return motivo;
  }
}
