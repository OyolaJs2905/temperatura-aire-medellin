#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera los JSON de agregados que consume la app.

NO vuelve a limpiar los datos: el CSV de entrada ya está limpio. Este script
solo agrega (máximo diario, detalle por día, patrón mes/hora) y resume las
cifras de confiabilidad que vienen de otros archivos del proceso de limpieza.

Fuente:
  - Hoy:      --csv data/clean/temperatura_limpia.csv
  - A futuro: --api-url https://...   (misma interfaz de "fuente", aún no
              implementada; devuelve un error claro).

Salida (en --salida, por defecto data/generated/):
  - maximo_diario.json     máximo diario por estación
  - detalle_lecturas.json  lecturas por día y estación (para la pantalla de detalle)
  - patron_mes_hora.json   patrón por mes y por hora del máximo diario
  - confiabilidad.json      filas rechazadas por motivo y máx sin limpiar vs limpio

Cada JSON incluye "generado_en" y "ultimo_dato". Al terminar, copia todos los
JSON a data/backup/.
"""
from __future__ import annotations

import argparse
import csv
import json
import shutil
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

# Serie que alimenta cada estación del MVP (regla de AGENTS.md: nunca se mezclan
# sensores; cada estación usa un sensor fijo). Si llega una estación que no está
# aquí, se usa su sensor con más filas (fallback documentado más abajo).
#   Santa Elena (0027010810):            sensor 0068 (cada 60 min).
#   Aeropuerto Olaya Herrera (0027015330): sensor 0071 (cada 2 min).
# El sensor 0068 de Olaya Herrera no se usa en el MVP (queda para la v2).
SENSOR_POR_ESTACION = {
    "0027010810": "0068",
    "0027015330": "0071",
}


def construir_sensor_por_estacion(filas):
    """Devuelve el mapa estación -> sensor a usar.

    Parte de SENSOR_POR_ESTACION (lo que fija AGENTS.md). Para cualquier estación
    no listada, elige su sensor con más filas, de forma determinista, para no
    dejarla fuera sin aviso (no mezcla sensores: elige uno).
    """
    mapa = dict(SENSOR_POR_ESTACION)
    conteo = defaultdict(lambda: defaultdict(int))
    for r in filas:
        conteo[r["codigo_estacion"]][r["codigo_sensor"]] += 1
    for est, sensores in conteo.items():
        if est not in mapa:
            # sensor con más filas; desempata por código de sensor
            mejor = sorted(sensores.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
            mapa[est] = mejor
    return mapa


def ahora_iso() -> str:
    """Marca de tiempo UTC en ISO 8601 (para 'generado_en')."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


# --------------------------------------------------------------------------- #
# Lectura de la fuente
# --------------------------------------------------------------------------- #
def leer_filas_csv(ruta: Path):
    """Devuelve (lista_de_filas, cabeceras). Lee todo el CSV limpio."""
    if not ruta.exists():
        raise FileNotFoundError(f"No se encuentra el CSV de entrada: {ruta}")
    with ruta.open(encoding="utf-8", newline="") as f:
        lector = csv.DictReader(f)
        filas = list(lector)
        campos = lector.fieldnames or []
    requeridas = {
        "codigo_estacion", "nombre_estacion", "codigo_sensor",
        "descripcion_sensor", "fecha_observacion", "valor_c",
    }
    faltan = requeridas - set(campos)
    if faltan:
        raise ValueError(f"Al CSV le faltan columnas requeridas: {sorted(faltan)}")
    return filas, campos


# --------------------------------------------------------------------------- #
# Agregados
# --------------------------------------------------------------------------- #
def _dia(fecha_obs: str) -> str:
    """'2026-05-20T17:00:00' -> '2026-05-20'."""
    return fecha_obs[:10]


def _hora(fecha_obs: str) -> int:
    """'2026-05-20T17:00:00' -> 17."""
    return int(fecha_obs[11:13])


def _mes(fecha_obs: str) -> int:
    return int(fecha_obs[5:7])


def construir_estaciones(filas):
    """Catálogo de estaciones presentes. Recibe filas ya filtradas al sensor
    que corresponde a cada estación."""
    est = {}
    for r in filas:
        cod = r["codigo_estacion"]
        if cod not in est:
            est[cod] = {
                "codigo_estacion": cod,
                "nombre_estacion": r["nombre_estacion"],
                "codigo_sensor": r["codigo_sensor"],
                "descripcion_sensor": r["descripcion_sensor"],
                "unidad_medida": r.get("unidad_medida", ""),
            }
    return est


