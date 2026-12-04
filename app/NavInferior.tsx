"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  // fecha para el enlace "Detalle"; si falta, apunta a /dia (resuelve el día top)
  fechaDetalle?: string;
};

const ENLACES = [
  { etiqueta: "Ranking", href: "/" },
  { etiqueta: "Detalle", href: "/dia" },
  { etiqueta: "Patrón", href: "/patron" },
];

export function NavInferior({ fechaDetalle }: Props) {
  const path = usePathname();

  function activo(href: string): boolean {
    if (href === "/") return path === "/";
    if (href === "/dia") return path.startsWith("/dia");
    return path.startsWith(href);
  }

  return (
    <nav className="mt-6 grid grid-cols-3 border-t border-borde pt-4 text-center text-sm">
      {ENLACES.map((e) => {
        const href =
          e.href === "/dia" && fechaDetalle ? `/dia/${fechaDetalle}` : e.href;
        const esActivo = activo(e.href);
        return (
          <Link
            key={e.etiqueta}
            href={href}
            className={
              esActivo
                ? "font-semibold text-terracota"
                : "text-tinta2 hover:text-tinta"
            }
          >
            {e.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}
