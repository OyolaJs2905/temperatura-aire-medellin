"use client";

import { use, useMemo, useState } from "react";
import { DetalleDia, MaximoDiario } from "@/lib/tipos";
import { usarDatos } from "@/lib/usarDatos";
import { fechaLarga, marcaLegible, nombreEstacionCorto } from "@/lib/formato";
import { CurvaDia } from "../CurvaDia";
import { NavInferior } from "../../NavInferior";

const COLOR_PRINCIPAL = "#b5451f"; // terracota (línea sólida)
const COLOR_CONTRASTE = "#1f1e1d"; // oscuro (línea punteada)

export default function PaginaDia({ params }: { params: Promise<{ fecha: string }> }) {
  const { fecha } = use(params);
  const catalogo = usarDatos<MaximoDiario>("/api/maximo-diario");
  const detalle = usarDatos<DetalleDia>(`/api/detalle-dia?fecha=${fecha}`);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 md:max-w-5xl md:px-8 md:py-10">
      <p className="mb-2 text-sm font-medium text-tinta2">2 · Detalle del día</p>
      <section className="rounded-2xl border border-borde bg-tarjeta p-5 shadow-tarjeta md:p-8">
        {(catalogo.fase === "cargando" || detalle.fase === "cargando") && (
          <div className="animate-pulse rounded-xl border border-borde bg-superficie p-4 text-sm text-tinta2">
            Cargando el detalle del día…
          </div>
        )}
        {catalogo.fase === "error" && (
          <ErrorBloque mensaje={catalogo.mensaje} status={catalogo.status} />
        )}
        {detalle.fase === "error" && (
          <ErrorBloque mensaje={detalle.mensaje} status={detalle.status} />
        )}
        {catalogo.fase === "listo" && detalle.fase === "listo" && (
          <Detalle fecha={fecha} catalogo={catalogo.datos} detalle={detalle.datos} />
        )}
        <NavInferior fechaDetalle={fecha} />
      </section>
    </main>
  );
}

