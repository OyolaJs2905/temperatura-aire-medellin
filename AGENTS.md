# AGENTS.md: reglas del proyecto

## Qué es esto
MVP web que responde: ¿cuáles fueron los días más calurosos de Medellín en 2026 y qué tan confiable es esa cifra? El contexto completo está en `BRIEF.md`. El significado de cada columna está en `data/DICCIONARIO.md`.

## Stack
- Next.js (App Router) con TypeScript y Tailwind.
- Los datos se sirven desde el servidor con route handlers (`app/api/...`). No hay base de datos ni servicios externos. No usar `output: 'export'`.
- Se despliega en Vercel desde GitHub.
- Sin llaves ni servicios de pago. Las visualizaciones se dibujan con SVG o CSS, o con una librería ligera si el plan lo justifica.

## Flujo de datos
```
fuente (hoy: CSV limpio; después: API de datos.gov.co)
   → scripts/ (agregados, sin volver a limpiar)
   → data/generated/*.json
   → route handlers con caché de 10 minutos
   → pantallas
```
- Hoy la fuente es `data/clean/temperatura_limpia.csv` (220.053 filas, 2 estaciones, 3 series). Ese CSV ya está limpio: el script de agregados no vuelve a quitar duplicados ni picos.
- El script recibe la fuente como argumento (`--csv ...` hoy; `--api-url ...` más adelante) y se puede volver a correr con un solo comando.
- Cada JSON generado incluye `generado_en` (cuándo se creó) y `ultimo_dato` (la fecha de la última observación). La app muestra esas fechas. **No hay una fecha de corte escrita a mano en el código.**
- Cada vez que se generan los JSON, se copian a `data/backup/`, que sí se sube a GitHub.
- La app no lee el CSV completo.
- Cada cifra que se muestra sale de los JSON. Nunca se escribe una cifra a mano en el código ni en los textos, incluido el texto del hallazgo.

## Route handlers
- Leen de `data/generated/`; si el archivo falta o está dañado, leen de `data/backup/`.
- Responden con `Cache-Control` de 10 minutos.
- Si no hay ni principal ni respaldo, responden 503 con un mensaje claro en JSON.
- La interfaz muestra un estado de carga y un estado de error legible; nunca una pantalla en blanco.

## Reglas de sensores y estaciones
- Nunca se mezclan los sensores `0068` (cada 60 min) y `0071` (cada 2 min). Siempre se agrupa por estación y sensor.
- Para el MVP, la serie de cada estación es:
  - Santa Elena (`0027010810`): sensor `0068`.
  - Aeropuerto Olaya Herrera (`0027015330`): sensor `0071`.
- El sensor `0068` de Olaya Herrera no se usa en el MVP. Se deja para la versión 2.
- Las pantallas deben decir qué sensor alimenta cada serie.

## Huecos y calidad
- Los días y horas sin datos se muestran en blanco o como corte de línea. Nunca se interpolan ni se rellenan con ceros.
- Un día sin datos no cuenta en el ranking.
- Hay un hueco de 18 días (24 jul a 12 ago) en todas las series. Debe verse en la franja anual.
- Los empates en el ranking se muestran todos, sin cortar en 5.
- El panel de confiabilidad muestra las filas rechazadas por la limpieza (con sus motivos) y el máximo del dato sin limpiar frente al limpio. Esas cifras se calculan a partir de `temperatura_rechazados.csv` y `perfil_columnas.csv`.

## Fechas y zona horaria
- Las fechas vienen sin zona horaria (`AAAA-MM-DDTHH:MM:SS`). La zona horaria no está documentada por el publicador.
- Se muestran tal como vienen, sin convertir, con una nota visible: "Hora tal como la publica la fuente; zona horaria no documentada".
- Los días se agrupan por la fecha del propio archivo.

## Fuente y licencia (debe aparecer en la app y en el README)
- Fuente: IDEAM, conjunto "Temperatura Ambiente del Aire", datos.gov.co.
- Licencia: copiar la de la ficha del conjunto.

## Codificación
- Todos los archivos en UTF-8. Si en pantalla aparece `MEDELLÃN` o `Â°C`, es un error de codificación y hay que corregirlo.

## Forma de trabajar
- Primero un plan; esperar aprobación antes de escribir código.
- Hacer commit cada vez que algo funcione.
- Probar en local, en el celular (ancho de 375 px) y con la fuente caída (renombrar `data/generated/` para comprobar que entra el respaldo).
- Incluir un script de verificación que compare 3 o 4 cifras clave de los JSON contra el CSV (día más caluroso, su valor máximo, filas rechazadas).
- No subir `.env`, llaves ni archivos grandes de `data/raw/`.
- Sin datos personales. El dato no los tiene, pero no se agregan.

## Estaciones excluidas
- PAJARITO y VILLABUENA se excluyen (por código; ver la constante en scripts/actualizar_datos.py): sus datos están muy desactualizados. No deben aparecer en JSON ni en pantallas.