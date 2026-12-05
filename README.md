# Días más calurosos de Medellín 2026

MVP web que responde una pregunta con datos abiertos del IDEAM, limpiados y
servidos desde el propio servidor, con una medida visible de qué tan confiable
es cada cifra.

**App en línea:** https://temperatura-aire-medellin.vercel.app/

Entrega del reto "De los datos abiertos al MVP con IA" — Cátedra Industria TI,
Universidad Nacional de Colombia, Sede Medellín.

## Integrantes

- Isabela Hernández Salazar
- Santiago Flórez Agudelo
- Juan José Alzate Rojas
- Simón Antonio Oyola Jiménez
- Frank Andrey Gallo Díaz

## La pregunta

¿Cuáles fueron los días más calurosos de Medellín en 2026 y qué tan confiable
es esa cifra?

La respuesta importa para quien comunica o analiza el clima de la ciudad (una
entidad pública o un periodista de datos): el dato oficial llega como un CSV de
más de 230 mil filas con duplicados, picos erróneos y huecos, difícil de usar
tal cual. La app limpia ese dato, muestra el ranking de días más calurosos por
estación y, al lado, cuánto se corrigió, para que el usuario sepa si puede
confiar en el número.

## El hallazgo

Con corte al **2 de diciembre de 2026**, el día más caluroso del año en el
Aeropuerto Olaya Herrera fue el **20 de mayo, con 33,7 °C**. Las máximas del top
están muy juntas (del orden de 33,7 a 32,7 °C), así que ningún día se despega
del resto: fue un año de varios días calurosos parecidos, no de un pico único.

El contraste con el dato **sin limpiar** es lo que da confianza: ahí el "máximo"
llegaba a **48 °C**, un valor imposible para temperatura ambiente en Medellín,
producto de fallas de sensor que la propia ficha del IDEAM advierte. Tras quitar
duplicados y picos aislados, el máximo real baja a 33,7 °C. Además, **4 de los 5
días más calurosos de Santa Elena coinciden con los de Olaya Herrera**, lo que
sugiere que fueron días calurosos de verdad y no fallos de un sensor.

Todas las cifras de la app se calculan desde los JSON generados; ninguna está
escrita a mano. Como la fuente se actualiza a diario, estas cifras pueden
cambiar; la app siempre muestra la fecha del último dato (`ultimo_dato`) y cuándo
se generaron los agregados (`generado_en`).

## Fuente de datos

- **Conjunto:** "Temperatura Ambiente del Aire" — datos.gov.co, ID **`sbwg-7ju4`**.
  <https://www.datos.gov.co/resource/sbwg-7ju4.json>
- **Entidad publicadora:** Instituto de Hidrología, Meteorología y Estudios
  Ambientales (IDEAM).
- **Licencia:** **Creative Commons Attribution–ShareAlike 4.0 International
  (CC BY-SA 4.0)**. Términos:
  <https://creativecommons.org/licenses/by-sa/4.0/legalcode>. Publicado como
  dato abierto en cumplimiento de la Ley 1712 de 2014.
- **Frecuencia de actualización en la fuente:** diaria.
- **Fecha de corte de esta entrega (`ultimo_dato`):** 2 de diciembre de 2026.
  Descarga original del 30 de noviembre de 2026; la fecha de corte que se muestra
  en la app sale del dato, no está escrita a mano.
- **Cobertura usada:** 2 estaciones de Medellín (Santa Elena `0027010810` con el
  sensor `0068`; Aeropuerto Olaya Herrera `0027015330` con el sensor `0071`).

**Advertencia de la fuente (textual de la ficha):** son datos crudos
instantáneos de los sensores, *no validados por el IDEAM*, que pueden contener
errores e inconsistencias por fallas de los sensores. No deben usarse como
evidencia jurídica. Por eso este MVP los limpia y muestra explícitamente qué se
corrigió.

### Limpieza (resumen)

- De **234.066** filas del original se conservan **215.471** limpias; se
  rechazan **14.015**: **13.680** duplicados exactos y **335** picos aislados
  frente a la mediana móvil de su serie.
- No se interpola ni se rellena: los huecos se muestran en blanco.
- No hay datos personales: el conjunto solo tiene estaciones y mediciones
  (cumple la Ley 1581 de 2012; la app solo publica agregados).
