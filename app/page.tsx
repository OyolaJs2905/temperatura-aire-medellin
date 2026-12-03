"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Confiabilidad,
  DiaMaximo,
  Estacion,
  MaximoDiario,
  PatronMesHora,
  SerieAnual,
} from "@/lib/tipos";
import { usarDatos } from "@/lib/usarDatos";
import {
  fechaLarga,
  marcaLegible,
  miles,
  nombreEstacionCorto,
} from "@/lib/formato";
import { FranjaAnual } from "./FranjaAnual";
import { PanelConfiabilidad } from "./PanelConfiabilidad";
import { PatronAnual } from "./PatronAnual";

export default function Pagina() {
  const maximo = usarDatos<MaximoDiario>("/api/maximo-diario");
  const serie = usarDatos<SerieAnual>("/api/serie-anual");
  const patron = usarDatos<PatronMesHora>("/api/patron");
  const confi = usarDatos<Confiabilidad>("/api/confiabilidad");

  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-6">
      <header>
        <h1 className="text-xl font-bold leading-tight text-slate-50">
          Días más calurosos de Medellín
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Ranking por estación y qué tan confiable es la cifra. Fuente: IDEAM
          (datos.gov.co).
        </p>
      </header>

      {maximo.fase === "cargando" && <Cargando que="el ranking" />}
      {maximo.fase === "error" && (
        <ErrorBloque mensaje={maximo.mensaje} status={maximo.status} />
      )}
      {maximo.fase === "listo" && (
        <Ranking datos={maximo.datos} serie={serie} patron={patron} />
      )}

      <div className="mt-6">
        {confi.fase === "cargando" && <Cargando que="la confiabilidad" />}
        {confi.fase === "error" && (
          <ErrorBloque mensaje={confi.mensaje} status={confi.status} />
        )}
        {confi.fase === "listo" && <PanelConfiabilidad datos={confi.datos} />}
      </div>
    </main>
  );
}

type EstadoSerie =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string; status?: number }
  | { fase: "listo"; datos: SerieAnual };

type EstadoPatron =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string; status?: number }
  | { fase: "listo"; datos: PatronMesHora };

