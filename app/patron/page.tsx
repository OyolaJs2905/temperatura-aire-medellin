"use client";

import { useMemo, useState } from "react";
import {
  Confiabilidad,
  MaximoDiario,
  PatronMesHora,
  SerieAnual,
} from "@/lib/tipos";
import { usarDatos } from "@/lib/usarDatos";
import { miles, nombreEstacionCorto } from "@/lib/formato";
import { NavInferior } from "../NavInferior";
import { GraficoMes } from "./GraficoMes";
import { GraficoHora } from "./GraficoHora";

// Constantes de presentación (documentadas): el umbral y la base del eje son
// decisiones de diseño del prototipo, no salen del dato.
// El umbral de "días calurosos" se adapta a cada estación: percentil 90 de sus
// máximos diarios, redondeado al entero. Así separa los días calurosos de los
// normales en el rango propio de cada estación (Olaya ~32 °C, Santa Elena ~20 °C)
// y las cifras siempre dicen algo útil. Para Olaya coincide con el 32 °C del
// prototipo.
const PCT_UMBRAL = 0.9;

export default function PaginaPatron() {
  const patron = usarDatos<PatronMesHora>("/api/patron");
  const serie = usarDatos<SerieAnual>("/api/serie-anual");
  const maximo = usarDatos<MaximoDiario>("/api/maximo-diario");
  const confi = usarDatos<Confiabilidad>("/api/confiabilidad");

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 md:max-w-5xl md:px-8 md:py-10">
      <p className="mb-2 text-sm font-medium text-tinta2">3 · Patrón del año</p>
      <section className="rounded-2xl border border-borde bg-tarjeta p-5 shadow-tarjeta md:p-8">
        {(patron.fase === "cargando" || serie.fase === "cargando") && (
          <Cargando />
        )}
        {patron.fase === "error" && (
          <ErrorBloque mensaje={patron.mensaje} status={patron.status} />
        )}
        {patron.fase === "listo" && serie.fase === "listo" && (
          <Contenido
            patron={patron.datos}
            serie={serie.datos}
            maximo={maximo.fase === "listo" ? maximo.datos : null}
            confi={confi.fase === "listo" ? confi.datos : null}
          />
        )}
        <NavInferior />
      </section>
    </main>
  );
}

