#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Perfilado y limpieza reproducible del CSV "Temperatura Ambiente del Aire".

Uso:
    python limpieza_temperatura.py --input RUTA/archivo.csv --outdir salida/

Uso (descargando de la API Socrata de datos.gov.co):
    python limpieza_temperatura.py --outdir salida/ \
        --api-url https://www.datos.gov.co/resource/XXXX-XXXX.json \
        --departamento ANTIOQUIA --municipio MEDELLÍN \
        --desde 2026-01-01 --hasta 2026-12-01
    La descarga se guarda en salida/api_crudo.csv; para repetir el análisis
    exactamente igual usa luego --input con ese archivo.

Salidas (en --outdir):
    api_crudo.csv                 (solo modo API) copia de lo descargado
    temperatura_limpia.csv        datos normalizados, sin duplicados ni picos
    temperatura_rechazados.csv    filas descartadas con su motivo y nº de línea original
    perfil_columnas.csv           perfil de cada columna del archivo ORIGINAL
    resumen_calidad.json          cifras clave (máquina)
    resumen_calidad.md            cifras clave (lectura humana)

Principios: sin azar, sin fechas de ejecución en las salidas y orden estable,
de modo que dos ejecuciones sobre el mismo archivo producen salidas idénticas
(se verifica con los SHA-256 que se escriben en el resumen).
Todas las cifras se calculan a partir del dato; los únicos valores fijados a
mano están en CONFIG y se documentan allí.
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

import numpy as np
import pandas as pd

# --------------------------------------------------------------------------
# CONFIG: únicos parámetros decididos por el analista (no salen del dato)
# --------------------------------------------------------------------------
CONFIG = {
    # Desviación máxima (°C) respecto a la mediana móvil centrada de 5
    # observaciones de la misma estación+sensor. Elegido tras ver el histograma
    # de desviaciones: casi toda la masa está por debajo de 3 °C y los picos
    # espurios aparecen a partir de ~6 °C (ver resumen_calidad.md).
    "SPIKE_THRESHOLD_C": 5.0,
    "SPIKE_WINDOW": 5,
    "SPIKE_MIN_PERIODS": 3,
    "SPIKE_MAX_PASSES": 5,
    # Huecos temporales que se reportan (minutos)
    "GAP_REPORT_MINUTES": 24 * 60,
    # Tokens que se tratan como nulo además de la cadena vacía
    "NULL_TOKENS": {"", "NA", "N/A", "NAN", "NULL", "NONE", "-", "--", "S/D", "SD"},
    "ENCODINGS_TO_TRY": ["utf-8", "cp1252", "latin-1"],  # cp1252 antes que latin-1
}