- Detalle completo del perfilado y la limpieza en
  [`docs/reporte_calidad.md`](docs/reporte_calidad.md) y
  [`data/DICCIONARIO.md`](data/DICCIONARIO.md).

## Cómo se usó la IA

El reto pide declarar cómo se usó la inteligencia artificial. En este proyecto
se usó un asistente de IA (modelo de lenguaje) como copiloto a lo largo del
desarrollo, siempre con revisión humana del equipo:

- **Exploración y limpieza:** apoyo para perfilar el CSV, decidir las reglas de
  limpieza (duplicados exactos, picos aislados por mediana móvil) y escribir el
  script reproducible `scripts/limpieza_temperatura.py`.
- **Agregados y app:** generación de los scripts de agregados
  (`scripts/generar_agregados.py`), los route handlers de Next.js con caché y
  respaldo, y las pantallas (ranking, detalle del día, patrón del año).
- **Auditoría:** revisión crítica del proyecto contra los criterios del reto
  (uso del dato, producto, hallazgo, calidad técnica), detección de riesgos de
  despliegue y verificación de cifras.
- **Reglas que nos impusimos con la IA:** ninguna cifra ni el texto del hallazgo
  se escriben a mano; todo sale de los JSON. Las decisiones de datos (qué
  estaciones y sensores usar, umbrales de limpieza, licencia) las validó el
  equipo contra la fuente oficial, no la IA. El contenido generado se revisó y
  se probó antes de integrarlo (build, script de verificación, prueba con la
  fuente caída).

## Cómo correrlo en local

Requisitos: Node.js 18+ y Python 3.12+ (solo si quieres regenerar los datos).

```bash
# 1. Dependencias de la app
npm install

# 2. Arrancar en desarrollo
npm run dev
# abre http://localhost:3000

# 3. Build de producción
npm run build
npm run start
```

La app lee los JSON de `data/generated/` y, si faltan, de `data/backup/` (que sí
se versiona). No necesita variables de entorno ni llaves para funcionar.

### Regenerar los datos (opcional)

```bash
# Dependencias de Python
pip install -r scripts/requirements.txt

# Agregados desde el CSV limpio ya incluido
python scripts/generar_agregados.py \
  --csv data/clean/temperatura_limpia.csv \
  --rechazados data/clean/temperatura_rechazados.csv \
  --perfil data/clean/perfil_columnas.csv \
  --salida data/generated --backup data/backup --con-detalle

# Verificar que las cifras de los JSON cuadran con el CSV
python scripts/verificar.py

# Actualizar desde la API de datos.gov.co (descarga, limpia y regenera)
python scripts/actualizar_datos.py
```

Una tarea diaria en GitHub Actions (`.github/workflows/actualizar-datos.yml`)
ejecuta la actualización y, si hay cambios, los commitea; Vercel redespliega.
El token de Socrata (`SOCRATA_APP_TOKEN`) es opcional y se pasa como secreto,
nunca va en el código.

## Arquitectura

```
fuente (API datos.gov.co / CSV limpio)
  → scripts/ (limpieza + agregados)
  → data/generated/*.json  (+ respaldo en data/backup/)
  → route handlers de Next.js (Cache-Control 10 min, respaldo, 503 claro)
  → pantallas (Ranking, Detalle del día, Patrón del año)
```

- **Next.js (App Router) + TypeScript + Tailwind.** Las APIs se sirven desde el
  servidor (`app/api/*`), nunca desde el cliente.
- **Caché de 10 minutos** en cada route handler.
- **Manejo de errores:** si falta `data/generated/` se usa `data/backup/`; si no
  hay ninguno, la API responde 503 con un mensaje claro y la UI lo muestra.
- **Llaves fuera del código:** no hay ninguna llave en el repo; la única variable
  (`SOCRATA_APP_TOKEN`) es opcional y vive como secreto de GitHub Actions.
- El contexto de producto está en [`BRIEF.md`](BRIEF.md) y las reglas del
  proyecto en [`AGENTS.md`](AGENTS.md).

## Limitaciones conocidas

- Solo 2 estaciones: los resultados no representan toda la ciudad.
- Un solo año: no permite decir si 2026 fue inusual frente a un clima normal.
- Las fechas vienen **sin zona horaria** documentada por el publicador; se
  muestran tal como llegan, con esa nota visible en la app.
- Los últimos días de la serie pueden cambiar cuando llega más información, por
  lo que se tratan como provisionales.
