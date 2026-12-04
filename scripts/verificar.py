#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verifica cifras clave de los JSON contra el CSV crudo.

Recalcula desde los CSV (sin pasar por el script de agregados) y compara contra
los JSON generados. Falla con código de salida != 0 si algo no cuadra.

Comprueba:
  1. Día más caluroso global (fecha) en maximo_diario.json.
  2. Su valor máximo.
  3. Filas rechazadas por motivo en confiabilidad.json.
  4. Máximo del dato sin limpiar en confiabilidad.json.

Uso:
  python scripts/verificar.py \
      --csv data/clean/temperatura_limpia.csv \
      --rechazados data/clean/temperatura_rechazados.csv \
      --perfil data/clean/perfil_columnas.csv \
      --json data/generated
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

def cargar_json(p: Path) -> dict:
    with p.open(encoding="utf-8") as f:
        return json.load(f)


def dia_mas_caluroso_desde_csv(ruta: Path, sensor_por_estacion: dict):
    """Devuelve (fecha, maximo) del día más caluroso global en el CSV limpio,
    usando solo el sensor que corresponde a cada estación."""
    por_dia = {}  # (estacion, dia) -> maximo
    with ruta.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["codigo_sensor"] != sensor_por_estacion.get(r["codigo_estacion"]):
                continue
            try:
                v = float(r["valor_c"])
            except (TypeError, ValueError):
                continue
            clave = (r["codigo_estacion"], r["fecha_observacion"][:10])
            if clave not in por_dia or v > por_dia[clave]:
                por_dia[clave] = v
    (est, dia), maximo = max(por_dia.items(), key=lambda kv: kv[1])
    return dia, round(maximo, 1)


def rechazados_desde_csv(ruta: Path):
    por_motivo = defaultdict(int)
    with ruta.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            por_motivo[r.get("motivo", "sin_motivo")] += 1
    return dict(por_motivo)


def max_sin_limpiar_desde_csv(ruta: Path):
    with ruta.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r.get("columna") == "ValorObservado":
                for parte in r.get("observaciones", "").split(","):
                    parte = parte.strip()
                    if parte.startswith("max="):
                        return float(parte.split("=", 1)[1])
    return None


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Verifica JSON contra CSV.")
    parser.add_argument("--csv", type=Path,
                        default=Path("data/clean/temperatura_limpia.csv"))
    parser.add_argument("--rechazados", type=Path,
                        default=Path("data/clean/temperatura_rechazados.csv"))
    parser.add_argument("--perfil", type=Path,
                        default=Path("data/clean/perfil_columnas.csv"))
    parser.add_argument("--json", type=Path, default=Path("data/generated"))
    args = parser.parse_args(argv)

    maximo = cargar_json(args.json / "maximo_diario.json")
    confi = cargar_json(args.json / "confiabilidad.json")

    fallos = []

    # 1 y 2: día más caluroso y su valor
    sensor_por_estacion = maximo.get("sensor_por_estacion", {})
    dia_csv, max_csv = dia_mas_caluroso_desde_csv(args.csv, sensor_por_estacion)
    todos = [d for e in maximo["estaciones"] for d in e["ranking"]]
    mejor = max(todos, key=lambda d: d["maximo"])
    ok_dia = mejor["fecha"] == dia_csv
    ok_max = abs(mejor["maximo"] - max_csv) < 1e-9
    print(f"[1] día más caluroso   CSV={dia_csv}   JSON={mejor['fecha']}   "
          f"{'OK' if ok_dia else 'FALLA'}")
    print(f"[2] su máximo (°C)     CSV={max_csv}   JSON={mejor['maximo']}   "
          f"{'OK' if ok_max else 'FALLA'}")
    if not ok_dia:
        fallos.append("día más caluroso")
    if not ok_max:
        fallos.append("máximo del día")

    # 3: filas rechazadas por motivo
    rech_csv = rechazados_desde_csv(args.rechazados)
    rech_json = {m["motivo"]: m["filas"] for m in confi["rechazados"]["por_motivo"]}
    ok_rech = rech_csv == rech_json
    print(f"[3] rechazados x motivo CSV={rech_csv}")
    print(f"                        JSON={rech_json}   "
          f"{'OK' if ok_rech else 'FALLA'}")
    if not ok_rech:
        fallos.append("filas rechazadas por motivo")

    # 4: máximo sin limpiar
    msl_csv = max_sin_limpiar_desde_csv(args.perfil)
    msl_json = confi["maximo_sin_limpiar"]
    ok_msl = msl_csv == msl_json
    print(f"[4] máx sin limpiar    CSV={msl_csv}   JSON={msl_json}   "
          f"{'OK' if ok_msl else 'FALLA'}")
    if not ok_msl:
        fallos.append("máximo sin limpiar")

    print()
    if fallos:
        print(f"RESULTADO: FALLA ({len(fallos)}): {', '.join(fallos)}")
        return 1
    print("RESULTADO: OK — las 4 cifras coinciden.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
