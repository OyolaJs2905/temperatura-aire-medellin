"use client";

import { PatronMesHora } from "@/lib/tipos";
import { MESES_CORTOS } from "@/lib/formato";

type Props = {
  patron: PatronMesHora;
  codigoEstacion: string;
  unidad: string;
};

export function PatronAnual({ patron, codigoEstacion, unidad }: Props) {
  const datos = patron.estaciones[codigoEstacion];
  if (!datos) {
    return (
      <p className="text-sm text-slate-400">
        No hay patrón disponible para esta estación.
      </p>
    );
  }

  return (
    <section className="rounded-lg border border-slate-700 bg-slate-800/50 p-4">
      <h2 className="text-base font-semibold text-slate-100">Patrón del año</h2>
      <p className="mt-1 text-xs text-slate-500">
        Calor por mes y hora del día en que suele ocurrir el máximo.
      </p>

      <h3 className="mt-4 text-sm font-medium text-slate-200">
        Calor por mes
      </h3>
      <p className="text-xs text-slate-500">
        Promedio del máximo diario de cada mes (barra) y máximo del mes (marca).
      </p>
      <PorMes datos={datos.por_mes} unidad={unidad} />

      <h3 className="mt-6 text-sm font-medium text-slate-200">
        Hora del máximo diario
      </h3>
      <p className="text-xs text-slate-500">
        En cuántos días el pico de temperatura cayó en cada hora. Hora tal como
        la publica la fuente.
      </p>
      <PorHora datos={datos.por_hora} />
    </section>
  );
}

function PorMes({
  datos,
  unidad,
}: {
  datos: PatronMesHora["estaciones"][string]["por_mes"];
  unidad: string;
}) {
  const conDato = datos.filter((m) => m.dias > 0);
  if (!conDato.length) {
    return <p className="mt-2 text-xs text-slate-400">Sin datos de meses.</p>;
  }
  const maxEscala = Math.max(...conDato.map((m) => m.maximo ?? 0));
  const minEscala = Math.min(...conDato.map((m) => m.promedio_maximo ?? 0));
  const rango = maxEscala - minEscala || 1;

  return (
    <ul className="mt-2 space-y-1.5">
      {datos.map((m) => {
        const vacio = m.dias === 0 || m.promedio_maximo === null;
        const prom = m.promedio_maximo ?? 0;
        const anchoProm = vacio ? 0 : 8 + 92 * ((prom - minEscala) / rango);
        const posMax =
          m.maximo === null ? 0 : 8 + 92 * ((m.maximo - minEscala) / rango);
        return (
          <li
            key={m.mes}
            className="grid grid-cols-[2.2rem_1fr_auto] items-center gap-2 text-sm"
          >
            <span className="text-xs text-slate-400">{MESES_CORTOS[m.mes - 1]}</span>
            <span className="relative h-5 overflow-hidden rounded bg-slate-900/60">
              {!vacio && (
                <>
                  <span
                    className="absolute inset-y-0 left-0 rounded bg-amber-500/40"
                    style={{ width: `${anchoProm}%` }}
                  />
                  {/* marca del máximo del mes */}
                  <span
                    className="absolute inset-y-0 w-0.5 bg-rose-400"
                    style={{ left: `${posMax}%` }}
                    title={`máximo del mes: ${m.maximo} ${unidad}`}
                  />
                </>
              )}
            </span>
            <span className="w-28 text-right font-mono text-xs text-slate-300">
              {vacio ? (
                <span className="text-slate-600">sin datos</span>
              ) : (
                <>
                  {prom} <span className="text-slate-500">/ {m.maximo} {unidad}</span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function PorHora({
  datos,
}: {
  datos: PatronMesHora["estaciones"][string]["por_hora"];
}) {
  const maxConteo = Math.max(...datos.map((h) => h.dias), 1);

  return (
    <div className="mt-2">
      <div className="flex items-end gap-px" style={{ height: "80px" }}>
        {datos.map((h) => {
          const alto = (h.dias / maxConteo) * 100;
          return (
            <div
              key={h.hora}
              className="flex-1"
              title={`${String(h.hora).padStart(2, "0")}:00 — ${h.dias} días`}
            >
              <div className="flex h-full items-end">
                <div
                  className="w-full rounded-t bg-amber-500/70"
                  style={{ height: `${alto}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {/* eje de horas: marcas cada 6 h */}
      <div className="mt-1 flex text-[10px] text-slate-500">
        {datos.map((h) => (
          <span key={h.hora} className="flex-1 text-center">
            {h.hora % 6 === 0 ? `${h.hora}h` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
