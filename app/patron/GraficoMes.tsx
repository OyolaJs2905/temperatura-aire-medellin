"use client";

import { useEffect } from "react";
import { PatronMes } from "@/lib/tipos";

type Props = {
  meses: PatronMes[]; // 12 entradas
  umbral: number; // línea de referencia (p. ej. 32)
  mesesConAsterisco: Set<number>; // meses con menos días de datos
  unidad: string;
  onBase?: (base: number) => void; // informa la base del eje usada
};

const ETIQUETAS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function GraficoMes({ meses, umbral, mesesConAsterisco, unidad, onBase }: Props) {
  const conDato = meses.filter((m) => m.dias > 0);

  // Base del eje adaptada a los datos: un par de grados por debajo del menor
  // promedio mensual, redondeado hacia abajo. Así el eje no empieza en 0
  // (resalta las diferencias, como el prototipo) pero nunca corta las barras,
  // sea cual sea la estación (Santa Elena ~16-22, Olaya ~28-31).
  // Se calcula antes del early return para que los hooks no queden condicionados.
  const minProm = conDato.length
    ? Math.min(...conDato.map((m) => m.promedio_maximo ?? Infinity))
    : 0;
  const base = Math.max(0, Math.floor(minProm - 2));

  useEffect(() => {
    onBase?.(base);
  }, [base, onBase]);

  if (!conDato.length) return null;

  // tope del eje: por encima del mayor máximo y del umbral si aplica
  const maxMax = Math.max(...conDato.map((m) => m.maximo ?? 0));
  const tope = Math.ceil(Math.max(maxMax, base + 1) + 1);
  const rango = tope - base || 1;

  const mostrarUmbral = umbral > base && umbral < tope;

  const W = 340;
  const H = 150;
  const padT = 14;
  const padB = 0;
  const areaH = H - padT - padB;
  const n = 12;
  const slot = W / n;
  const anchoBarra = slot * 0.6;

  const y = (v: number) => padT + (1 - (v - base) / rango) * areaH;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 2}`} className="w-full">
        {/* línea de referencia del umbral (solo si cae dentro del rango) */}
        {mostrarUmbral && (
          <>
            <line
              x1={0}
              x2={W}
              y1={y(umbral)}
              y2={y(umbral)}
              stroke="#1f1e1d"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <text x={W} y={y(umbral) - 3} fontSize={10} fill="#6b6a68" textAnchor="end">
              {umbral}°C
            </text>
          </>
        )}

        {meses.map((m, i) => {
          const cx = i * slot + slot / 2;
          if (m.dias === 0 || m.promedio_maximo === null) return null;
          const prom = m.promedio_maximo;
          const alturaBarra = y(prom);
          const caliente = m.mes >= 5 && m.mes <= 11; // may-nov en terracota
          return (
            <g key={m.mes}>
              {/* barra = promedio del máximo diario */}
              <rect
                x={cx - anchoBarra / 2}
                y={alturaBarra}
                width={anchoBarra}
                height={H - padB - alturaBarra}
                rx={1.5}
                fill={caliente ? "#b5451f" : "#e8c3af"}
              />
              {/* punto = máximo del mes */}
              {m.maximo !== null && (
                <circle cx={cx} cy={y(m.maximo)} r={2.6} fill="#1f1e1d" />
              )}
            </g>
          );
        })}
      </svg>

      {/* etiquetas de meses + promedio */}
      <div className="mt-1 grid grid-cols-12 text-center text-[10px] leading-tight text-tinta2">
        {meses.map((m) => (
          <div key={m.mes}>
            <div>
              {ETIQUETAS[m.mes - 1]}
              {mesesConAsterisco.has(m.mes) ? "*" : ""}
            </div>
            <div className="font-semibold text-tinta">
              {m.promedio_maximo === null
                ? "—"
                : m.promedio_maximo.toFixed(1).replace(".", ",")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