def maximo_diario_por_estacion(filas):
    """Para cada estación y día, el máximo valor_c y la hora en que ocurrió.

    Devuelve dict: codigo_estacion -> lista ordenada por día de
    {fecha, maximo, hora_maximo}.
    """
    # (estacion, dia) -> (maximo, fecha_observacion_del_maximo)
    acum = {}
    for r in filas:
        try:
            v = float(r["valor_c"])
        except (TypeError, ValueError):
            continue
        cod = r["codigo_estacion"]
        dia = _dia(r["fecha_observacion"])
        clave = (cod, dia)
        actual = acum.get(clave)
        if actual is None or v > actual[0]:
            acum[clave] = (v, r["fecha_observacion"])

    por_estacion = defaultdict(list)
    for (cod, dia), (maximo, fecha_obs) in acum.items():
        por_estacion[cod].append({
            "fecha": dia,
            "maximo": round(maximo, 1),
            "hora_maximo": fecha_obs[11:16],  # 'HH:MM', tal como viene
        })
    for cod in por_estacion:
        por_estacion[cod].sort(key=lambda d: d["fecha"])
    return por_estacion


def ranking_dias(dias, tope=50):
    """Ordena los días por máximo descendente y asigna puesto con empates.

    Días con el mismo máximo (a 1 decimal) comparten puesto. No corta en 5:
    el tope es un límite generoso del tamaño del archivo, y si el último puesto
    incluido tiene empates, se incluyen todos sus días (no se corta un empate
    por la mitad).
    """
    ordenados = sorted(dias, key=lambda d: (-d["maximo"], d["fecha"]))
    ranking = []
    puesto = 0
    maximo_prev = None
    for i, d in enumerate(ordenados, start=1):
        if maximo_prev is None or d["maximo"] != maximo_prev:
            puesto = i
            maximo_prev = d["maximo"]
        # Corta solo cuando ya superamos el tope Y cambiamos de valor (no parte empates)
        if len(ranking) >= tope and (ranking and d["maximo"] != ranking[-1]["maximo"]):
            break
        ranking.append({**d, "puesto": puesto})
    return ranking


def patron_mes_hora(por_estacion_maximos):
    """A partir del máximo diario, patrón por mes y por hora.

    - por_mes: promedio y máximo de los máximos diarios de cada mes.
    - por_hora: en cuántos días el máximo diario cayó en cada hora.
    Se calcula por estación.
    """
    resultado = {}
    for cod, dias in por_estacion_maximos.items():
        mes_valores = defaultdict(list)
        hora_conteo = defaultdict(int)
        for d in dias:
            mes = int(d["fecha"][5:7])
            mes_valores[mes].append(d["maximo"])
            hora = int(d["hora_maximo"][:2])
            hora_conteo[hora] += 1
        por_mes = []
        for mes in range(1, 13):
            vals = mes_valores.get(mes, [])
            if vals:
                por_mes.append({
                    "mes": mes,
                    "dias": len(vals),
                    "promedio_maximo": round(sum(vals) / len(vals), 1),
                    "maximo": round(max(vals), 1),
                })
            else:
                por_mes.append({"mes": mes, "dias": 0,
                                "promedio_maximo": None, "maximo": None})
        por_hora = [{"hora": h, "dias": hora_conteo.get(h, 0)}
                    for h in range(24)]
        resultado[cod] = {"por_mes": por_mes, "por_hora": por_hora}
    return resultado


def detalle_lecturas(filas, dias_incluir=None):
    """Lecturas crudas por estación y día (para la pantalla de detalle).

    dict: codigo_estacion -> dia -> lista de {hora, valor} ordenada por hora.

    Si `dias_incluir` es un conjunto de fechas ('AAAA-MM-DD'), solo se conservan
    esos días (curva completa de cada uno). Así el archivo pesa KB en vez de MB
    y sí cabe en data/backup/ y en el bundle de Vercel. La pantalla de detalle
    solo se abre desde el ranking, así que los días del ranking bastan; un día
    fuera de ese conjunto muestra el mensaje "sin lecturas" ya existente.
    """
    por = defaultdict(lambda: defaultdict(list))
    for r in filas:
        dia = _dia(r["fecha_observacion"])
        if dias_incluir is not None and dia not in dias_incluir:
            continue
        try:
            v = float(r["valor_c"])
        except (TypeError, ValueError):
            continue
        cod = r["codigo_estacion"]
        por[cod][dia].append({"hora": r["fecha_observacion"][11:16],
                              "valor": round(v, 1)})
    salida = {}
    for cod, dias in por.items():
        salida[cod] = {}
        for dia, lecturas in dias.items():
            lecturas.sort(key=lambda x: x["hora"])
            salida[cod][dia] = lecturas
    return salida