function Detalle({
  fecha,
  catalogo,
  detalle,
}: {
  fecha: string;
  catalogo: MaximoDiario;
  detalle: DetalleDia;
}) {
  const unidad = catalogo.estaciones[0]?.unidad_medida ?? "°C";
  const nombre = (c: string) =>
    nombreEstacionCorto(
      catalogo.estaciones.find((e) => e.codigo_estacion === c)?.nombre_estacion ?? c,
    );
  // cadencia real: mediana del intervalo entre lecturas de ese día (en minutos)
  const cadencia = (c: string) => {
    const ls = detalle.estaciones[c] ?? [];
    if (ls.length < 2) return "";
    const mins = ls.map((l) => {
      const [h, m] = l.hora.split(":").map(Number);
      return h * 60 + m;
    });
    const difs: number[] = [];
    for (let i = 1; i < mins.length; i++) difs.push(mins[i] - mins[i - 1]);
    difs.sort((a, b) => a - b);
    const med = difs[Math.floor(difs.length / 2)];
    if (med <= 0) return "";
    return med < 60 ? `cada ${med} min` : `cada ${Math.round(med / 60)} h`;
  };

  const conDato = Object.keys(detalle.estaciones);
  const inicialPrincipal = conDato.includes("0027015330") ? "0027015330" : conDato[0] ?? "";
  const [principal, setPrincipal] = useState(inicialPrincipal);
  const contrasteInicial = conDato.find((c) => c !== inicialPrincipal) ?? "";
  const [contraste, setContraste] = useState(contrasteInicial);

  const series = useMemo(() => {
    const out = [];
    if (principal && detalle.estaciones[principal]) {
      out.push({
        codigo: principal,
        nombre: nombre(principal),
        color: COLOR_PRINCIPAL,
        punteada: false,
        lecturas: detalle.estaciones[principal],
      });
    }
    if (contraste && contraste !== principal && detalle.estaciones[contraste]) {
      out.push({
        codigo: contraste,
        nombre: nombre(contraste),
        color: COLOR_CONTRASTE,
        punteada: true,
        lecturas: detalle.estaciones[contraste],
      });
    }
    return out;
  }, [principal, contraste, detalle]);

  if (!conDato.length) {
    return (
      <p className="rounded-xl border border-borde bg-superficie p-4 text-sm text-tinta2">
        No hay lecturas registradas para este día en ninguna estación.
      </p>
    );
  }

  const maxDe = (c: string) => {
    const ls = detalle.estaciones[c] ?? [];
    return ls.length ? ls.reduce((a, b) => (b.valor > a.valor ? b : a)) : null;
  };

  return (
    <div>
      <p className="text-sm text-tinta2">Detalle del día</p>
      <h1 className="mt-1 text-2xl font-bold leading-tight text-tinta">
        {fechaLarga(fecha)}
      </h1>

      {/* Leyenda con puntos */}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {series.map((s) => (
          <span key={s.codigo} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="text-tinta">{s.nombre}</span>
            <span className="text-tinta2">· {cadencia(s.codigo)}</span>
          </span>
        ))}
      </div>

      {/* Selectores (si hay más de 2 estaciones con dato) */}
      {conDato.length > 2 && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs text-tinta2">
            Estación
            <select
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              className="mt-1 w-full rounded-md border border-borde bg-tarjeta px-2 py-2 text-sm text-tinta"
            >
              {conDato.map((c) => (
                <option key={c} value={c}>{nombre(c)}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-tinta2">
            Contraste
            <select
              value={contraste}
              onChange={(e) => setContraste(e.target.value)}
              className="mt-1 w-full rounded-md border border-borde bg-tarjeta px-2 py-2 text-sm text-tinta"
            >
              <option value="">(ninguna)</option>
              {conDato.filter((c) => c !== principal).map((c) => (
                <option key={c} value={c}>{nombre(c)}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* PC: gráfico + tarjetas lado a lado */}
      <div className="md:grid md:grid-cols-2 md:gap-6">
        <div className="mt-4 rounded-xl border border-borde bg-superficie p-3">
          <CurvaDia series={series} unidad={unidad} />
        </div>

        <div className="mt-4">
          <p className="text-sm text-tinta2">
            Lecturas reales del {fechaLarga(fecha)}:{" "}
            {series
              .map((s) => `${s.nombre} (sensor ${detalle.sensor_por_estacion?.[s.codigo] ?? "?"})`)
              .join(" y ")}
            .
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {series.map((s) => {
              const m = maxDe(s.codigo);
              return (
                <div key={s.codigo} className="rounded-xl border border-borde bg-tarjeta p-3">
                  <div className="text-xs text-tinta2">{s.nombre}</div>
                  <div className="text-xl font-bold" style={{ color: s.color === COLOR_CONTRASTE ? "#1f1e1d" : s.color }}>
                    {m ? `${m.valor.toFixed(1).replace(".", ",")} ${unidad}` : "—"}
                  </div>
                  {m && <div className="text-xs text-tinta2">a las {m.hora}</div>}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-tinta2">
            Horas tal como vienen en el archivo; la zona horaria no está
            documentada por el publicador.
            {(() => {
              const mp = maxDe(principal);
              return mp
                ? ` El máximo de ${nombre(principal)} este día ocurrió a las ${mp.hora}.`
                : "";
            })()}
          </p>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-tinta2">
        Último dato: {detalle.ultimo_dato ? fechaLarga(detalle.ultimo_dato) : "—"} ·
        Agregados generados el {marcaLegible(detalle.generado_en)}.
      </p>
    </div>
  );
}

function ErrorBloque({ mensaje, status }: { mensaje: string; status?: number }) {
  return (
    <div className="rounded-xl border border-terracota/40 bg-terracota/5 p-4">
      <div className="text-sm font-semibold text-terracota-oscuro">
        No se pudo cargar el detalle{status ? ` (error ${status})` : ""}.
      </div>
      <p className="mt-1 text-xs text-tinta2">{mensaje}</p>
    </div>
  );
}
