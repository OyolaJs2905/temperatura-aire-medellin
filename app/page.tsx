"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Confiabilidad,
  DiaMaximo,
  Estacion,
  MaximoDiario,
  SerieAnual,
} from "@/lib/tipos";
import { usarDatos } from "@/lib/usarDatos";
import { fechaCorta, fechaLarga, marcaLegible, nombreEstacionCorto } from "@/lib/formato";
import { FranjaAnual } from "./FranjaAnual";
import { PanelConfiabilidad } from "./PanelConfiabilidad";
import { NavInferior } from "./NavInferior";

export default function Pagina() {
  const maximo = usarDatos<MaximoDiario>("/api/maximo-diario");
  const serie = usarDatos<SerieAnual>("/api/serie-anual");
  const confi = usarDatos<Confiabilidad>("/api/confiabilidad");

  const fechaDetalle =
    maximo.fase === "listo"
      ? maximo.datos.estaciones
          .flatMap((e) => e.ranking)
          .reduce<DiaMaximo | null>(
            (a, b) => (a && a.maximo >= b.maximo ? a : b),
            null,
          )?.fecha
      : undefined;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 md:max-w-5xl md:px-8 md:py-10">
      <p className="mb-2 text-sm font-medium text-tinta2">1 · Ranking</p>
      <section className="rounded-2xl border border-borde bg-tarjeta p-5 shadow-tarjeta md:p-8">
        {maximo.fase === "cargando" && <Cargando que="el ranking" />}
        {maximo.fase === "error" && (
          <ErrorBloque mensaje={maximo.mensaje} status={maximo.status} />
        )}
        {maximo.fase === "listo" && (
          <Contenido datos={maximo.datos} serie={serie} confi={confi} />
        )}
        <NavInferior fechaDetalle={fechaDetalle} />
      </section>
    </main>
  );
}

type EstadoSerie =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string; status?: number }
  | { fase: "listo"; datos: SerieAnual };

type EstadoConfi =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string; status?: number }
  | { fase: "listo"; datos: Confiabilidad };