# --------------------------------------------------------------------------- #
# Confiabilidad (viene de otros archivos del proceso de limpieza)
# --------------------------------------------------------------------------- #
def leer_rechazados(ruta: Path):
    """Cuenta filas rechazadas por motivo desde temperatura_rechazados.csv."""
    if not ruta.exists():
        return {"total": 0, "por_motivo": [], "_nota": f"no encontrado: {ruta.name}"}
    por_motivo = defaultdict(int)
    total = 0
    with ruta.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            total += 1
            por_motivo[r.get("motivo", "sin_motivo")] += 1
    lista = [{"motivo": m, "filas": n}
             for m, n in sorted(por_motivo.items(), key=lambda kv: -kv[1])]
    return {"total": total, "por_motivo": lista}


def leer_maximo_sin_limpiar(ruta: Path):
    """Extrae el máximo del dato SIN limpiar desde perfil_columnas.csv.

    La fila de ValorObservado trae observaciones tipo 'min=0, mediana=20.3, max=50'.
    """
    if not ruta.exists():
        return None
    with ruta.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r.get("columna") == "ValorObservado":
                obs = r.get("observaciones", "")
                for parte in obs.split(","):
                    parte = parte.strip()
                    if parte.startswith("max="):
                        try:
                            return float(parte.split("=", 1)[1])
                        except ValueError:
                            return None
    return None


