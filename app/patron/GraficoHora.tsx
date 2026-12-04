"use client";

import { PatronHora } from "@/lib/tipos";

type Props = {
  horas: PatronHora[]; // 24 entradas
  horaPicoDesde: number; // inicio del rango destacado (p. ej. 17)
  horaPicoHasta: number; // fin inclusive (p. ej. 20)
};

export function GraficoHora({ horas, horaPicoDesde, horaPicoHasta }: Props) {
  const maxConteo = Math.max(...horas.map((h) => h.dias), 1);

  return (
    <div>
      <div className="flex items-end gap-[2px]" style={{ height: "70px" }}>
        {horas.map((h) => {
          const alto = (h.dias / maxConteo) * 100;
          const pico = h.hora >= horaPicoDesde && h.hora <= horaPicoHasta;
          return (
            <div
              key={h.hora}
              className="flex h-full flex-1 items-end"
              title={`${String(h.hora).padStart(2, "0")}:00 — ${h.dias} días`}
            >
              <div
                className="w-full rounded-t-sm"
                style={{
                  height: `${Math.max(alto, h.dias > 0 ? 2 : 0)}%`,
                  backgroundColor: pico ? "#b5451f" : "#e8c3af",
                }}
              />
            </div>
          );
        })}
      </div>
      {/* eje de horas: 0, 6, 12, 18, 23 */}
      <div className="relative mt-1 h-4 text-[10px] text-tinta2">
        {[0, 6, 12, 18, 23].map((h) => (
          <span
            key={h}
            className="absolute"
            style={{
              left: `${(h / 23) * 100}%`,
              transform: h === 0 ? "none" : h === 23 ? "translateX(-100%)" : "translateX(-50%)",
            }}
          >
            {h} h
          </span>
        ))}
      </div>
    </div>
  );
}
