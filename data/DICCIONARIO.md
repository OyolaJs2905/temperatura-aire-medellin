# Diccionario de datos: `temperatura_limpia.csv`

Describe el archivo **limpio** que lee la app, no el original. El detalle de la limpieza está en el reporte de calidad.

- **Fuente:** datos.gov.co, conjunto "Temperatura Ambiente del Aire" (IDEAM), ID `sbwg-7ju4`. Archivo original descargado el 30 de noviembre de 2026.
- **Licencia:** Creative Commons Attribution–ShareAlike 4.0 International (CC BY-SA 4.0). Términos: https://creativecommons.org/licenses/by-sa/4.0/legalcode. Dato abierto publicado en cumplimiento de la Ley 1712 de 2014.
- **Fecha de corte (`ultimo_dato`):** 2 de diciembre de 2026.
- **Cobertura:** 2 estaciones de Medellín, 3 series, del 2026-01-01 al 2026-12-02.
- **Filas:** 215.471 limpias (de 234.066 en el original; 14.015 rechazadas).
- **Datos personales:** ninguno. Los campos son estaciones meteorológicas y mediciones. La revisión automática marcó `nombre_estacion` por llamarse "nombre", pero contiene nombres de estaciones, no de personas.
- **Unicidad:** no hay filas idénticas repetidas (se eliminaron 13.680 duplicados exactos, todos del 24 de julio de 2026).

## Formato del archivo

- CSV con una fila de encabezado y separador de coma.
- Punto como separador decimal.
- Textos en MAYÚSCULAS (estación, departamento, municipio, zona hidrográfica y descripción del sensor).
- Fechas en formato ISO 8601 sin zona horaria: `AAAA-MM-DDTHH:MM:SS`.
- Codificación esperada: UTF-8. Ver la nota de codificación al final.

## Columnas

| # | Columna | Tipo | Significado | Valores / rango | Ejemplo | Transformación respecto al original |
|---|---|---|---|---|---|---|
| 1 | `codigo_estacion` | texto (10 dígitos) | Código IDEAM de la estación meteorológica | `0027010810` (Santa Elena), `0027015330` (Aeropuerto Olaya Herrera) | `0027010810` | Se conserva como texto para no perder los ceros a la izquierda |
| 2 | `nombre_estacion` | texto | Nombre de la estación | `SANTA ELENA`, `AEROPUERTO OLAYA HERRERA` | `SANTA ELENA` | En el original había 4 variantes (con sufijos como `[27015330]` o `- AUT`); se unificaron a una por estación |
| 3 | `departamento` | texto | Departamento donde está la estación | `ANTIOQUIA` | `ANTIOQUIA` | Unificadas las variantes de mayúsculas |
| 4 | `municipio` | texto | Municipio donde está la estación | `MEDELLÍN` | `MEDELLÍN` | Unificadas las variantes de mayúsculas y tildes |
| 5 | `zona_hidrografica` | texto | Zona hidrográfica de la estación | `NECHÍ` | `NECHÍ` | Unificadas las variantes de mayúsculas |
| 6 | `latitud` | decimal (grados) | Latitud de la estación, en grados decimales | 6.1969 (Santa Elena); 6.2246 (Olaya Herrera) | `6.196888889` | Coma decimal cambiada a punto |
| 7 | `longitud` | decimal (grados) | Longitud de la estación, en grados decimales | -75.5168 (Santa Elena); -75.5882 (Olaya Herrera) | `-75.51675` | Coma decimal cambiada a punto |
| 8 | `codigo_sensor` | texto (4 dígitos) | Código del sensor que hizo la medición | `0068`, `0071` | `0068` | Se conserva como texto para no perder los ceros |
| 9 | `descripcion_sensor` | texto | Qué mide el sensor | `0068`: `TEMPERATURA DEL AIRE A 2 m`. `0071`: pendiente de confirmar | `TEMPERATURA DEL AIRE A 2 m` | Sin cambios |
| 10 | `unidad_medida` | texto | Unidad de `valor_c` | `°C` | `°C` | Sin cambios |
| 11 | `fecha_observacion` | fecha y hora | Momento de la medición, sin zona horaria | 2026-01-01T23:14:00 a 2026-12-02T23:00:00 | `2026-01-02T00:00:00` | Convertida del formato original `AAAA mmm dd hh:mm:ss AM/PM` a ISO 8601 |
| 12 | `valor_c` | decimal | Temperatura del aire a 2 m de altura, en grados Celsius | 8,9 a 33,7 °C | `13.3` | Coma decimal cambiada a punto; se eliminaron 335 picos aislados frente a la mediana móvil |

## Series (estación + sensor)

| Estación | Sensor | Filas | Cadencia | Rango de `valor_c` |
|---|---|---:|---|---|
| 0027010810 Santa Elena | 0068 | 7.074 | cada 60 min | 8,9 a 22,3 °C |
| 0027015330 Aeropuerto Olaya Herrera | 0068 | 7.191 | cada 60 min | 14,5 a 33,2 °C |
| 0027015330 Aeropuerto Olaya Herrera | 0071 | 208.397 | cada 2 min | 14,0 a 33,7 °C |

Los sensores `0068` y `0071` miden a distinta cadencia, así que no se deben promediar ni contar filas entre ellos sin agrupar por `codigo_sensor`.

## Reglas de limpieza aplicadas

| Regla | Filas |
|---|---:|
| `duplicado_exacto`: fila idéntica repetida | 13.680 |
| `pico_aislado_vs_mediana_movil`: valor que se aleja de la mediana móvil de su serie | 335 |

Las filas rechazadas quedan en `temperatura_rechazados.csv`.

## Limitaciones conocidas

- Hay huecos sin datos en varias fechas de todas las series (p. ej. un hueco largo de 18 días entre el 24 de julio y el 12 de agosto). No se interpolan: se muestran en blanco. Los huecos de julio y agosto pueden afectar los promedios mensuales. La lista completa y actualizada de huecos está en el reporte de calidad que genera el script.
- Una serie horaria puede tener horas sueltas faltantes. Por ejemplo, en la muestra de Santa Elena del 2 de enero no aparece la hora de las 02:00. Al graficar, no se debe asumir una fila por hora.
- Solo hay 2 estaciones, así que los resultados no representan toda la ciudad.
- Las fechas no traen zona horaria. Antes de mostrarlas al usuario, confirmar si son hora local de Colombia (UTC-5) o UTC.

## Nota de codificación

El CSV limpio y los JSON generados están en UTF-8 correcto: `MEDELLÍN`, `NECHÍ` y
`°C` se guardan bien (verificado a nivel de bytes). Si en algún visor o terminal
se ven como `MEDELLÃN` o `Â°C`, es un problema de visualización de ese programa,
no del archivo.
