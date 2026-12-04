import { redirect } from "next/navigation";
import { leerConRespaldo } from "@/lib/datos";
import { MaximoDiario } from "@/lib/tipos";

// /dia sin fecha -> redirige al día más caluroso (destacado).
export const dynamic = "force-dynamic";

export default async function DiaSinFecha() {
  let fecha: string | null = null;
  try {
    const { datos } = await leerConRespaldo<MaximoDiario>("maximo_diario.json");
    const todos = datos.estaciones.flatMap((e) => e.ranking);
    const mejor = todos.reduce(
      (a, b) => (b.maximo > (a?.maximo ?? -Infinity) ? b : a),
      todos[0],
    );
    fecha = mejor?.fecha ?? null;
  } catch {
    fecha = null;
  }
  if (fecha) redirect(`/dia/${fecha}`);
  // si no hay datos, al menos mostramos el ranking (que maneja el error)
  redirect("/");
}
