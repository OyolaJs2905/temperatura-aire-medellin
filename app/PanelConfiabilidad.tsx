"use client";

import { Confiabilidad } from "@/lib/tipos";
import { miles } from "@/lib/formato";

export function PanelConfiabilidad({ datos }: { datos: Confiabilidad }) {
  const { rechazados, maximo_sin_limpiar, maximo_limpio, unidad } = datos;

  return (
    <section className="rounded-lg border border-slate-700 bg-slate-800/50 p-4">
      <h2 className="text-base font-semibold text-slate-100">
        ¿Qué tan confiable es esta cifra?
      </h2>

      {/* Máximo sin limpiar vs limpio */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded bg-slate-900/60 p-3">
          <div className="text-xs text-slate-400">Máximo en el dato limpio</div>
          <div className="text-2xl font-bold text-amber-300">
            {maximo_limpio ?? "—"} {unidad}
          </div>
        </div>
        <div className="rounded bg-slate-900/60 p-3">
          <div className="text-xs text-slate-400">
            Máximo en el dato sin limpiar
          </div>
          <div className="text-2xl font-bold text-slate-400 line-through decoration-rose-500/70">
            {maximo_sin_limpiar ?? "—"} {unidad}
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        El dato sin limpiar llegaba hasta {maximo_sin_limpiar ?? "—"} {unidad}, un
        valor imposible para esta variable. Tras quitar picos y duplicados, el
        máximo real es {maximo_limpio ?? "—"} {unidad}.
      </p>

      {/* Filas rechazadas por motivo */}
      <div className="mt-4">
        <div className="text-sm font-medium text-slate-200">
          Filas descartadas por la limpieza: {miles(rechazados.total)}
        </div>
        <ul className="mt-2 space-y-1">
          {rechazados.por_motivo.map((m) => (
            <li
              key={m.motivo}
              className="flex items-center justify-between gap-3 rounded bg-slate-900/40 px-3 py-1.5 text-sm"
            >
              <span className="min-w-0 text-slate-300">{etiquetaMotivo(m.motivo)}</span>
              <span className="shrink-0 font-mono text-slate-100">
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