function Contenido({
  datos,
  serie,
  confi,
}: {
  datos: MaximoDiario;
  serie: EstadoSerie;
  confi: EstadoConfi;
}) {
  const estaciones = datos.estaciones;
  // Por defecto, Olaya Herrera (la del hallazgo de 33,7 °C); si no está, la primera.
  const porDefecto =
    estaciones.find((e) => e.codigo_estacion === "0027015330")?.codigo_estacion ??
    estaciones[0]?.codigo_estacion ??
    "";
  const [codigo, setCodigo] = useState(porDefecto);
  const estacion =
    estaciones.find((e) => e.codigo_estacion === codigo) ?? estaciones[0];

  const serieEstacion: DiaMaximo[] = useMemo(() => {
    if (serie.fase !== "listo") return [];
    return serie.datos.estaciones[estacion.codigo_estacion] ?? [];
  }, [serie, estacion]);

  const anios = useMemo(() => {
    const set = new Set(serieEstacion.map((d) => Number(d.fecha.slice(0, 4))));
    return [...set].sort((a, b) => b - a);
  }, [serieEstacion]);

  const [anio, setAnio] = useState<number | null>(null);
  const anioValido = anio !== null && anios.includes(anio) ? anio : anios[0] ?? null;

  return (
    <div>
      {/* Encabezado */}
      <p className="text-sm text-tinta2">
        Medellín · {datos.ultimo_dato ? datos.ultimo_dato.slice(0, 4) : "—"} ·
        temperatura del aire
      </p>
      <h1 className="mt-1 text-2xl font-bold leading-tight text-tinta">
        Los días más calurosos del año
      </h1>

      {/* Pastillas de estación */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {estaciones.map((e) => {
          const activo = e.codigo_estacion === estacion.codigo_estacion;
          return (
            <button
              key={e.codigo_estacion}
              onClick={() => setCodigo(e.codigo_estacion)}
              className={
                "rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors " +
                (activo
                  ? "bg-terracota-oscuro text-white"
                  : "border border-borde bg-tarjeta text-tinta hover:bg-superficie")
              }
            >
              {nombreEstacionCorto(e.nombre_estacion)}
            </button>
          );
        })}
      </div>

      {/* Layout: móvil columna; PC dos columnas */}
      <div className="mt-5 md:grid md:grid-cols-2 md:gap-8">
        {/* Columna izquierda: ranking */}
        <div>
          <TablaRanking estacion={estacion} />
          <p className="mt-2 text-xs text-tinta2">
            Desplazá la lista para ver todos los días. Los empates se muestran
            todos, sin cortar en 5.
          </p>
        </div>

        {/* Columna derecha: franja + confiabilidad */}
        <div className="mt-6 md:mt-0">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-tinta">
              Máximo diario del año (huecos en blanco)
            </h2>
            {anioValido !== null && anios.length > 1 && (
              <select
                value={anioValido}
                onChange={(e) => setAnio(Number(e.target.value))}
                className="rounded border border-borde bg-tarjeta px-2 py-1 text-sm text-tinta"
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
                nombreEstacion={nombreEstacionCorto(estacion.nombre_estacion)}
              />
            )}
          </div>

          <div className="mt-6">
            {confi.fase === "cargando" && <Cargando que="la confiabilidad" />}
            {confi.fase === "error" && (
              <ErrorBloque mensaje={confi.mensaje} status={confi.status} />
            )}
            {confi.fase === "listo" && <PanelConfiabilidad datos={confi.datos} />}
          </div>
        </div>
      </div>

      <p className="mt-6 text-xs text-tinta2">
        Serie alimentada por el sensor {estacion.codigo_sensor} ·{" "}
        {estacion.descripcion_sensor.toLowerCase()}. Hora tal como la publica la
        fuente; la zona horaria no está documentada por el publicador.
      </p>
      <p className="mt-2 text-xs text-tinta2">
        Último dato: {datos.ultimo_dato ? fechaLarga(datos.ultimo_dato) : "—"} ·
        Agregados generados el {marcaLegible(datos.generado_en)}.
      </p>
    </div>
  );
}

function TablaRanking({ estacion }: { estacion: Estacion }) {
  const top = estacion.ranking;
  return (
    <div className="max-h-[22rem] overflow-y-auto rounded-xl border border-borde md:max-h-[28rem]">
      <ol>
        {top.map((d, i) => {
          const primero = i === 0;
          const empatado = i > 0 && d.maximo === top[i - 1].maximo;
          return (
            <li key={d.fecha} className={i > 0 ? "border-t border-borde" : ""}>
              <Link
                href={`/dia/${d.fecha}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-superficie"
              >
                <span className={primero ? "font-bold text-tinta" : "text-tinta"}>
                  <span className="text-tinta2">{d.puesto} · </span>
                  {empatado ? "empate · " : ""}
                  {fechaCorta(d.fecha)}
                </span>
                <span
                  className={
                    "font-semibold tabular-nums " +
                    (primero ? "text-terracota" : "text-tinta")
                  }
                >
                  {d.maximo.toFixed(1).replace(".", ",")} {estacion.unidad_medida}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Cargando({ que }: { que: string }) {
  return (
    <div className="mt-4 animate-pulse rounded-xl border border-borde bg-superficie p-4 text-sm text-tinta2">
      Cargando {que}…
    </div>
  );
}

function ErrorBloque({ mensaje, status }: { mensaje: string; status?: number }) {
  return (
    <div className="mt-4 rounded-xl border border-terracota/40 bg-terracota/5 p-4">
      <div className="text-sm font-semibold text-terracota-oscuro">
        No se pudieron cargar los datos{status ? ` (error ${status})` : ""}.
      </div>
      <p className="mt-1 text-xs text-tinta2">{mensaje}</p>
    </div>
  );
}
