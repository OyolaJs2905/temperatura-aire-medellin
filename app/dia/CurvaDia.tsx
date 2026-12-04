"use client";

import { Lectura } from "@/lib/tipos";

type Serie = {
  codigo: string;
  nombre: string;
  color: string;
  punteada: boolean;
  lecturas: Lectura[];
};

type Props = {
  series: Serie[];
  unidad: string;
};

function minutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function CurvaDia({ series, unidad }: Props) {
  const conDatos = series.filter((s) => s.lecturas.length > 0);
  if (!conDatos.length) {
    return (
      <p className="text-sm text-tinta2">
        No hay lecturas para este día en las estaciones seleccionadas.
      </p>
    );
  }

  const todos = conDatos.flatMap((s) => s.lecturas.map((l) => l.valor));
  const vMin = Math.floor(Math.min(...todos) - 1);
  const vMax = Math.ceil(Math.max(...todos) + 1);
  const rango = vMax - vMin || 1;

  const W = 340;
  const H = 180;
  const padL = 26;
  const padB = 20;
  const padT = 16;
  const padR = 6;
  const areaW = W - padL - padR;
  const areaH = H - padT - padB;

  const x = (min: number) => padL + (min / 1440) * areaW;
  const y = (v: number) => padT + (1 - (v - vMin) / rango) * areaH;

  // dos marcas Y redondeadas
  const ticks = [vMin + Math.round(rango * 0.25), vMin + Math.round(rango * 0.85)];

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* rejilla Y */}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e7e5df" strokeWidth={1} />
            <text x={2} y={y(v) + 3} fontSize={9} fill="#6b6a68">
              {v}°
            </text>
          </g>
        ))}
        {/* eje X */}
        {[0, 8, 16, 24].map((h) => (
          <text key={h} x={x(h * 60)} y={H - 6} fontSize={9} fill="#6b6a68" textAnchor="middle">
            {h} h
          </text>
        ))}

        {conDatos.map((s) => {
          const puntos = s.lecturas.map((l) => `${x(minutos(l.hora))},${y(l.valor)}`).join(" ");
          const max = s.lecturas.reduce((a, b) => (b.valor > a.valor ? b : a));
          const mx = x(minutos(max.hora));
          const ancla = mx > W - 70 ? "end" : "middle";
          return (
            <g key={s.codigo}>
              <polyline
                points={puntos}
                fill="none"
                stroke={s.color}
                strokeWidth={1.6}
                strokeLinejoin="round"
                strokeDasharray={s.punteada ? "4 3" : undefined}
              />
              <circle cx={mx} cy={y(max.valor)} r={3} fill={s.color} />
              {/* etiqueta del máximo solo para la serie no punteada (la principal) */}
              {!s.punteada && (
                <text x={mx} y={y(max.valor) - 6} fontSize={9.5} fontWeight="600" fill={s.color} textAnchor={ancla}>
                  máx. {max.valor.toFixed(1).replace(".", ",")} {unidad} · {max.hora}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
