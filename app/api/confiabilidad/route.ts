import { servirJson } from "@/lib/respuesta";

export const dynamic = "force-dynamic";

export function GET() {
  return servirJson("confiabilidad.json");
}
