"use client";

import { DiaMaximo } from "@/lib/tipos";
import { diaDelAnio, diasDelAnio, fechaLarga } from "@/lib/formato";

type Props = {
  anio: number;
  serie: DiaMaximo[];
  unidad: string;
  nombreEstacion: string;
};

// Color de cada barra según temperatura: de terracota claro a terracota fuerte.
function color(valor: number, min: number, max: number): string {
  if (max <= min) return "#c6613a";
  const t = Math.min(1, Math.max(0, (valor - min) / (max - min)));
  // mezcla de terracota claro (#e8c3af) a terracota oscuro (#9a3412)
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  const r = lerp(0xe8, 0x9a);
  const g = lerp(0xc3, 0x34);
  const b = lerp(0xaf, 0x12);
  return `rgb(${r},${g},${b})`;
}

export function FranjaAnual({ anio, serie, unidad, nombreEstacion }: Props) {
  const delAnio = serie.filter((d) => d.fecha.startsWith(String(anio)));
  const total = diasDelAnio(anio);

  const porIndice = new Map<number, DiaMaximo>();
  for (const d of delAnio) porIndice.set(diaDelAnio(d.fecha), d);

  const valores = delAnio.map((d) => d.maximo);
  const min = valores.length ? Math.min(...valores) : 0;
  const max = valores.length ? Math.max(...valores) : 1;

  const diasConDato = delAnio.length;
  const anchoCelda = 100 / total;

  // día más caluroso del año (para la marca)
  const top = delAnio.reduce<DiaMaximo | null>(
    (a, b) => (a && a.maximo >= b.maximo ? a : b),
    null,
  );
  const idxTop = top ? diaDelAnio(top.fecha) : -1;

  return (
    <div>
      <div className="relative h-14 w-full overflow-hidden rounded-lg bg-superficie">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
          {Array.from({ length: total }, (_, i) => {
            const d = porIndice.get(i);
            if (!d) return null; // hueco: en blanco
            return (
              <rect
                key={i}
                x={i * anchoCelda}
                y={0}
                width={anchoCelda * 1.1}
                height={100}
                fill={color(d.maximo, min, max)}
              >
                <title>{`${fechaLarga(d.fecha)}: ${d.maximo} ${unidad}`}</title>
              </rect>
            );
          })}
          {/* marca del día más caluroso */}
          {idxTop >= 0 && (
            <rect x={idxTop * anchoCelda} y={0} width={0.5} height={100} fill="#1f1e1d" />
          )}
        </svg>
      </div>

      {/* eje: ene — (día top) — dic */}
      <div className="relative mt-1 h-4 text-[11px] text-tinta2">
        <span className="absolute left-0">ene</span>
        {top && (
          <span
            className="absolute -translate-x-1/2"
            style={{ left: `${(idxTop / total) * 100}%` }}
          >
            {fechaCortaDia(top.fecha)}
          </span>
        )}
        <span className="absolute right-0">dic</span>
      </div>

      <p className="mt-2 text-sm text-tinta2">
        Máximo diario de {nombreEstacion}; en blanco, días sin datos.
      </p>
    </div>
  );
}

// '2026-05-20' -> '20 may'
function fechaCortaDia(iso: string): string {
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const [, m, d] = iso.split("-");
  return `${Number(d)} ${meses[Number(m) - 1]}`;
}