# --------------------------------------------------------------------------- #
# Escritura
# --------------------------------------------------------------------------- #
def escribir_json(ruta: Path, datos: dict) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with ruta.open("w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)
        f.write("\n")


# detalle_lecturas.json recortado (solo días del ranking) pesa KB y SÍ se
# respalda a git, para que /api/detalle-dia tenga el mismo respaldo que el resto.
# Si se generó completo (--detalle-completo), es grande y no se sube: en ese caso
# main() lo añade a NO_BACKUP en tiempo de ejecución.
NO_BACKUP = set()


def copiar_a_backup(generados: Path, backup: Path, no_backup=NO_BACKUP) -> None:
    backup.mkdir(parents=True, exist_ok=True)
    for j in sorted(generados.glob("*.json")):
        if j.name in no_backup:
            print(f"  (no se respalda {j.name}: archivo grande)")
            continue
        shutil.copy2(j, backup / j.name)


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description="Genera los JSON de agregados de temperatura (sin re-limpiar).",
    )
    fuente = parser.add_mutually_exclusive_group(required=True)
    fuente.add_argument("--csv", type=Path, help="Ruta al CSV limpio de entrada.")
    fuente.add_argument("--api-url", type=str,
                        help="URL de la API de datos (aún no implementada).")
    parser.add_argument("--rechazados", type=Path,
                        default=Path("data/clean/temperatura_rechazados.csv"),
                        help="CSV de filas rechazadas por la limpieza.")
    parser.add_argument("--perfil", type=Path,
                        default=Path("data/clean/perfil_columnas.csv"),
                        help="CSV de perfil de columnas (trae el máx sin limpiar).")
    parser.add_argument("--salida", type=Path, default=Path("data/generated"),
                        help="Carpeta de salida de los JSON.")
    parser.add_argument("--backup", type=Path, default=Path("data/backup"),
                        help="Carpeta de respaldo (se sube a git).")
    parser.add_argument("--con-detalle", action="store_true",
                        help="Genera detalle_lecturas.json (recortado a los días "
                             "del ranking; para la pantalla de detalle).")
    parser.add_argument("--detalle-completo", action="store_true",
                        help="Con --con-detalle, incluye TODOS los días en vez de "
                             "solo los del ranking. Archivo grande; solo local, "
                             "no se respalda a git.")
    args = parser.parse_args(argv)

    if args.api_url:
        print("ERROR: la fuente --api-url aún no está implementada. "
              "Hoy usa --csv data/clean/temperatura_limpia.csv.",
              file=sys.stderr)
        return 2

    print(f"Leyendo CSV: {args.csv}")
    filas_todas, _ = leer_filas_csv(args.csv)
    print(f"  filas leídas: {len(filas_todas):,}")

    # Serie a usar por estación (AGENTS.md: un sensor fijo por estación, no se
    # mezclan). Se filtran las filas para quedarnos solo con esa serie.
    sensor_por_estacion = construir_sensor_por_estacion(filas_todas)
    filas = [r for r in filas_todas
             if r["codigo_sensor"] == sensor_por_estacion.get(r["codigo_estacion"])]
    print(f"  series por estación: {sensor_por_estacion}")
    print(f"  filas tras elegir el sensor de cada estación: {len(filas):,}")

    estaciones = construir_estaciones(filas)
    print(f"  estaciones: {len(estaciones)}")

    # Máximo diario + ranking por estación
    por_est_max = maximo_diario_por_estacion(filas)
    ultimo_dato = max((d["fecha"] for dias in por_est_max.values() for d in dias),
                      default=None)
    generado_en = ahora_iso()

    bloque_estaciones = []
    series_anuales = {}  # codigo_estacion -> [{fecha, maximo, hora_maximo}, ...]
    dias_ranking = set()  # fechas que la UI enlaza desde el ranking (para el detalle)
    for cod, info in estaciones.items():
        dias = por_est_max.get(cod, [])
        ranking = ranking_dias(dias)
        for d in ranking:
            dias_ranking.add(d["fecha"])
        bloque_estaciones.append({
            **info,
            "primer_dia": dias[0]["fecha"] if dias else None,
            "ultimo_dia": dias[-1]["fecha"] if dias else None,
            "total_dias": len(dias),
            "ranking": ranking,
            # serie_anual se sirve aparte (serie_anual.json) para no inflar
            # este payload: la franja solo necesita un año a la vez.
        })
        series_anuales[cod] = dias

    escribir_json(args.salida / "maximo_diario.json", {
        "generado_en": generado_en,
        "ultimo_dato": ultimo_dato,
        "sensor_por_estacion": sensor_por_estacion,
        "estaciones": bloque_estaciones,
    })
    print("  maximo_diario.json listo")

    # Serie anual (máximo diario completo) por estación, en archivo aparte.
    # La franja del año la lee de aquí, filtrando el año en el cliente.
    escribir_json(args.salida / "serie_anual.json", {
        "generado_en": generado_en,
        "ultimo_dato": ultimo_dato,
        "sensor_por_estacion": sensor_por_estacion,
        "estaciones": series_anuales,
    })
    print("  serie_anual.json listo")

    # Patrón mes/hora
    escribir_json(args.salida / "patron_mes_hora.json", {
        "generado_en": generado_en,
        "ultimo_dato": ultimo_dato,
        "sensor_por_estacion": sensor_por_estacion,
        "estaciones": {cod: patron_mes_hora(por_est_max)[cod]
                       for cod in estaciones},
    })
    print("  patron_mes_hora.json listo")

    # Detalle de lecturas por día (recortado a los días del ranking; pesa KB).
    # Con --con-detalle. --detalle-completo genera TODOS los días (archivo grande,
    # solo útil en local; no se respalda).
    if args.con_detalle:
        incluir = None if args.detalle_completo else dias_ranking
        escribir_json(args.salida / "detalle_lecturas.json", {
            "generado_en": generado_en,
            "ultimo_dato": ultimo_dato,
            "sensor_por_estacion": sensor_por_estacion,
            "estaciones": detalle_lecturas(filas, incluir),
        })
        alcance = ("todos los días" if args.detalle_completo
                   else f"{len(dias_ranking)} días del ranking")
        print(f"  detalle_lecturas.json listo ({alcance})")
    else:
        print("  detalle_lecturas.json omitido (usa --con-detalle para generarlo)")

    # Confiabilidad
    rechazados = leer_rechazados(args.rechazados)
    max_sin_limpiar = leer_maximo_sin_limpiar(args.perfil)
    max_limpio = max((d["maximo"] for dias in por_est_max.values() for d in dias),
                     default=None)
    escribir_json(args.salida / "confiabilidad.json", {
        "generado_en": generado_en,
        "ultimo_dato": ultimo_dato,
        "filas_limpias": len(filas),
        "rechazados": rechazados,
        "maximo_sin_limpiar": max_sin_limpiar,
        "maximo_limpio": max_limpio,
        "unidad": "°C",
    })
    print("  confiabilidad.json listo")

    # El detalle completo (si se pidió) es grande: no se respalda a git.
    no_backup = {"detalle_lecturas.json"} if (args.con_detalle and args.detalle_completo) else set()
    copiar_a_backup(args.salida, args.backup, no_backup)
    print(f"Copiado a respaldo: {args.backup}")
    print("Listo.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
