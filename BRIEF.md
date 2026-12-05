# Brief del producto

## Problema en una frase

Quien necesita saber cuáles fueron los días más calurosos de Medellín en 2026 hoy tiene que abrir un CSV de más de 230 mil filas con picos erróneos, duplicados y huecos, y no puede confiar en lo que ve.

## Usuario y decisión

**Usuario** (hipótesis a validar con 2 o 3 entrevistas): analista o comunicador de una entidad pública, o periodista de datos, que explica qué pasó con el calor en la ciudad.

**Decisión:** qué días señalar como los más extremos del año, sabiendo qué tan confiable es esa cifra. Con solo temperatura el producto no puede decir si hubo "ola de calor" ni qué impacto tuvo.

## Funcionalidades (3)

1. Ranking de días más calurosos con selector de estación y los empates visibles, sin cortar en 5.
2. Detalle del día: curva de lecturas de ese día con el máximo marcado, y la otra estación al lado para contrastar.
3. Patrón del año: calor por mes y hora en que ocurre el máximo diario.

Además, en todas las pantallas: **frescura del dato**. La app muestra cuándo se generaron los datos (`generado_en`) y la fecha de la última observación (`ultimo_dato`). Los últimos días de la serie se marcan como provisionales.

## Pantallas y qué dato las alimenta

| Pantalla | Muestra | Dato |
| --- | --- | --- |
| Ranking (inicio) | Top de días, más una franja del máximo diario del año con huecos en blanco y un panel de confiabilidad (filas rechazadas, máximo sin limpiar frente al limpio) | JSON de máximo diario y de confiabilidad, generados a partir de `temperatura_limpia.csv` |
| Detalle del día | Curva de ese día en ambas estaciones. Olaya Herrera cada 2 min | JSON de detalle por día |
| Patrón del año | Calor por mes y hora en que ocurre el máximo diario | JSON de patrón por mes y hora |

Series: Santa Elena con el sensor `0068` y Aeropuerto Olaya Herrera con el `0071`. No se mezclan sensores.

## Arquitectura de datos

```
fuente → limpieza → agregados → JSON → route handlers (caché de 10 min, respaldo) → pantallas
```

- Un script genera los JSON de agregados. La app no lee el CSV completo.
- Los route handlers de Next.js sirven los JSON con caché de 10 minutos y usan una copia de respaldo si el archivo principal falta. Si no hay ninguno, la interfaz muestra un error claro.
- **Fuente hoy:** `data/clean/temperatura_limpia.csv`, con corte al 2 de diciembre de 2026.
- **Fuente con actualización diaria:** el conjunto de datos.gov.co se actualiza cada día. Un script descarga desde la API (`--api-url`) con filtros por estación, sensor y fecha, convierte la descarga al formato que espera la limpieza, vuelve a limpiar y a agregar, y regenera los JSON. Si falla, no sobrescribe los archivos existentes. Una tarea diaria en GitHub Actions lo ejecuta y hace commit; Vercel redespliega.
- La fecha de corte que ve el usuario sale de `ultimo_dato`, no se escribe a mano.

## El hallazgo que queremos mostrar

Con corte al 2 de diciembre de 2026, el día más caluroso del año fue el 20 de mayo, con 33,7 °C, y las máximas del top están muy juntas (del orden de 33,7 a 32,7 °C), así que ningún día se despega del resto. Se apoya en que 4 de los 5 días más calurosos de Santa Elena coinciden con los de Olaya Herrera, lo que sugiere que son días calurosos de verdad y no fallos de un sensor. Al lado se muestra el contraste con el dato sin limpiar, donde el "máximo" sería de 48 °C; además, el calor de 2026 se concentra de mayo en adelante.

Con la actualización diaria estas cifras pueden cambiar. El texto del hallazgo en la app se genera desde los JSON; el del README y el video se escribe con la cifra del día de la entrega.

## Estado de la entrega (viernes 4 de diciembre)

Todo lo planeado quedó entregado. Resumen de lo que hoy se tiene:

- **Datos:** CSV limpio, diccionario, script de limpieza reproducible, script de agregados y script de verificación de cifras.
- **App:** ranking, detalle del día y patrón del año, con route handlers que sirven los JSON desde el servidor, caché de 10 minutos, respaldo en `data/backup/` y error 503 claro si falta la fuente.
- **Fuente:** ID del conjunto (`sbwg-7ju4`) y licencia (CC BY-SA 4.0) confirmados contra la ficha oficial de datos.gov.co; ambos citados en el README y el diccionario.
- **Despliegue:** app pública en Vercel (ver URL en el README), con los JSON incluidos en el bundle.
- **README del reto:** pregunta, fuente con licencia y fecha de corte, cómo correrlo, cómo se usó la IA e integrantes.
- **Actualización diaria:** `scripts/actualizar_datos.py` descarga de la API, limpia y regenera los JSON; una tarea en GitHub Actions (`.github/workflows/actualizar-datos.yml`) lo corre a diario y commitea los cambios, y Vercel redespliega.

Queda fuera del alcance del MVP y pasa a la v2 lo listado abajo.

## Para la versión 2

- Más estaciones y más años, para comparar contra un clima normal. Con un solo año no se puede decir si 2026 fue inusual.
- Definición de "ola de calor" y alertas, que requieren umbrales de una fuente externa.
- Humedad o índice de calor, que no están en este dato.
- Aclarar la zona horaria con el publicador. Hoy no está documentada y el máximo diario cae sobre todo entre las 17 y las 19 h, así que el MVP muestra la hora tal como viene en el archivo, con esa nota.
- Decidir cómo combinar los sensores 0068 y 0071 de Olaya Herrera.
- Tratamiento fino de los datos recientes: la mediana móvil puede limpiar distinto los últimos días cuando llega más información.
- API pública y compartir en imagen.

## Riesgos abiertos

- La zona horaria de las fechas no está documentada por el publicador; el MVP muestra la hora tal como viene, con esa nota visible.

Resueltos durante la entrega: el ID del conjunto (`sbwg-7ju4`) y su licencia (CC BY-SA 4.0) quedaron confirmados contra la ficha oficial de datos.gov.co.