"use client";

import { DiaMaximo } from "@/lib/tipos";
import { MESES_CORTOS, diaDelAnio, diasDelAnio, fechaLarga } from "@/lib/formato";

type Props = {
  anio: number;
  serie: DiaMaximo[]; // máximos diarios de TODA la estación (filtramos por año aquí)
  unidad: string;
};

// Escala de color por temperatura. Devuelve un color CSS o null (hueco = sin barra).
function color(valor: number, min: number, max: number): string {
  if (max <= min) return "hsl(25 85% 55%)";
  const t = Math.min(1, Math.max(0, (valor - min) / (max - min)));
  // de amarillo (frío relativo) a rojo (caliente)
  const hue = 48 - 48 * t; // 48=ámbar -> 0=rojo
  const light = 62 - 22 * t; // más caliente = más oscuro
  return `hsl(${hue} 90% ${light}%)`;
}

export function FranjaAnual({ anio, serie, unidad }: Props) {
  const delAnio = serie.filter((d) => d.fecha.startsWith(String(anio)));
  const total = diasDelAnio(anio);

  // mapa índice-de-día -> dato
  const porIndice = new Map<number, DiaMaximo>();
  for (const d of delAnio) porIndice.set(diaDelAnio(d.fecha), d);

  const valores = delAnio.map((d) => d.maximo);
  const min = valores.length ? Math.min(...valores) : 0;
  const max = valores.length ? Math.max(...valores) : 1;

  const anchoCelda = 100 / total; // porcentaje
  const diasConDato = delAnio.length;
  const huecos = total - diasConDato;

  // posiciones de los primeros de mes para las etiquetas
  const marcasMes: { x: number; etiqueta: string }[] = [];
  for (let m = 0; m < 12; m++) {
    const idx = diaDelAnio(`${anio}-${String(m + 1).padStart(2, "0")}-01`);
    marcasMes.push({ x: (idx / total) * 100, etiqueta: MESES_CORTOS[m] });
  }

  return (
    <div>
      <div
        className="relative h-16 w-full overflow-hidden rounded bg-slate-800"
        role="img"
        aria-label={`Máximo diario de ${anio}. ${diasConDato} días con dato, ${huecos} días en blanco por falta de datos.`}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          {/* una barra por día; los huecos simplemente no se dibujan (quedan en el fondo) */}
          {Array.from({ length: total }, (_, i) => {
            const d = porIndice.get(i);
            if (!d) return null; // hueco: en blanco
            const t = (d.maximo - min) / (max - min || 1);
            const alto = 25 + 75 * (Number.isFinite(t) ? t : 0.5);
            return (
              <rect
                key={i}
                x={i * anchoCelda}
                y={100 - alto}
                width={anchoCelda}
                height={alto}
                fill={color(d.maximo, min, max)}
              >
                <title>{`${fechaLarga(d.fecha)}: ${d.maximo} ${unidad} (máx ${d.hora_maximo})`}</title>
              </rect>
            );
          })}
        </svg>
      </div>

      {/* etiquetas de meses */}
      <div className="relative mt-1 h-4 w-full text-[10px] text-slate-500">
        {marcasMes.map((m) => (
          <span
            key={m.etiqueta}
            className="absolute"
            style={{ left: `${m.x}%` }}
          >
            {m.etiqueta}
          </span>
        ))}
      </div>

      <p className="mt-1 text-xs text-slate-400">
        {diasConDato} días con dato · {huecos} en blanco por falta de datos. Cada
        barra es el máximo de ese día; más alta y más roja = más calor.
      </p>
    </div>
  );
}
