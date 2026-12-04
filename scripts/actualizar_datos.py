#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Orquestador de actualización de datos desde la API de datos.gov.co.

Encadena los dos scripts existentes, sin reescribir sus reglas:
  1. limpieza_temperatura.py  (modo API): descarga, excluye estaciones y limpia.
  2. generar_agregados.py: recalcula los JSON de la app.

Garantías:
  - La limpieza se escribe primero en un directorio TEMPORAL. Solo si todo el
    flujo termina bien se reemplaza data/clean/ (de forma atómica).
  - Si cualquier paso falla, termina con código != 0 y NO toca data/clean/,
    data/generated/ ni data/backup/.
  - --desde es fijo (inicio del año de interés); --hasta es HOY en hora de
    Colombia (exclusiva), de modo que incluye datos hasta ayer completo.

Uso:
    python scripts/actualizar_datos.py
    python scripts/actualizar_datos.py --hasta 2026-11-30   # para regresión

Requisitos: pandas, numpy, requests (ver scripts/requirements.txt).
Token opcional de Socrata en la variable de entorno SOCRATA_APP_TOKEN.
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# --------------------------------------------------------------------------- #
# Parámetros fijos del flujo (documentados aquí; no salen del dato)
# --------------------------------------------------------------------------- #
API_URL = "https://www.datos.gov.co/resource/sbwg-7ju4.json"
DEPARTAMENTO = "ANTIOQUIA"
MUNICIPIO = "MEDELLÍN"
DESDE = "2026-01-01"  # fecha inicial inclusive

# Estaciones excluidas por tener datos muy desactualizados. Se excluyen por
# CÓDIGO (no por nombre) para que no dependa de variantes de escritura.
# Confirmados contra la descarga:
#   0027015290 = PAJARITO (- AUT)
#   0027015300 = VILLANUEVA
ESTACIONES_EXCLUIDAS = ["0027015290", "0027015300"]

# Colombia es UTC-5 todo el año (sin horario de verano).
TZ_COLOMBIA = timezone(timedelta(hours=-5))

RAIZ = Path(__file__).resolve().parent.parent
SCRIPTS = RAIZ / "scripts"
DIR_CLEAN = RAIZ / "data" / "clean"
DIR_GENERATED = RAIZ / "data" / "generated"
DIR_BACKUP = RAIZ / "data" / "backup"


def hoy_colombia() -> str:
    """Fecha de hoy en hora de Colombia, como AAAA-MM-DD.

    Como --hasta es EXCLUSIVA en la limpieza, usar 'hoy' incluye todos los datos
    hasta el final de ayer. El día en curso (incompleto) queda fuera.
    """
    return datetime.now(TZ_COLOMBIA).strftime("%Y-%m-%d")


def correr(descripcion: str, cmd: list[str]) -> None:
    """Ejecuta un subproceso; si falla, aborta todo el orquestador."""
    print(f"\n==> {descripcion}")
    print("    " + " ".join(cmd))
    res = subprocess.run(cmd, cwd=str(RAIZ))
    if res.returncode != 0:
        sys.exit(
            f"ERROR en el paso: {descripcion} (código {res.returncode}). "
            "No se modificó data/clean/, data/generated/ ni data/backup/."
        )


def reemplazo_atomico(origen: Path, destino: Path) -> None:
    """Reemplaza 'destino' por 'origen'. Deja un respaldo del anterior hasta el
    final, para poder revertir si algo falla justo en el intercambio."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    previo = destino.with_name(destino.name + ".anterior")
    if previo.exists():
        shutil.rmtree(previo)
    if destino.exists():
        destino.rename(previo)
    try:
        shutil.move(str(origen), str(destino))
    except Exception:
        # revertir: restaurar el anterior si el movimiento falló
        if previo.exists() and not destino.exists():
            previo.rename(destino)
        raise
    if previo.exists():
        shutil.rmtree(previo)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(
        description="Actualiza data/clean/ desde la API y regenera los JSON.",
    )
    ap.add_argument("--hasta", default=None,
                    help="fecha final EXCLUSIVA AAAA-MM-DD. Por defecto, HOY en "
                         "hora de Colombia (incluye datos hasta ayer).")
    ap.add_argument("--con-detalle", action="store_true", default=True,
                    help="genera también detalle_lecturas.json (por defecto sí).")
    ap.add_argument("--sin-detalle", dest="con_detalle", action="store_false",
                    help="no genera detalle_lecturas.json.")
    args = ap.parse_args(argv)

    hasta = args.hasta or hoy_colombia()
    py = sys.executable  # mismo intérprete (respeta el venv activo)

    print(f"Actualización de datos")
    print(f"  rango: {DESDE} (incl.) a {hasta} (excl.)")
    print(f"  estaciones excluidas: {ESTACIONES_EXCLUIDAS}")

    # Directorio temporal para la limpieza. Si algo falla, data/clean/ no se toca.
    tmp = RAIZ / "data" / "_clean_tmp"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True)

    try:
        # Paso 1: limpieza en modo API -> escribe en tmp/
        correr(
            "Descarga y limpieza desde la API",
            [py, str(SCRIPTS / "limpieza_temperatura.py"),
             "--outdir", str(tmp),
             "--api-url", API_URL,
             "--departamento", DEPARTAMENTO,
             "--municipio", MUNICIPIO,
             "--desde", DESDE,
             "--hasta", hasta,
             "--excluir", *ESTACIONES_EXCLUIDAS],
        )

        # Comprobación mínima: que el CSV limpio exista y no esté vacío.
        csv_limpio = tmp / "temperatura_limpia.csv"
        if not csv_limpio.exists() or csv_limpio.stat().st_size == 0:
            sys.exit("ERROR: la limpieza no produjo temperatura_limpia.csv. "
                     "No se modifica data/clean/.")

        # Paso 2: solo ahora reemplazamos data/clean/ de forma atómica.
        reemplazo_atomico(tmp, DIR_CLEAN)
        print(f"\ndata/clean/ actualizado desde la API.")

    finally:
        if tmp.exists():
            shutil.rmtree(tmp)

    # Paso 3: regenerar agregados leyendo de data/clean/.
    cmd_agg = [
        py, str(SCRIPTS / "generar_agregados.py"),
        "--csv", str(DIR_CLEAN / "temperatura_limpia.csv"),
        "--rechazados", str(DIR_CLEAN / "temperatura_rechazados.csv"),
        "--perfil", str(DIR_CLEAN / "perfil_columnas.csv"),
        "--salida", str(DIR_GENERATED),
        "--backup", str(DIR_BACKUP),
    ]
    if args.con_detalle:
        cmd_agg.append("--con-detalle")
    correr("Regeneración de los JSON de agregados", cmd_agg)

    print("\nListo. data/clean/, data/generated/ y data/backup/ actualizados.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
