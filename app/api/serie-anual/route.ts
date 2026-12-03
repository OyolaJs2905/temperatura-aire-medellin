import { servirJson } from "@/lib/respuesta";

export const dynamic = "force-dynamic";

export function GET() {
  return servirJson("serie_anual.json");
}
