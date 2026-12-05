# Resumen de calidad: temperatura del aire

**Archivo:** `Temperatura_Ambiente_del_Aire_20261130.csv` (42,274,235 bytes), codificación UTF-8  
**SHA-256 de entrada:** `e445c120a717090fb870f6ada4f1d42ba625fa081f87a2232f4034444254b2f7`

- Filas de datos: **234,066**
- Filas limpias: **220,053**
- Filas rechazadas: **14,013** (balance OK)

## Rechazos por motivo

| Motivo | Filas |
| --- | ---: |
| `duplicado_exacto` | 13,680 |
| `pico_aislado_vs_mediana_movil` | 333 |

## Series resultantes

| Estación | Sensor | Filas | Desde | Hasta | Cadencia (min) | Mín | Mediana | Media | Máx |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 0027010810 SANTA ELENA | 0068 | 6,982 | 2026-01-02 00:00:00 | 2026-11-29 23:00:00 | 60 | 8.9 | 13.2 | 14.003 | 22.3 |
| 0027015330 AEROPUERTO OLAYA HERRERA | 0068 | 7,096 | 2026-01-02 00:00:00 | 2026-11-29 23:00:00 | 60 | 14.5 | 21.6 | 22.561 | 33.2 |
| 0027015330 AEROPUERTO OLAYA HERRERA | 0071 | 205,975 | 2026-01-01 23:14:00 | 2026-11-29 12:12:00 | 2 | 14 | 21.5 | 22.522 | 33.7 |

## Huecos de más de 1 día (tras limpiar)

| Estación | Sensor | Desde | Hasta | Días |
| --- | --- | --- | --- | ---: |
| 0027010810 | 0068 | 2026-01-24 23:00:00 | 2026-01-26 00:00:00 | 1.04 |
| 0027015330 | 0068 | 2026-01-24 23:00:00 | 2026-01-26 00:00:00 | 1.04 |
| 0027015330 | 0071 | 2026-01-24 23:58:00 | 2026-01-26 00:00:00 | 1.0 |
| 0027010810 | 0068 | 2026-05-16 23:00:00 | 2026-05-18 00:00:00 | 1.04 |
| 0027015330 | 0068 | 2026-05-16 23:00:00 | 2026-05-18 00:00:00 | 1.04 |
| 0027015330 | 0071 | 2026-05-16 23:58:00 | 2026-05-18 00:00:00 | 1.0 |
| 0027010810 | 0068 | 2026-07-04 13:00:00 | 2026-07-07 00:00:00 | 2.46 |
| 0027015330 | 0068 | 2026-07-04 14:00:00 | 2026-07-07 03:00:00 | 2.54 |
| 0027015330 | 0071 | 2026-07-04 14:12:00 | 2026-07-07 02:54:00 | 2.53 |
| 0027010810 | 0068 | 2026-07-24 23:00:00 | 2026-08-12 00:00:00 | 18.04 |
| 0027015330 | 0068 | 2026-07-24 23:00:00 | 2026-08-12 00:00:00 | 18.04 |
| 0027015330 | 0071 | 2026-07-24 23:58:00 | 2026-08-12 00:00:00 | 18.0 |
| 0027010810 | 0068 | 2026-08-17 23:00:00 | 2026-08-20 00:00:00 | 2.04 |
| 0027015330 | 0068 | 2026-08-17 23:00:00 | 2026-08-20 00:00:00 | 2.04 |
| 0027015330 | 0071 | 2026-08-17 23:58:00 | 2026-08-20 00:00:00 | 2.0 |
| 0027010810 | 0068 | 2026-08-26 23:00:00 | 2026-09-04 00:00:00 | 8.04 |
| 0027010810 | 0068 | 2026-11-14 23:00:00 | 2026-11-19 00:00:00 | 4.04 |
| 0027015330 | 0068 | 2026-11-14 23:00:00 | 2026-11-19 00:00:00 | 4.04 |
| 0027015330 | 0071 | 2026-11-14 23:58:00 | 2026-11-19 00:00:00 | 4.0 |

### Días completos sin datos en ninguna serie

