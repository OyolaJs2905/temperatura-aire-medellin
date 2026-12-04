"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { DetalleDia, MaximoDiario } from "@/lib/tipos";
import { usarDatos } from "@/lib/usarDatos";
import { fechaLarga, marcaLegible, nombreEstacionCorto } from "@/lib/formato";
import { CurvaDia } from "../CurvaDia";

const COLOR_PRINCIPAL = "#fbbf24"; // ámbar
const COLOR_CONTRASTE = "#60a5fa"; // azul

export default function PaginaDia({
  params,
}: {
  params: Promise<{ fecha: string }>;
}) {
  const { fecha } = use(params);
  const catalogo = usarDatos<MaximoDiario>("/api/maximo-diario");
  const detalle = usarDatos<DetalleDia>(`/api/detalle-dia?fecha=${fecha}`);

  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-6">
      <Link href="/" className="text-sm text-amber-400 hover:underline">
        ← Volver al ranking
      </Link>

      <h1 className="mt-3 text-xl font-bold leading-tight text-slate-50">
        {fechaLarga(fecha)}
      </h1>
      <p className="mt-1 text-sm text-slate-400">
        Curva de lecturas del día, con el máximo marcado. Comparación entre
        estaciones.
      </p>

      {(catalogo.fase === "cargando" || detalle.fase === "cargando") && (
        <div className="mt-5 animate-pulse rounded-lg border border-slate-700 bg-slate-800/40 p-4 text-sm text-slate-400">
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
        <Detalle catalogo={catalogo.datos} detalle={detalle.datos} />
      )}
    </main>
  );
}

function Detalle({
  catalogo,
  detalle,
}: {
  catalogo: MaximoDiario;
  detalle: DetalleDia;
}) {
  const unidad = catalogo.estaciones[0]?.unidad_medida ?? "°C";
  const nombre = (cod: string) =>
    nombreEstacionCorto(
      catalogo.estaciones.find((e) => e.codigo_estacion === cod)
        ?.nombre_estacion ?? cod,
    );

  // estaciones que tienen lecturas este día
  const conDato = Object.keys(detalle.estaciones);

  const [principal, setPrincipal] = useState(conDato[0] ?? "");
  // contraste por defecto: la primera estación distinta a la principal
  const contrasteInicial = conDato.find((c) => c !== (conDato[0] ?? "")) ?? "";
  const [contraste, setContraste] = useState(contrasteInicial);

  const series = useMemo(() => {
    const out = [];
    if (principal && detalle.estaciones[principal]) {
      out.push({
        codigo: principal,
        nombre: nombre(principal),
        color: COLOR_PRINCIPAL,
        lecturas: detalle.estaciones[principal],
      });
    }
    if (
      contraste &&
      contraste !== principal &&
      detalle.estaciones[contraste]
    ) {
      out.push({
        codigo: contraste,
        nombre: nombre(contraste),
        color: COLOR_CONTRASTE,
        lecturas: detalle.estaciones[contraste],
      });
    }
    return out;
  }, [principal, contraste, detalle]);

  if (!conDato.length) {
    return (
      <p className="mt-5 rounded-lg border border-slate-700 bg-slate-800/40 p-4 text-sm text-slate-400">
        No hay lecturas registradas para este día en ninguna estación.
      </p>
    );
  }

  return (
    <section className="mt-5">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-slate-400">
          Estación
          <select
            value={principal}
            onChange={(e) => setPrincipal(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-2 py-2 text-sm text-slate-100"
          >
            {conDato.map((c) => (
              <option key={c} value={c}>
                {nombre(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Contraste
          <select
            value={contraste}
            onChange={(e) => setContraste(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-2 py-2 text-sm text-slate-100"
          >
            <option value="">(ninguna)</option>
            {conDato
              .filter((c) => c !== principal)
              .map((c) => (
                <option key={c} value={c}>
                  {nombre(c)}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-lg border border-slate-700 bg-slate-800/40 p-3">
        <CurvaDia series={series} unidad={unidad} />
      </div>

      <p className="mt-4 rounded border border-slate-700 bg-slate-800/40 p-3 text-xs text-slate-400">
        Hora tal como la publica la fuente; la zona horaria no está documentada
        por el publicador.{" "}
        {series
          .map((s) => `${s.nombre}: sensor ${detalle.sensor_por_estacion[s.codigo] ?? "?"}`)
          .join(" · ")}
        .
      </p>
      <p className="mt-3 text-[11px] text-slate-500">
        Último dato: {detalle.ultimo_dato ? fechaLarga(detalle.ultimo_dato) : "—"}{" "}
        · Agregados generados el {marcaLegible(detalle.generado_en)}.
      </p>
    </section>
  );
}

function ErrorBloque({
  mensaje,
  status,
}: {
  mensaje: string;
  status?: number;
}) {
  return (
    <div className="mt-5 rounded-lg border border-rose-800 bg-rose-950/40 p-4">
      <div className="text-sm font-semibold text-rose-200">
        No se pudo cargar el detalle{status ? ` (error ${status})` : ""}.
      </div>
      <p className="mt-1 text-xs text-rose-300/80">{mensaje}</p>
    </div>
  );
}
