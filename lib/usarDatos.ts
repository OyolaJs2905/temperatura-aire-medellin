"use client";

/* eslint-disable react-hooks/rules-of-hooks --
 * `usarDatos` es un hook propio (equivalente a `useDatos`), pero el plugin solo
 * reconoce el prefijo inglés `use`. Es un hook válido: se llama en el nivel
 * superior de componentes cliente. Desactivamos la regla solo aquí por el nombre
 * en español; el resto de reglas de ESLint siguen activas. */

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
      const ctrl = new AbortController();
      const limite = setTimeout(() => ctrl.abort(), 20_000); // 20 s
      try {
        const r = await fetch(url, { cache: "no-store", signal: ctrl.signal });
        clearTimeout(limite);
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
        clearTimeout(limite);
        const abortado = e instanceof DOMException && e.name === "AbortError";
        if (vivo) {
          setEstado({
            fase: "error",
            mensaje: abortado
              ? "La descarga tardó demasiado (más de 20 s) y se canceló. Probá recargar."
              : "No se pudo contactar al servidor. Revisá que esté corriendo (npm run dev) y que el túnel siga activo.",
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