| Intervalo | Días completos |
| --- | ---: |
| 2026-01-24 a 2026-01-26 | 1 |
| 2026-05-16 a 2026-05-18 | 1 |
| 2026-07-04 a 2026-07-07 | 2 |
| 2026-07-24 a 2026-08-12 | 18 |
| 2026-08-17 a 2026-08-20 | 2 |
| 2026-11-14 a 2026-11-19 | 4 |

## Duplicados

Se eliminaron **13,680 filas** en **760 claves**, con fechas entre `2026-07-24 00:00:00` y `2026-07-24 23:58:00`. Copias extra por clave: `[18]`.

## Variantes de escritura en el original

| Campo | Valores y filas |
| --- | --- |
| Departamento | ANTIOQUIA (160,059); Antioquia (74,007) |
| Municipio | MEDELLÍN (160,059); Medellín (74,007) |
| ZonaHidrografica | NECHÍ (160,059); Nechí (74,007) |
| NombreEstacion | AEROPUERTO OLAYA HERRERA (154,945); AEROPUERTO OLAYA HERRERA [27015330] (71,725); SANTA ELENA (5,114); SANTA ELENA - AUT [27010810] (2,282) |

## Coordenadas por estación

| Estación | Coordenadas | Filas | Distancia a la canónica |
| --- | --- | ---: | ---: |
| 0027010810 | (6.196888889, -75.51675) | 5,426 | 0.0 m |
| 0027010810 | (6.196855556, -75.516861111) | 1,970 | 12.83 m |
| 0027015330 | (6.2246389, -75.5882) | 226,670 | 0.0 m |

## Datos personales (revisión automática)

`NombreEstacion`: coincide por nombre `['nombre']`, por valor `{}`; 4 valores únicos: `['AEROPUERTO OLAYA HERRERA', 'AEROPUERTO OLAYA HERRERA [27015330]', 'SANTA ELENA', 'SANTA ELENA - AUT [27010810]']`.

## Perfil de columnas (archivo original)

| Columna | Tipo inferido | Nulos | Únicos | Observaciones |
| --- | --- | ---: | ---: | --- |
| CodigoEstacion | código (texto de largo fijo con ceros a la izquierda) | 0 | 2 | |
| CodigoSensor | código (texto de largo fijo con ceros a la izquierda) | 0 | 2 | |
| FechaObservacion | fecha-hora (texto `%Y %b %d %I:%M:%S %p`) | 0 | 206,656 | |
| ValorObservado | decimal (coma decimal, texto) | 0 | 261 | min=0, mediana=21.3, max=48; 23,249 sin parte decimal (p. ej. `23` por 23,0) |
| NombreEstacion | texto | 0 | 4 | |
| Departamento | texto | 0 | 2 | 2 variantes de escritura -> 1 tras normalizar mayúsculas/tildes |
| Municipio | texto | 0 | 2 | 2 variantes de escritura -> 1 tras normalizar mayúsculas/tildes |
| ZonaHidrografica | texto | 0 | 2 | 2 variantes de escritura -> 1 tras normalizar mayúsculas/tildes |
| Latitud | decimal (coma decimal, texto) | 0 | 3 | min=6.19686, mediana=6.22464, max=6.22464 |
| Longitud | decimal (coma decimal, texto) | 0 | 3 | min=-75.5882, mediana=-75.5882, max=-75.5168 |
| DescripcionSensor | texto | 0 | 2 | |
| UnidadMedida | texto | 0 | 1 | |

## Salidas (SHA-256)

| Archivo | SHA-256 |
| --- | --- |
| `temperatura_limpia.csv` | `66f61c678446a729da4a303cd4b728fcbded5b3ae3da48d45f27ea7e00d6c7f0` |
| `temperatura_rechazados.csv` | `d25a3902da3bceb3bbb3db6aa67b860436002319d513226cc2db4691364eaedb` |
| `perfil_columnas.csv` | `af2c38fc99f18e86c5a995e6f9bff673152dfc2857483493bd43d201f29776be` |

## Brief del producto

El planteamiento del producto, usuario objetivo, decisión a informar, funcionalidades y alcance inicial está en [`BRIEF.md`](../BRIEF.md).
