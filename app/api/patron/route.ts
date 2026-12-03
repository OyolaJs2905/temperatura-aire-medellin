import { servirJson } from "@/lib/respuesta";

export const dynamic = "force-dynamic";

export function GET() {
  return servirJson("patron_mes_hora.json");
}