function Ranking({
  datos,
  serie,
  patron,
}: {
  datos: MaximoDiario;
  serie: EstadoSerie;
  patron: EstadoPatron;
}) {
  const estaciones = datos.estaciones;
  const [codigo, setCodigo] = useState(estaciones[0]?.codigo_estacion ?? "");
  const estacion =
    estaciones.find((e) => e.codigo_estacion === codigo) ?? estaciones[0];

  // serie de la estación seleccionada (vacía mientras carga o si falla)
  const serieEstacion: DiaMaximo[] = useMemo(() => {
    if (serie.fase !== "listo") return [];
    return serie.datos.estaciones[estacion.codigo_estacion] ?? [];
  }, [serie, estacion]);

  // años disponibles de la estación, de más reciente a más antiguo
  const anios = useMemo(() => {
    const set = new Set(serieEstacion.map((d) => Number(d.fecha.slice(0, 4))));
    return [...set].sort((a, b) => b - a);
  }, [serieEstacion]);

  const [anio, setAnio] = useState<number | null>(null);
  // año efectivo: el elegido si sigue válido, si no el más reciente disponible
  const anioValido =
    anio !== null && anios.includes(anio) ? anio : anios[0] ?? null;

  return (
    <section className="mt-5">
      {/* Selector de estación */}
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-400">
        Estación
      </label>
      <select
        value={estacion.codigo_estacion}
        onChange={(e) => setCodigo(e.target.value)}
        className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100"
      >
        {estaciones.map((e) => (
          <option key={e.codigo_estacion} value={e.codigo_estacion}>
            {nombreEstacionCorto(e.nombre_estacion)}
          </option>
        ))}
      </select>

      <p className="mt-2 text-xs text-slate-500">
        Serie alimentada por el sensor {estacion.codigo_sensor} ·{" "}
        {estacion.descripcion_sensor.toLowerCase()}. Datos del{" "}
        {estacion.primer_dia ? fechaLarga(estacion.primer_dia) : "—"} al{" "}
        {estacion.ultimo_dia ? fechaLarga(estacion.ultimo_dia) : "—"} (
        {miles(estacion.total_dias)} días con dato).
      </p>

      {/* Franja anual */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            Máximo diario del año
          </h2>
          {anioValido !== null && (
            <select
              value={anioValido}
              onChange={(e) => setAnio(Number(e.target.value))}
              className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm text-slate-100"
            >
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="mt-2">
          {serie.fase === "cargando" && <Cargando que="la franja del año" />}
          {serie.fase === "error" && (
            <ErrorBloque mensaje={serie.mensaje} status={serie.status} />
          )}
          {serie.fase === "listo" && anioValido !== null && (
            <FranjaAnual
              anio={anioValido}
              serie={serieEstacion}
              unidad={estacion.unidad_medida}
            />
          )}
        </div>
      </div>

      {/* Ranking con empates */}
      <div className="mt-6">
        <h2 className="text-base font-semibold text-slate-100">
          Días más calurosos
        </h2>
        <p className="text-xs text-slate-500">
          Todos los empates se muestran; no se corta en 5.
        </p>
        <TablaRanking estacion={estacion} />
      </div>

      {/* Patrón del año (Etapa 5) */}
      <div className="mt-6">
        {patron.fase === "cargando" && <Cargando que="el patrón del año" />}
        {patron.fase === "error" && (
          <ErrorBloque mensaje={patron.mensaje} status={patron.status} />
        )}
        {patron.fase === "listo" && (
          <PatronAnual
            patron={patron.datos}
            codigoEstacion={estacion.codigo_estacion}
            unidad={estacion.unidad_medida}
          />
        )}
      </div>

      <NotaZonaHoraria />
      <Generado generado={datos.generado_en} ultimo={datos.ultimo_dato} />
    </section>
  );
}

function TablaRanking({ estacion }: { estacion: Estacion }) {
  const top = estacion.ranking;
  const maxValor = top[0]?.maximo ?? 1;
  const minValor = top[top.length - 1]?.maximo ?? 0;
  const rango = maxValor - minValor || 1;

  return (
    <ol className="mt-2 space-y-1.5">
      {top.map((d) => {
        const ancho = 30 + 70 * ((d.maximo - minValor) / rango);
        return (
          <li key={d.fecha}>
            <Link
              href={`/dia/${d.fecha}`}
              className="grid grid-cols-[2rem_1fr_auto] items-center gap-2 rounded text-sm hover:bg-slate-800/50"
            >
              <span className="text-right font-mono text-slate-500">
                {d.puesto}
              </span>
              <span className="relative overflow-hidden rounded bg-slate-800">
                <span
                  className="absolute inset-y-0 left-0 bg-amber-500/25"
                  style={{ width: `${ancho}%` }}
                />
                <span className="relative px-2 py-1 text-slate-200">
                  {fechaLarga(d.fecha)}{" "}
                  <span className="text-xs text-slate-500">({d.hora_maximo})</span>
                </span>
              </span>
              <span className="pr-1 font-mono font-semibold text-amber-300">
                {d.maximo} {estacion.unidad_medida}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function NotaZonaHoraria() {
  return (
    <p className="mt-5 rounded border border-slate-700 bg-slate-800/40 p-3 text-xs text-slate-400">
      Hora tal como la publica la fuente; la zona horaria no está documentada por
      el publicador.
    </p>
  );
}

function Generado({
  generado,
  ultimo,
}: {
  generado: string;
  ultimo: string | null;
}) {
  return (
    <p className="mt-3 text-[11px] text-slate-500">
      Último dato: {ultimo ? fechaLarga(ultimo) : "—"} · Agregados generados el{" "}
      {marcaLegible(generado)}.
    </p>
  );
}

function Cargando({ que }: { que: string }) {
  return (
    <div className="mt-5 animate-pulse rounded-lg border border-slate-700 bg-slate-800/40 p-4 text-sm text-slate-400">
      Cargando {que}…
    </div>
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
        No se pudieron cargar los datos
        {status ? ` (error ${status})` : ""}.
      </div>
      <p className="mt-1 text-xs text-rose-300/80">{mensaje}</p>
    </div>
  );
}
