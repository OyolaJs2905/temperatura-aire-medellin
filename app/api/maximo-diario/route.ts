import { servirJson } from "@/lib/respuesta";

// Se lee del sistema de archivos en cada petición; sin caché estática de ruta.
export const dynamic = "force-dynamic";

export function GET() {
  return servirJson("maximo_diario.json");
}
