"use client";

import { useEffect, useState } from "react";

type Estado<T> =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string; status?: number }
  | { fase: "listo"; datos: T };

/**
 * Carga un endpoint JSON del servidor con estados de carga/error.
 * En 503 (fuente caída) extrae el mensaje claro del cuerpo para mostrarlo.
 */
export function usarDatos<T>(url: string): Estado<T> {
  const [estado, setEstado] = useState<Estado<T>>({ fase: "cargando" });

  useEffect(() => {
    let vivo = true;
    setEstado({ fase: "cargando" });

    (async () => {
      try {
        const r = await fetch(url);
        if (!r.ok) {
          let mensaje = `El servidor respondió ${r.status}.`;
          try {
            const cuerpo = await r.json();
            if (cuerpo?.mensaje) mensaje = cuerpo.mensaje;
          } catch {
            // cuerpo no-JSON: dejamos el mensaje por defecto
          }
          if (vivo) setEstado({ fase: "error", mensaje, status: r.status });
          return;
        }
        const datos = (await r.json()) as T;
        if (vivo) setEstado({ fase: "listo", datos });
      } catch (e) {
        if (vivo) {
          setEstado({
            fase: "error",
            mensaje:
              "No se pudo contactar al servidor. Revisá que esté corriendo (npm run dev).",
          });
        }
      }
    })();

    return () => {
      vivo = false;
    };
  }, [url]);

  return estado;
}
