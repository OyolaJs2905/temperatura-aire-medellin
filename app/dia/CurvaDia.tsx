"use client";

import { Lectura } from "@/lib/tipos";

type Serie = {
  codigo: string;
  nombre: string;
  color: string;
  lecturas: Lectura[];
};

type Props = {
  series: Serie[];
  unidad: string;
};

// minutos desde medianoche, para ubicar 'HH:MM' en el eje X (0..1440)
function minutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function CurvaDia({ series, unidad }: Props) {
  const conDatos = series.filter((s) => s.lecturas.length > 0);
  if (!conDatos.length) {
    return (
      <p className="text-sm text-slate-400">
        No hay lecturas para este día en las estaciones seleccionadas.
      </p>
    );
  }

  // escala Y común a todas las series mostradas
  const todos = conDatos.flatMap((s) => s.lecturas.map((l) => l.valor));
  const vMin = Math.floor(Math.min(...todos) - 1);
  const vMax = Math.ceil(Math.max(...todos) + 1);
  const rango = vMax - vMin || 1;

  const W = 320;
  const H = 180;
  const padL = 34;
  const padB = 20;
  const padT = 10;
  const padR = 6;
  const areaW = W - padL - padR;
  const areaH = H - padT - padB;

  const x = (min: number) => padL + (min / 1440) * areaW;
  const y = (v: number) => padT + (1 - (v - vMin) / rango) * areaH;

  // líneas horizontales de referencia
  const ticks: number[] = [];
  const paso = rango <= 6 ? 1 : rango <= 15 ? 3 : 5;
  for (let v = Math.ceil(vMin / paso) * paso; v <= vMax; v += paso) ticks.push(v);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
        {/* rejilla y eje Y */}
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(v)}
              y2={y(v)}
              stroke="#1e293b"
              strokeWidth={1}
            />
            <text x={2} y={y(v) + 3} fontSize={9} fill="#64748b">
              {v}
            </text>
          </g>
        ))}
        {/* eje X: cada 6 h */}
        {[0, 6, 12, 18, 24].map((h) => (
          <text
            key={h}
            x={x(h * 60)}
            y={H - 6}
            fontSize={9}
            fill="#64748b"
            textAnchor="middle"
          >
            {h}h
          </text>
        ))}

        {/* curvas */}
        {conDatos.map((s) => {
          const puntos = s.lecturas
            .map((l) => `${x(minutos(l.hora))},${y(l.valor)}`)
            .join(" ");
          // punto del máximo de la serie
          const max = s.lecturas.reduce((a, b) => (b.valor > a.valor ? b : a));
          const mx = x(minutos(max.hora));
          // ancla del texto según cercanía al borde, para que no se salga
          const ancla =
            mx > W - 40 ? "end" : mx < padL + 30 ? "start" : "middle";
          return (
            <g key={s.codigo}>
              <polyline
                points={puntos}
                fill="none"
                stroke={s.color}
                strokeWidth={1.5}
                strokeLinejoin="round"
              />
              <circle cx={mx} cy={y(max.valor)} r={3} fill={s.color} />
              <text
                x={mx}
                y={y(max.valor) - 5}
                fontSize={9}
                fill={s.color}
                textAnchor={ancla}
              >
                {max.valor} {unidad}
              </text>
            </g>
          );
        })}
      </svg>

      {/* leyenda */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {conDatos.map((s) => {
          const max = s.lecturas.reduce((a, b) => (b.valor > a.valor ? b : a));
          return (
            <li key={s.codigo} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-3 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-slate-300">{s.nombre}</span>
              <span className="text-slate-500">
                máx {max.valor} {unidad} ({max.hora})
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        {conDatos.map((s) => `${s.nombre}: ${s.lecturas.length} lecturas`).join(" · ")}.
      </p>
    </div>
  );
}