function Contenido({
  patron,
  serie,
  maximo,
  confi,
}: {
  patron: PatronMesHora;
  serie: SerieAnual;
  maximo: MaximoDiario | null;
  confi: Confiabilidad | null;
}) {
  const codigos = Object.keys(patron.estaciones);
  const porDefecto = codigos.includes("0027015330") ? "0027015330" : codigos[0];
  const [codigo, setCodigo] = useState(porDefecto);
  const [baseEje, setBaseEje] = useState(24);

  const nombre = (c: string) =>
    nombreEstacionCorto(
      maximo?.estaciones.find((e) => e.codigo_estacion === c)?.nombre_estacion ?? c,
    );
  const unidad =
    maximo?.estaciones.find((e) => e.codigo_estacion === codigo)?.unidad_medida ??
    "°C";
  const sensor = patron.sensor_por_estacion?.[codigo] ?? "—";

  const datosEst = patron.estaciones[codigo];
  const serieEst = serie.estaciones[codigo] ?? [];

  // Umbral de "día caluroso" para esta estación: percentil 90 de sus máximos,
  // redondeado al entero. Se recalcula al cambiar de estación.
  const umbral = useMemo(() => {
    if (!serieEst.length) return 0;
    const ordenados = serieEst.map((d) => d.maximo).sort((a, b) => a - b);
    const idx = Math.min(ordenados.length - 1, Math.floor(ordenados.length * PCT_UMBRAL));
    return Math.round(ordenados[idx]);
  }, [serieEst]);

  // Días con máximo >= umbral, partidos en ene-abr vs may-nov.
  const { friosDias, calientesDias } = useMemo(() => {
    let frios = 0;
    let calientes = 0;
    for (const d of serieEst) {
      if (d.maximo >= umbral) {
        const mes = Number(d.fecha.slice(5, 7));
        if (mes <= 4) frios++;
        else if (mes <= 11) calientes++;
      }
    }
    return { friosDias: frios, calientesDias: calientes };
  }, [serieEst, umbral]);

  // Meses con menos días de datos (asterisco): los que están por debajo de la
  // mediana de días/mes entre los meses con dato.
  const mesesAsterisco = useMemo(() => {
    const conDato = datosEst.por_mes.filter((m) => m.dias > 0);
    if (!conDato.length) return new Set<number>();
    const dias = conDato.map((m) => m.dias).sort((a, b) => a - b);
    const mediana = dias[Math.floor(dias.length / 2)];
    const set = new Set<number>();
    for (const m of conDato) if (m.dias < mediana * 0.85) set.add(m.mes);
    return set;
  }, [datosEst]);

  // Franja horaria del pico: la ventana de 4 horas consecutivas donde cae el
  // mayor número de máximos diarios. Se deriva de los datos de la estación (no
  // es fija), junto con la proporción de máximos que caen en esa franja.
  const { picoDesde, picoHasta, pct10 } = useMemo(() => {
    const porHora = datosEst.por_hora;
    const total = porHora.reduce((s, h) => s + h.dias, 0);
    if (!total) return { picoDesde: 0, picoHasta: 0, pct10: 0 };
    const VENTANA = 4;
    let mejorInicio = 0;
    let mejorSuma = -1;
    for (let inicio = 0; inicio + VENTANA <= 24; inicio++) {
      const suma = porHora
        .slice(inicio, inicio + VENTANA)
        .reduce((s, h) => s + h.dias, 0);
      if (suma > mejorSuma) {
        mejorSuma = suma;
        mejorInicio = inicio;
      }
    }
    const desde = mejorInicio;
    const hasta = mejorInicio + VENTANA - 1;
    return { picoDesde: desde, picoHasta: hasta, pct10: Math.round((mejorSuma / total) * 10) };
  }, [datosEst]);

  const totalDias = serieEst.length;

  return (
    <div>
      <p className="text-sm text-tinta2">Patrón del año · {nombre(codigo)}</p>
      <h1 className="mt-1 text-2xl font-bold leading-tight text-tinta">
        El calor llega después de abril
      </h1>

      {/* Selector de estación (pastillas) */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {codigos.map((c) => {
          const activo = c === codigo;
          return (
            <button
              key={c}
              onClick={() => setCodigo(c)}
              className={
                "rounded-lg px-4 py-2 text-sm font-semibold transition-colors " +
                (activo
                  ? "bg-terracota-oscuro text-white"
                  : "border border-borde bg-tarjeta text-tinta hover:bg-superficie")
              }
            >
              {nombre(c)}
            </button>
          );
        })}
      </div>

      {/* Dos tarjetas de cifra */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Cifra numero={friosDias} texto={`días de ${umbral} °C o más entre enero y abril`} />
        <Cifra
          numero={calientesDias}
          texto={`días de ${umbral} °C o más entre mayo y noviembre`}
          resaltado
        />
      </div>

      {/* PC: dos columnas para los dos gráficos */}
      <div className="md:grid md:grid-cols-2 md:gap-6">
        {/* Temperatura máxima por mes */}
        <div className="mt-5 rounded-xl border border-borde bg-superficie p-4">
          <h2 className="text-sm font-semibold text-tinta">
            Temperatura máxima por mes
          </h2>
          <div className="mt-3">
            <GraficoMes
              meses={datosEst.por_mes}
              umbral={umbral}
              mesesConAsterisco={mesesAsterisco}
              unidad={unidad}
              onBase={setBaseEje}
            />
          </div>
          <p className="mt-3 text-xs text-tinta2">
            Barra: máxima diaria promedio (eje desde {baseEje} °C). Punto:
            máximo del mes. * mes con menos días de datos.
          </p>
        </div>

        {/* Hora en que ocurre el máximo del día */}
        <div className="mt-5 rounded-xl border border-borde bg-superficie p-4">
          <h2 className="text-sm font-semibold text-tinta">
            Hora en que ocurre el máximo del día
          </h2>
          <div className="mt-3">
            <GraficoHora
              horas={datosEst.por_hora}
              horaPicoDesde={picoDesde}
              horaPicoHasta={picoHasta}
            />
          </div>
          <p className="mt-3 text-xs text-tinta2">
            {pct10} de cada 10 máximos diarios caen entre las {picoDesde} y las{" "}
            {picoHasta} h, hora tal como viene en el archivo.
          </p>
        </div>
      </div>

      {confi && (
        <p className="mt-5 text-xs text-tinta2">
          Sensor {sensor}, {miles(totalDias)} días con datos. Limpieza previa:{" "}
          {confi.rechazados.por_motivo
            .map((m) => `${miles(m.filas)} ${m.motivo === "duplicado_exacto" ? "duplicados" : "picos descartados"}`)
            .join(" y ")}
          .
        </p>
      )}
    </div>
  );
}

function Cifra({
  numero,
  texto,
  resaltado,
}: {
  numero: number;
  texto: string;
  resaltado?: boolean;
}) {
  return (
    <div className="rounded-xl border border-borde bg-superficie p-4">
      <div
        className={
          "text-3xl font-bold " + (resaltado ? "text-terracota" : "text-tinta")
        }
      >
        {numero}
      </div>
      <div className="mt-1 text-xs text-tinta2">{texto}</div>
    </div>
  );
}

function Cargando() {
  return (
    <div className="animate-pulse rounded-xl border border-borde bg-superficie p-4 text-sm text-tinta2">
      Cargando el patrón del año…
    </div>
  );
}

function ErrorBloque({ mensaje, status }: { mensaje: string; status?: number }) {
  return (
    <div className="rounded-xl border border-terracota/40 bg-terracota/5 p-4">
      <div className="text-sm font-semibold text-terracota-oscuro">
        No se pudo cargar el patrón{status ? ` (error ${status})` : ""}.
      </div>
      <p className="mt-1 text-xs text-tinta2">{mensaje}</p>
    </div>
  );
}