MONTHS = {m: i + 1 for i, m in enumerate(
    ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"])}
DATE_RE = re.compile(r"^\s*(\d{4})\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AaPp][Mm])\s*$")

# Detección de datos personales
PII_NAME_KEYWORDS = ["nombre", "name", "apellido", "cedula", "cédula", "documento", "dni",
                     "email", "correo", "telefono", "teléfono", "celular", "direccion",
                     "dirección", "address", "nit", "genero", "género", "edad", "birth", "nacimiento"]
PII_VALUE_PATTERNS = {
    "email": re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"),
    "url": re.compile(r"https?://", re.I),
    "telefono_colombia": re.compile(r"^\+?(?:57)?\s?3\d{9}$"),
    "ip": re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$"),
}

KEY = ["CodigoEstacion", "CodigoSensor", "FechaObservacion"]

ISO_RE = r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?"

API_FIELD_MAP = {
    "codigoestacion": "CodigoEstacion", "codigosensor": "CodigoSensor",
    "fechaobservacion": "FechaObservacion", "valorobservado": "ValorObservado",
    "nombreestacion": "NombreEstacion", "departamento": "Departamento",
    "municipio": "Municipio", "zonahidrografica": "ZonaHidrografica",
    "latitud": "Latitud", "longitud": "Longitud",
    "descripcionsensor": "DescripcionSensor", "unidadmedida": "UnidadMedida",
}
API_ORDER = ("fechaobservacion, codigoestacion, codigosensor, valorobservado, "
             "latitud, longitud, nombreestacion")
API_MAX_PAGE = 50000
RETRY_STATUS = {429, 500, 502, 503, 504}


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def detect_encoding(path: Path) -> str:
    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig"
    for enc in CONFIG["ENCODINGS_TO_TRY"]:
        try:
            raw.decode(enc)
            return enc
        except UnicodeDecodeError:
            continue
    raise ValueError("No se pudo decodificar el archivo con las codificaciones probadas")


def fold(s: str) -> str:
    """Mayúsculas, sin tildes y sin espacios repetidos (solo para comparar)."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip().upper()


def norm_upper(s: pd.Series) -> pd.Series:
    """Mayúsculas conservando tildes, espacios normalizados."""
    return s.str.replace(r"\s+", " ", regex=True).str.strip().str.upper()


def to_float_comma(s: pd.Series) -> pd.Series:
    return pd.to_numeric(s.str.replace(",", ".", regex=False), errors="coerce")


def parse_dates(s: pd.Series) -> pd.Series:
    """'2026 Jan 01 11:44:00 PM' -> Timestamp. Independiente del locale del sistema."""
    parts = s.str.extract(DATE_RE)
    ok = parts.notna().all(axis=1)
    out = pd.Series(pd.NaT, index=s.index, dtype="datetime64[ns]")
    if ok.any():
        p = parts[ok]
        month = p[1].str.upper().map(MONTHS)
        good = month.notna()
        p, month = p[good], month[good]
        hour12 = p[3].astype(int)
        pm = p[6].str.upper() == "PM"
        hour24 = (hour12 % 12) + np.where(pm, 12, 0)
        dt = pd.to_datetime(dict(year=p[0].astype(int), month=month.astype(int),
                                 day=p[2].astype(int), hour=hour24,
                                 minute=p[4].astype(int), second=p[5].astype(int)),
                            errors="coerce")
        out.loc[dt.index] = dt
    rest = s[~out.notna()].str.strip()
    iso = rest[rest.str.fullmatch(ISO_RE)]
    if len(iso):
        out.loc[iso.index] = pd.to_datetime(iso, format="ISO8601", errors="coerce")
    return out


def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def mode_str(s: pd.Series) -> str:
    vc = s.value_counts()
    top = vc[vc == vc.max()].index.tolist()
    return sorted(top)[0]  # desempate determinista


# --------------------------------------------------------------------------
# 1) Perfil del archivo original
# --------------------------------------------------------------------------
def infer_type(s: pd.Series) -> str:
    v = s[~s.str.strip().str.upper().isin(CONFIG["NULL_TOKENS"])]
    if v.empty:
        return "vacío"
    if parse_dates(v).notna().all():
        return ("fecha-hora (texto '%Y %b %d %I:%M:%S %p')" if v.str.match(DATE_RE).all()
                else "fecha-hora (texto ISO 8601)")
    if v.str.fullmatch(r"\d+").all() and v.str.len().nunique() == 1 and v.str.startswith("0").any():
        return "código (texto de largo fijo con ceros a la izquierda)"
    num = to_float_comma(v)
    if num.notna().all():
        if v.str.contains(",").any():
            return "decimal (coma decimal, texto)"
        return "entero/decimal (texto)"
    if v.str.fullmatch(r"\d+").all():
        return "código numérico (texto, conserva ceros a la izquierda)"
    return "texto"


def profile_columns(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for c in df.columns:
        s = df[c]
        stripped = s.str.strip()
        is_null = stripped.str.upper().isin(CONFIG["NULL_TOKENS"])
        nuniq = s.nunique()
        folded = s.map(fold).nunique()
        obs = []
        if folded < nuniq:
            obs.append(f"{nuniq} variantes de escritura -> {folded} tras normalizar mayúsculas/tildes")
        if (s != stripped).any():
            obs.append(f"{int((s != stripped).sum())} valores con espacios sobrantes")
        typ = infer_type(s)
        if typ.startswith("decimal") or typ.startswith("entero"):
            num = to_float_comma(s)
            no_comma = ~s.str.contains(",")
            obs.append(f"min={num.min():g}, mediana={num.median():g}, max={num.max():g}")
            if typ.startswith("decimal") and no_comma.any():
                obs.append(f"{int(no_comma.sum())} sin parte decimal (p. ej. '23' por 23,0)")
        if s.str.contains("Ã|Â|\ufffd", regex=True).any():
            obs.append("posible mojibake")
        rows.append({
            "columna": c, "tipo_inferido": typ,
            "nulos": int(is_null.sum()), "pct_nulos": round(100 * is_null.mean(), 4),
            "unicos": int(nuniq),
            "longitud_min": int(s.str.len().min()), "longitud_max": int(s.str.len().max()),
            "ejemplos": " | ".join(s.value_counts().head(3).index.astype(str)),
            "observaciones": "; ".join(obs),
        })
    return pd.DataFrame(rows)


def pii_scan(df: pd.DataFrame) -> list:
    findings = []
    for c in df.columns:
        by_name = [k for k in PII_NAME_KEYWORDS if k in c.lower()]
        by_value = {}
        sample = df[c].drop_duplicates()
        for label, rx in PII_VALUE_PATTERNS.items():
            n = int(sample.str.contains(rx).sum())
            if n:
                by_value[label] = n
        if by_name or by_value:
            findings.append({"columna": c, "coincide_por_nombre": by_name,
                             "coincide_por_valor": by_value,
                             "valores_unicos": int(df[c].nunique()),
                             "ejemplos": df[c].value_counts().head(5).index.tolist()})
    return findings


# --------------------------------------------------------------------------
# 1b) Descarga desde la API Socrata
# --------------------------------------------------------------------------
def soql_quote(text: str) -> str:
    return "'" + text.replace("'", "''") + "'"


def build_where(args) -> str:
    """Construye filtros SoQL para los campos de ubicación y fecha."""
    parts = []
    if args.departamento:
        parts.append(f"upper(departamento) = {soql_quote(args.departamento.upper())}")
    if args.municipio:
        parts.append(f"upper(municipio) = {soql_quote(args.municipio.upper())}")
    for flag, op in (("desde", ">="), ("hasta", "<")):
        value = getattr(args, flag)
        if value:
            value = value + "T00:00:00" if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) else value
            parts.append(f"fechaobservacion {op} {soql_quote(value)}")
    if args.where:
        parts.append(f"({args.where})")
    return " AND ".join(parts)


def _get_json(session, url, params, headers):
    import requests

    last = None
    for attempt in range(6):
        try:
            response = session.get(url, params=params, headers=headers, timeout=120)
        except (requests.ConnectionError, requests.Timeout) as exc:
            last = exc
        else:
            if response.status_code in RETRY_STATUS:
                last = RuntimeError(f"HTTP {response.status_code}")
            elif response.status_code >= 400:
                raise SystemExit(
                    f"La API respondió HTTP {response.status_code}: {response.text[:500]}")
            else:
                return response.json()
        time.sleep(2 ** attempt)
    raise SystemExit(f"La API no respondió tras 6 intentos: {last}")


def download_snapshot(args, outdir: Path):
    """Descarga todas las filas que coinciden con los filtros y guarda una copia CSV."""
    import requests

    where = build_where(args)
    if not where:
        sys.exit("Indica al menos un filtro (--departamento, --municipio, --desde, "
                 "--hasta o --where) para no descargar el conjunto completo.")
    page = min(args.page_size, API_MAX_PAGE)
    headers = {"X-App-Token": args.app_token} if args.app_token else {}
    with requests.Session() as session:
        expected = int(_get_json(
            session, args.api_url, {"$select": "count(*)", "$where": where}, headers
        )[0]["count"])
        print(f"La API reporta {expected:,} filas para el filtro: {where}")
        rows, offset = [], 0
        while offset < expected:
            batch = _get_json(
                session, args.api_url,
                {"$where": where, "$order": API_ORDER, "$limit": page, "$offset": offset},
                headers,
            )
            if not batch:
                break
            rows.extend(batch)
            offset += len(batch)
            print(f"  descargadas {len(rows):,} / {expected:,}")
    if len(rows) != expected:
        sys.exit(
            f"ERROR: se esperaban {expected:,} filas y se descargaron {len(rows):,}. "
            "No se genera salida para evitar resultados incompletos.")
    raw = pd.DataFrame(rows)
    extra = [column for column in raw.columns if column not in API_FIELD_MAP]
    missing = [column for column in API_FIELD_MAP if column not in raw.columns]
    if missing:
        sys.exit(
            f"ERROR: la API no devolvió los campos esperados {missing}. "
            "¿Es el conjunto de datos correcto?")
    df = (raw[list(API_FIELD_MAP)].fillna("").astype(str)
          .replace("<nil>", "").rename(columns=API_FIELD_MAP))
    path = outdir / "api_crudo.csv"
    df.to_csv(path, index=False, encoding="utf-8", lineterminator="\n")
    origen = {
        "api_url": args.api_url,
        "filtro_soql": where,
        "filas_reportadas_por_api": expected,
        "filas_descargadas": len(df),
        "campos_extra_ignorados": extra,
        "sensores_devueltos": (
            df.groupby(["CodigoSensor", "DescripcionSensor"]).size()
            .rename("filas").reset_index().to_dict("records")),
        "departamento_municipio_devueltos": (
            df.groupby(["Departamento", "Municipio"]).size()
            .rename("filas").reset_index().to_dict("records")),
    }
    return path, origen


# --------------------------------------------------------------------------
# 2) Limpieza
# --------------------------------------------------------------------------
def spike_flags(d: pd.DataFrame):
    """Marca picos aislados vía mediana móvil centrada. Itera hasta converger."""
    d = d.sort_values(["CodigoEstacion", "CodigoSensor", "fecha"], kind="mergesort")
    keep = pd.Series(True, index=d.index)
    passes = 0
    for passes in range(1, CONFIG["SPIKE_MAX_PASSES"] + 1):
        cur = d[keep]
        med = cur.groupby(["CodigoEstacion", "CodigoSensor"])["valor"].transform(
            lambda s: s.rolling(CONFIG["SPIKE_WINDOW"], center=True,
                                min_periods=CONFIG["SPIKE_MIN_PERIODS"]).median())
        bad = (cur["valor"] - med).abs() > CONFIG["SPIKE_THRESHOLD_C"]
        if not bad.any():
            passes -= 1
            break
        keep.loc[bad[bad].index] = False
    return keep, passes


def clean(df_raw: pd.DataFrame):
    df = df_raw.apply(lambda c: c.str.strip())
    df["linea_original"] = np.arange(len(df)) + 2  # +1 cabecera, +1 base 1

    # --- normalización de texto
    for c in ["Departamento", "Municipio", "ZonaHidrografica"]:
        df[c] = norm_upper(df[c])
    df["NombreEstacion"] = (df["NombreEstacion"]
                            .str.replace(r"\s*\[\d+\]\s*$", "", regex=True)
                            .pipe(norm_upper))
    # nombre canónico = el más frecuente por código de estación
    canon_name = df.groupby("CodigoEstacion")["NombreEstacion"].agg(mode_str)
    df["NombreEstacion"] = df["CodigoEstacion"].map(canon_name)

    # --- numéricos y fecha
    df["valor"] = to_float_comma(df["ValorObservado"])
    df["lat_raw"] = to_float_comma(df["Latitud"])
    df["lon_raw"] = to_float_comma(df["Longitud"])
    df["fecha"] = parse_dates(df["FechaObservacion"])

    # coordenadas canónicas = las más frecuentes por estación
    coord_report = {}
    canon_lat, canon_lon = {}, {}
    for est, g in df.groupby("CodigoEstacion"):
        pairs = g.groupby(["lat_raw", "lon_raw"]).size().sort_values(ascending=False)
        (la, lo) = sorted([k for k, v in pairs.items() if v == pairs.max()])[0]
        canon_lat[est], canon_lon[est] = la, lo
        coord_report[est] = {
            "variantes": [{"lat": float(k[0]), "lon": float(k[1]), "filas": int(v),
                           "dist_a_canonica_m": round(haversine_m(la, lo, k[0], k[1]), 2)}
                          for k, v in pairs.items()],
        }
    df["latitud"] = df["CodigoEstacion"].map(canon_lat)
    df["longitud"] = df["CodigoEstacion"].map(canon_lon)

    # --- rechazos
    df["motivo"] = ""
    df.loc[df["valor"].isna(), "motivo"] = "valor_no_numerico_o_nulo"
    df.loc[(df["motivo"] == "") & df["fecha"].isna(), "motivo"] = "fecha_invalida"
    df.loc[(df["motivo"] == "") & df[["lat_raw", "lon_raw"]].isna().any(axis=1), "motivo"] = "coordenada_invalida"

    valid = df["motivo"] == ""
    # duplicados por clave: conflicto de valores -> se rechazan todas las copias
    kd = df[valid].copy()
    kd["_k"] = list(zip(kd["CodigoEstacion"], kd["CodigoSensor"], kd["fecha"]))
    nun = kd.groupby("_k")["valor"].transform("nunique")
    cnt = kd.groupby("_k")["valor"].transform("size")
    conflict = (cnt > 1) & (nun > 1)
    df.loc[conflict[conflict].index, "motivo"] = "clave_duplicada_con_valores_distintos"
    dup = kd.loc[(cnt > 1) & (nun == 1)].duplicated("_k", keep="first")
    df.loc[dup[dup].index, "motivo"] = "duplicado_exacto"

    # picos aislados (solo sobre filas que siguen vigentes)
    cand = df[df["motivo"] == ""]
    keep, passes = spike_flags(cand)
    df.loc[keep[~keep].index, "motivo"] = "pico_aislado_vs_mediana_movil"

    clean_df = df[df["motivo"] == ""].copy()
    out = pd.DataFrame({
        "codigo_estacion": clean_df["CodigoEstacion"],
        "nombre_estacion": clean_df["NombreEstacion"],
        "departamento": clean_df["Departamento"],
        "municipio": clean_df["Municipio"],
        "zona_hidrografica": clean_df["ZonaHidrografica"],
        "latitud": clean_df["latitud"],
        "longitud": clean_df["longitud"],
        "codigo_sensor": clean_df["CodigoSensor"],
        "descripcion_sensor": clean_df["DescripcionSensor"],
        "unidad_medida": clean_df["UnidadMedida"],
        "fecha_observacion": clean_df["fecha"].dt.strftime("%Y-%m-%dT%H:%M:%S"),
        "valor_c": clean_df["valor"],
    })
    out = out.sort_values(["codigo_estacion", "codigo_sensor", "fecha_observacion"],
                          kind="mergesort").reset_index(drop=True)
    rej = df[df["motivo"] != ""][["linea_original", *KEY, "ValorObservado", "NombreEstacion", "motivo"]]
    rej = rej.rename(columns={"NombreEstacion": "nombre_estacion_normalizado"})
    return out, rej, df, {"coordenadas": coord_report, "pasadas_picos": passes,
                          "nombres_canonicos": canon_name.to_dict()}


# --------------------------------------------------------------------------
# 3) Resumen
# --------------------------------------------------------------------------
def build_summary(df_raw, df_work, out, rej, meta, enc, in_path, paths, pii, perfil, origen=None):
    S = {}
    if origen:
        S["origen_api"] = origen
    S["archivo_entrada"] = {"nombre": in_path.name, "bytes": in_path.stat().st_size,
                            "sha256": sha256(in_path), "codificacion": enc,
                            "filas_datos": int(len(df_raw)), "columnas": list(df_raw.columns)}
    S["pandas"] = pd.__version__
    S["numpy"] = np.__version__
    S["filas_salida"] = int(len(out))
    S["filas_rechazadas"] = int(len(rej))
    S["rechazos_por_motivo"] = {k: int(v) for k, v in rej["motivo"].value_counts().items()}
    S["balance_ok"] = bool(len(out) + len(rej) == len(df_raw))

    # variantes de formato detectadas en el original
    var = {}
    for c in ["Departamento", "Municipio", "ZonaHidrografica", "NombreEstacion"]:
        var[c] = {k: int(v) for k, v in df_raw[c].value_counts().items()}
    S["variantes_texto_original"] = var
    S["coordenadas_por_estacion"] = meta["coordenadas"]
    S["nombres_canonicos"] = meta["nombres_canonicos"]
    S["pasadas_convergencia_picos"] = meta["pasadas_picos"]

    # duplicados: dónde están
    dm = df_work[df_work["motivo"] == "duplicado_exacto"]
    if len(dm):
        S["duplicados"] = {
            "filas_eliminadas": int(len(dm)),
            "fecha_min": str(dm["fecha"].min()), "fecha_max": str(dm["fecha"].max()),
            "claves_afectadas": int(dm.drop_duplicates(KEY).shape[0]),
            "copias_extra_por_clave": sorted(
                int(x) for x in dm.groupby(KEY).size().unique()),
        }

    # series
    o = out.copy()
    o["fecha"] = pd.to_datetime(o["fecha_observacion"])
    series = []
    gaps_all = []
    for (est, sen), g in o.groupby(["codigo_estacion", "codigo_sensor"]):
        g = g.sort_values("fecha")
        dt = g["fecha"].diff().dt.total_seconds().div(60)
        cad = dt.dropna().round().mode()
        gaps = g.loc[dt > CONFIG["GAP_REPORT_MINUTES"], "fecha"]
        for end in gaps.index:
            pos = g.index.get_loc(end)
            gaps_all.append({"estacion": est, "sensor": sen,
                             "desde": str(g["fecha"].iloc[pos - 1]), "hasta": str(g["fecha"].iloc[pos]),
                             "dias": round(float(dt.loc[end]) / 1440, 2)})
        series.append({
            "estacion": est, "nombre": g["nombre_estacion"].iloc[0], "sensor": sen,
            "descripcion": g["descripcion_sensor"].iloc[0], "filas": int(len(g)),
            "desde": str(g["fecha"].min()), "hasta": str(g["fecha"].max()),
            "cadencia_tipica_min": float(cad.iloc[0]) if len(cad) else None,
            "valor_min": float(g["valor_c"].min()), "valor_p50": float(g["valor_c"].median()),
            "valor_media": round(float(g["valor_c"].mean()), 3), "valor_max": float(g["valor_c"].max()),
        })
    S["series"] = series
    S["huecos_mayores_a_1_dia"] = sorted(gaps_all, key=lambda x: (x["desde"], x["estacion"], x["sensor"]))

    # hueco global (sin ninguna serie con dato)
    days = o["fecha"].dt.normalize().drop_duplicates().sort_values()
    dd = days.diff().dt.days
    glob = []
    for i in dd[dd > 1].index:
        pos = days.index.get_loc(i)
        glob.append({"ultimo_dia_con_datos": str(days.iloc[pos - 1].date()),
                     "siguiente_dia_con_datos": str(days.iloc[pos].date()),
                     "dias_completos_sin_datos": int(dd.loc[i] - 1)})
    S["dias_sin_datos_en_ninguna_serie"] = glob

    # ciclo diario (hora del texto, sin asumir zona horaria)
    cyc = {}
    for (est, sen), g in o.groupby(["codigo_estacion", "codigo_sensor"]):
        m = g.groupby(g["fecha"].dt.hour)["valor_c"].mean()
        cyc[f"{est}/{sen}"] = {"hora_max": int(m.idxmax()), "hora_min": int(m.idxmin()),
                               "amplitud_c": round(float(m.max() - m.min()), 2)}
    S["ciclo_diario_horas_del_texto"] = cyc

    S["pii"] = {"hallazgos_a_revisar": pii}
    S["perfil_columnas"] = perfil.to_dict(orient="records")
    S["salidas_sha256"] = {Path(p).name: sha256(Path(p)) for p in paths}
    S["config"] = {k: (sorted(v) if isinstance(v, set) else v) for k, v in CONFIG.items()}
    return S


def fmt_md(S) -> str:
    L = []
    a = S["archivo_entrada"]
    L += ["# Resumen de calidad: temperatura del aire", ""]
    if "origen_api" in S:
        origen = S["origen_api"]
        L += [
            "## Origen: API Socrata", "",
            f"- URL: `{origen['api_url']}`",
            f"- Filtro SoQL: `{origen['filtro_soql']}`",
            f"- Filas reportadas por la API: {origen['filas_reportadas_por_api']:,}; "
            f"descargadas: {origen['filas_descargadas']:,}",
            "- Sensores devueltos: " + "; ".join(
                f"`{item['CodigoSensor']}` {item['DescripcionSensor']} ({item['filas']:,})"
                for item in origen["sensores_devueltos"]),
            "- Departamento / municipio devueltos: " + "; ".join(
                f"{item['Departamento']} / {item['Municipio']} ({item['filas']:,})"
                for item in origen["departamento_municipio_devueltos"]),
            "", "Revisa que el sensor corresponda a la variable que esperabas.", "",
        ]
    L += [f"- Archivo: `{a['nombre']}` ({a['bytes']:,} bytes), codificación **{a['codificacion']}**",
          f"- SHA-256 entrada: `{a['sha256']}`",
          f"- Filas de datos: **{a['filas_datos']:,}**; filas limpias: **{S['filas_salida']:,}**; "
          f"rechazadas: **{S['filas_rechazadas']:,}** (balance {'OK' if S['balance_ok'] else 'ERROR'})", ""]
    L += ["## Rechazos por motivo", "", "| Motivo | Filas |", "|---|---:|"]
    for k, v in S["rechazos_por_motivo"].items():
        L.append(f"| {k} | {v:,} |")
    L += ["", "## Series resultantes", "",
          "| Estación | Sensor | Filas | Desde | Hasta | Cadencia (min) | Mín | Mediana | Media | Máx |",
          "|---|---|---:|---|---|---:|---:|---:|---:|---:|"]
    for s in S["series"]:
        L.append(f"| {s['estacion']} {s['nombre']} | {s['sensor']} | {s['filas']:,} | {s['desde']} | {s['hasta']} | "
                 f"{s['cadencia_tipica_min']:g} | {s['valor_min']:g} | {s['valor_p50']:g} | {s['valor_media']:g} | {s['valor_max']:g} |")
    L += ["", "## Huecos de más de 1 día (tras limpiar)", ""]
    if S["huecos_mayores_a_1_dia"]:
        L += ["| Estación | Sensor | Desde | Hasta | Días |", "|---|---|---|---|---:|"]
        for g in S["huecos_mayores_a_1_dia"]:
            L.append(f"| {g['estacion']} | {g['sensor']} | {g['desde']} | {g['hasta']} | {g['dias']} |")
    else:
        L.append("Ninguno.")
    L += ["", "## Días completos sin datos en ninguna serie", ""]
    L += [f"- Entre {g['ultimo_dia_con_datos']} y {g['siguiente_dia_con_datos']}: {g['dias_completos_sin_datos']} días completos"
          for g in S["dias_sin_datos_en_ninguna_serie"]] or ["Ninguno."]
    if "duplicados" in S:
        d = S["duplicados"]
        L += ["", "## Duplicados", "",
              f"- {d['filas_eliminadas']:,} filas eliminadas en {d['claves_afectadas']:,} claves; "
              f"fechas {d['fecha_min']} a {d['fecha_max']}; copias extra por clave: {d['copias_extra_por_clave']}"]
    L += ["", "## Variantes de escritura en el original", ""]
    for c, v in S["variantes_texto_original"].items():
        L.append(f"- **{c}**: " + "; ".join(f"`{k}` ({n:,})" for k, n in v.items()))
    L += ["", "## Coordenadas por estación", ""]
    for est, r in S["coordenadas_por_estacion"].items():
        for v in r["variantes"]:
            L.append(f"- {est}: ({v['lat']}, {v['lon']}) en {v['filas']:,} filas; "
                     f"distancia a la canónica {v['dist_a_canonica_m']} m")
    L += ["", "## Datos personales (revisión automática)", ""]
    if S["pii"]["hallazgos_a_revisar"]:
        for p in S["pii"]["hallazgos_a_revisar"]:
            L.append(f"- `{p['columna']}`: coincide por nombre {p['coincide_por_nombre']}, "
                     f"por valor {p['coincide_por_valor']}; {p['valores_unicos']} valores únicos: {p['ejemplos']}")
    else:
        L.append("Sin coincidencias.")
    L += ["", "## Perfil de columnas (archivo original)", "",
          "| Columna | Tipo inferido | Nulos | Únicos | Observaciones |", "|---|---|---:|---:|---|"]
    for p in S["perfil_columnas"]:
        L.append(f"| {p['columna']} | {p['tipo_inferido']} | {p['nulos']} | {p['unicos']} | {p['observaciones']} |")
    L += ["", "## Salidas (SHA-256)", ""] + [f"- `{k}`: `{v}`" for k, v in S["salidas_sha256"].items()]
    return "\n".join(L) + "\n"


# --------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--input", type=Path, help="CSV local")
    src.add_argument("--api-url", help="endpoint Socrata, p. ej. https://www.datos.gov.co/resource/XXXX-XXXX.json")
    ap.add_argument("--outdir", required=True, type=Path)
    ap.add_argument("--departamento", help="filtro API (sin distinguir mayúsculas)")
    ap.add_argument("--municipio", help="filtro API (sin distinguir mayúsculas)")
    ap.add_argument("--desde", help="filtro API: fecha inicial inclusive, AAAA-MM-DD")
    ap.add_argument("--hasta", help="filtro API: fecha final EXCLUSIVA, AAAA-MM-DD")
    ap.add_argument("--where", help="condición SoQL adicional")
    ap.add_argument("--excluir", nargs="*", default=[], metavar="CODIGO",
                    help="códigos de estación (CodigoEstacion) a descartar antes de "
                         "perfilar y limpiar. No cambia ninguna regla de limpieza; "
                         "solo quita esas filas de la entrada.")
    ap.add_argument("--page-size", type=int, default=API_MAX_PAGE)
    ap.add_argument("--app-token", default=os.environ.get("SOCRATA_APP_TOKEN"),
                    help="token de aplicación Socrata (o variable SOCRATA_APP_TOKEN)")
    args = ap.parse_args()
    args.outdir.mkdir(parents=True, exist_ok=True)

    origen = None
    if args.api_url:
        in_path, origen = download_snapshot(args, args.outdir)
    else:
        in_path = args.input

    enc = detect_encoding(in_path)
    df_raw = pd.read_csv(in_path, dtype=str, keep_default_na=False, encoding=enc)

    # Exclusión de estaciones por código (antes de perfilar/limpiar). No altera
    # ninguna regla de limpieza: solo descarta filas cuyo CodigoEstacion esté en
    # la lista. Se aplica aquí para que esas estaciones no aparezcan en el perfil,
    # ni en los rechazos, ni en los agregados, ni en la app.
    if args.excluir:
        codigos = {c.strip() for c in args.excluir if c.strip()}
        antes = len(df_raw)
        presentes = sorted(codigos & set(df_raw["CodigoEstacion"].unique()))
        ausentes = sorted(codigos - set(df_raw["CodigoEstacion"].unique()))
        df_raw = df_raw[~df_raw["CodigoEstacion"].isin(codigos)].reset_index(drop=True)
        print(f"Exclusión por código: {antes - len(df_raw):,} filas quitadas "
              f"({len(df_raw):,} quedan). Códigos encontrados: {presentes or 'ninguno'}.")
        if ausentes:
            print(f"  AVISO: estos códigos a excluir no estaban en los datos: {ausentes}")

    perfil = profile_columns(df_raw)
    pii = pii_scan(df_raw)
    out, rej, df_work, meta = clean(df_raw)

    p_clean = args.outdir / "temperatura_limpia.csv"
    p_rej = args.outdir / "temperatura_rechazados.csv"
    p_prof = args.outdir / "perfil_columnas.csv"
    out.to_csv(p_clean, index=False, encoding="utf-8", lineterminator="\n")
    rej.to_csv(p_rej, index=False, encoding="utf-8", lineterminator="\n")
    perfil.to_csv(p_prof, index=False, encoding="utf-8", lineterminator="\n")

    S = build_summary(df_raw, df_work, out, rej, meta, enc, in_path,
                      [p_clean, p_rej, p_prof], pii, perfil, origen)
    (args.outdir / "resumen_calidad.json").write_text(
        json.dumps(S, ensure_ascii=False, indent=2, sort_keys=True), encoding="utf-8")
    (args.outdir / "resumen_calidad.md").write_text(fmt_md(S), encoding="utf-8")
    print(f"OK: {len(df_raw):,} filas -> {len(out):,} limpias + {len(rej):,} rechazadas")
    if not S["balance_ok"]:
        sys.exit("ERROR: el balance entrada = salida + rechazos no cuadra")


if __name__ == "__main__":
    main()
