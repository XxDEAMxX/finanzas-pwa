# Ruta · Finanzas personales

App web instalable (PWA) para llevar tu contabilidad personal: **gastos, ingresos, presupuesto y ahorro** en un solo lugar. Si generas ingresos con **Uber**, puedes registrarlos en su propia categoría **viaje por viaje** y seguir tu ganancia real. Funciona sin conexión, guarda todo localmente en tu dispositivo, maneja tus finanzas en **pesos colombianos, dólares americanos y dólares canadienses**, y exporta un archivo **Excel (.xlsx)** real con seis hojas.

> **Tus finanzas, en orden.** Sin cuentas, sin servidores, sin enviar tus datos a ninguna parte.

---

## ¿Qué puedes hacer?

- **Inicio práctico y rápido (sin Uber a la vista):** al abrir la app solo ves los accesos rápidos **Ingreso / Gasto**, el balance del mes y tus últimos movimientos. Así, quien no usa Uber no se siente invadido. Al pulsar **+** aparece la opción **Viaje de Uber** (y la categoría **Uber** sigue disponible en cualquier ingreso); el presupuesto, los desgloses y el **Rendimiento Uber** están en **Análisis**, y la meta de Uber en **Ajustes**.
- **Tres temas:** **Claro**, **Oscuro** y **Rosa**. Se cambian al instante desde **Ajustes → Apariencia**, se guardan en el dispositivo y se incluyen en las copias de seguridad.
- **Categorías personalizadas:** las categorías por defecto se conservan y puedes crear las tuyas propias (nombre, tipo gasto/ingreso, ícono y color), editarlas o eliminarlas desde **Ajustes → Categorías**. Se guardan con tus datos y se incluyen en las copias de seguridad.
- **Tres monedas (COP, USD y CAD):** registra cada movimiento en su moneda y consulta tus finanzas por separado en Inicio, Movimientos y Análisis con el selector de moneda. Los montos en dólares admiten centavos.
- **Cuentas de ahorro por divisa:** crea cuentas en pesos colombianos, dólares americanos o dólares canadienses, registra abonos y retiros, y mira el **total de cada divisa** y el **ahorro total general** convertido a la moneda que elijas.
- **Convertidor de monedas:** calcula equivalencias entre COP, USD y CAD con tasas de cambio que se **actualizan automáticamente desde una fuente pública** cuando hay conexión. Si no hay conexión, se usan las últimas tasas guardadas. También puedes editarlas manualmente.
- **Registrar en segundos** tus ingresos (Uber, salario, negocio, ventas, bonos, propinas, préstamos, regalos u otros) y tus gastos personales o del trabajo.
- **Uber como una categoría más (opcional), pensada para registrar viaje por viaje:** cada ingreso que guardes en la categoría **Uber** cuenta automáticamente como **un viaje**. No tienes que escribir número de viajes ni horas. Ruta calcula ingresos de Uber, gastos de trabajo, **ganancia real** (ingresos de Uber − gastos de trabajo), número de viajes, promedio por viaje y margen real. Si no usas Uber, la app funciona igual de completa.
- **Separar gastos de trabajo y personales:** gasolina, mantenimiento, peajes, parqueadero, lavado, SOAT/tecnomecánica, celular/datos, repuestos; y alimentación, arriendo/hogar, servicios, transporte, salud, educación, ocio, ropa, familia, deudas.
- **Análisis:** indicadores del mes, presupuesto mensual, gastos por categoría, composición de ingresos, rendimiento de Uber (si lo usas) con meta opcional, y tendencia de 6 meses.
- **Movimientos:** filtros por tipo, búsqueda por categoría/nota/monto, edición, eliminación con **Deshacer**, agrupación por día y totales del día.
- **Exportar a Excel** con 6 hojas: Resumen, Movimientos, Uber, Mensual, Categorías y Monedas y ahorros.
- **Copias de seguridad** en JSON para restaurar o pasar tus datos a otro dispositivo (incluyen preferencias, tema, meta, categorías personalizadas, tasas de cambio y cuentas de ahorro con sus movimientos).
- **PWA instalable en iPhone:** pantalla completa, ícono propio, pantallas de carga de iOS y funcionamiento **offline**.

### Categorías personalizadas

- Entra a **Ajustes → Categorías**, elige **Gastos** o **Ingresos** y toca **Nueva**.
- Escribe el nombre, elige un ícono y un color. La categoría aparece de inmediato en el formulario de movimientos, en Inicio, en Movimientos, en Análisis y en el Excel.
- Las categorías personalizadas se pueden **editar** (nombre, ícono y color; el tipo no cambia) o **eliminar**. Las categorías por defecto no se modifican y se pueden consultar en “Categorías por defecto”.
- Si eliminas una categoría que está en uso, sus movimientos se mueven automáticamente a **“Otros”** del mismo tipo.

### Monedas y ahorros

- **Elige la moneda de trabajo** con el selector COP / USD / CAD que aparece junto al mes en Inicio, Movimientos y Análisis. Cada moneda lleva sus propias cifras: los movimientos en COP no se mezclan con los de USD o CAD.
- **Registra movimientos en cualquier divisa:** en el formulario de ingreso o gasto toca la moneda (COP, USD o CAD) antes de escribir el monto. En USD y CAD puedes usar centavos (coma decimal).
- **Cuentas de ahorro:** entra a **Ahorros → Nueva cuenta**, elige el nombre, la divisa y un saldo inicial opcional. Dentro de cada cuenta puedes **Abonar** o **Retirar** con fecha y nota.
- **Totales:** la tarjeta superior muestra el **ahorro total general** en la moneda que elijas (COP, USD o CAD) y el total de cada divisa en su moneda nativa. Las cuentas muestran su saldo y su equivalencia en la moneda de visualización.
- **Convertidor:** escribe un monto, elige las monedas de origen y destino (o invierte con el botón de flechas) y consulta la equivalencia.
- **Tasas automáticas:** al abrir la app (y al entrar a Ahorros si pasaron más de 6 horas) Ruta consulta una fuente pública de tasas de cambio y actualiza cuántos pesos vale 1 USD y 1 CAD. La tarjeta del convertidor muestra la fecha de actualización y la fuente; con **Actualizar** puedes consultarla en el momento.
- **Sin conexión:** si no hay internet o la consulta falla, Ruta **mantiene las últimas tasas guardadas** y lo indica en pantalla. No se pierde nada.
- **Edición manual:** con **Editar tasas** puedes fijar tú mismo los valores; se guardan como tasas manuales hasta la próxima actualización automática. Las tasas se usan para el total general, las equivalencias y el Excel.
- **Eliminar una cuenta** pide confirmación y borra también su historial de abonos y retiros. Los movimientos de Inicio/Movimientos no se modifican.

### Temas

- **Claro:** fondo cálido con acento lima (tema por defecto).
- **Oscuro:** fondo verde-carbón, superficies oscuras y acento lima; ideal para usar de noche.
- **Rosa:** fondo rosa claro, acento rosa fuerte y tarjetas oscuras en tono ciruela.

El tema se aplica al instante sin recargar y se guarda en `localStorage` junto con las preferencias. Al restaurar una copia de seguridad se aplica el tema que contiene el archivo; al borrar todos los datos se vuelve al tema claro.

---

## Cómo usarla

### En tu computador (desarrollo)

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite (por defecto `http://localhost:5173`).

### Compilar y probar la versión de producción (PWA)

```bash
npm run build
npm run preview
```

La versión compilada queda en `dist/` y se sirve en `http://localhost:4173`. El service worker y el modo offline solo se activan en la compilación de producción o en un servidor HTTPS.

### Instalar en iPhone (recomendado para el día a día)

La PWA necesita **HTTPS** para instalarse en iPhone. **Ruta ya está publicada en GitHub Pages:**

> **https://xxdeamxx.github.io/finanzas-pwa/**

El despliegue es automático: cada push a `main` ejecuta las pruebas, compila con base `/finanzas-pwa/` y publica en GitHub Pages mediante `.github/workflows/deploy-pages.yml`.

1. Abre **https://xxdeamxx.github.io/finanzas-pwa/** en **Safari** desde tu iPhone.
2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Elige **“Agregar a inicio”** y confirma con **Agregar**.
4. Abre **Ruta** desde tu pantalla de inicio: se verá y funcionará como una app nativa, incluso sin conexión.

La sección **Ajustes → Instala Ruta en tu iPhone** muestra estos mismos pasos dentro de la app. En Chrome/Edge de escritorio también puedes instalarla desde el ícono de instalación de la barra de direcciones.

---

## Almacenamiento local y persistencia

Ruta es **local-first**: no hay backend ni cuentas.

- Los movimientos se guardan en **IndexedDB** (`ruta-finanzas`).
- Se mantiene una **copia espejo en `localStorage`**; si IndexedDB se vacía o no está disponible, la app recupera los datos automáticamente desde esa copia.
- Al guardar, se solicita **almacenamiento persistente** (`navigator.storage.persist()`) para reducir el riesgo de que el navegador borre los datos por falta de espacio.
- Tus preferencias (nombre, presupuesto mensual, meta de ingresos Uber, tema, categorías personalizadas, tasas de cambio con su fecha/fuente y cuentas de ahorro) viven en `localStorage` y también se incluyen en la copia de seguridad. La moneda de visualización elegida se recuerda en este dispositivo.
- En **Ajustes → Tus datos en este dispositivo** ves el estado del almacenamiento y cuántos movimientos tienes guardados.

> **Importante:** los datos viven solo en este dispositivo y en este navegador. Si borras los datos del sitio, desinstalas la app o cambias de teléfono, se pierden. Por eso:
> - Instala Ruta en la pantalla de inicio y úsala con regularidad.
> - Crea una **Copia de seguridad (.json)** o exporta a Excel de vez en cuando desde **Ajustes**. Puedes restaurar la copia en el mismo u otro dispositivo.

No hay sincronización entre dispositivos; para moverte a otro teléfono usa la copia JSON (o importa el Excel manualmente).

---

## Exportar a Excel

Desde **Ajustes → Exporta todo a Excel** se genera un archivo `.xlsx` real en tu dispositivo con:

| Hoja | Contenido |
| --- | --- |
| **Resumen** | Indicadores generales, gastos e ingresos por categoría de todos los meses (convertidos a COP). |
| **Movimientos** | Todos los movimientos en orden cronológico con su **moneda original**, filtros, panel congelado y totales separados por moneda. |
| **Uber** | Indicadores de Uber, lista de ingresos de Uber (un viaje por registro) con su monto neto, y gastos de trabajo (convertidos a COP). |
| **Mensual** | Comparativo mes a mes (rellena meses vacíos) con totales (convertidos a COP). |
| **Categorías** | Detalle mensual por tipo, ámbito/origen, categoría, movimientos, total y porcentaje (convertidos a COP). |
| **Monedas y ahorros** | Tasas de cambio, totales de ingresos/gastos por moneda, cuentas de ahorro con saldo y equivalente en COP, y total general. |

- En **Movimientos** cada monto se muestra en su moneda original (COP, USD o CAD) y los totales se separan por divisa. Las hojas de resumen convierten USD y CAD a COP usando las tasas guardadas en la app.
- Los montos son números reales con formato de moneda, no texto.
- En **escritorio** el archivo se descarga directamente.
- En **iPhone** primero se prepara el archivo y se abre una hoja con dos opciones: **Compartir y guardar** (Archivos, Correo, WhatsApp, etc.) o **Descargar Excel**. Así se evita el problema de que Safari pierda el gesto del usuario mientras se genera el archivo.
- El libro se genera 100% en el navegador; tus datos no se suben a ningún servidor.

---

## Copias de seguridad

- **Crear copia (.json):** descarga/comparte un archivo `Ruta_Respaldo_AAAA-MM-DD.json` con todos los movimientos (incluida su moneda), preferencias, categorías personalizadas, tasas de cambio y cuentas de ahorro.
- **Restaurar copia:** lee un respaldo, valida los registros, pide confirmación y reemplaza los datos actuales. Si el archivo tiene registros inválidos, se omiten y se informa cuántos.
- El formato del respaldo está versionado (`version: 1`).

---

## Tecnología

- **React 19 + TypeScript + Vite 8**
- **vite-plugin-pwa** (Workbox): manifest, service worker, precache de la app (incluido el módulo de Excel para poder exportar sin conexión), `autoUpdate`, `clientsClaim` y `skipWaiting`.
- **idb** para IndexedDB.
- **ExcelJS** (carga diferida) para generar el `.xlsx` con estilos, filtros, fórmulas y formatos.
- **lucide-react** para íconos.
- **Plus Jakarta Sans Variable** empaquetada localmente (sin CDN, funciona offline).
- CSS propio, mobile-first, con safe areas de iPhone, `dvh`, tipografía de 16px en inputs para evitar zoom en iOS y foco accesible.

### Estructura

```
ruta-finanzas/
├─ public/
│  ├─ icons/                  # iconos 192, 512 y maskable
│  ├─ splash/                 # pantallas de carga para iPhone
│  ├─ apple-touch-icon.png
│  ├─ favicon.svg / favicon-32.png
│  └─ _redirects
├─ scripts/generate-assets.mjs  # regenera íconos y splash con sharp
├─ src/
│  ├─ components/             # UI: hojas modales, navegación, gráficas, formulario…
│  ├─ screens/                # Inicio, Movimientos, Ahorros, Análisis, Ajustes
│  ├─ lib/
│  │  ├─ calc.ts              # resúmenes, ganancia real, tendencias, categorías
│  │  ├─ categories.ts        # categorías por defecto + íconos/colores para categorías propias
│  │  ├─ currencies.ts        # COP/USD/CAD: formato, parseo y conversión con tasas
│  │  ├─ rates.ts             # consulta de tasas públicas (con fuentes de respaldo)
│  │  ├─ savings.ts           # saldos y totales de cuentas de ahorro por divisa
│  │  ├─ dates.ts / format.ts # fechas locales y formato COP
│  │  ├─ storage.ts           # IndexedDB + espejo localStorage + persistencia
│  │  ├─ excel.ts             # libro Excel de 6 hojas (incluye monedas y ahorros)
│  │  ├─ delivery.ts          # descarga/compartir archivos, detección iOS
│  │  ├─ validate.ts          # normalización de datos y backups
│  │  └─ __tests__/           # pruebas unitarias (Vitest)
│  ├─ App.tsx
│  ├─ styles.css
│  └─ types.ts
├─ e2e/                       # pruebas end-to-end con Playwright
├─ .github/workflows/deploy-pages.yml  # CI + despliegue automático en GitHub Pages
├─ netlify.toml / vercel.json
└─ vite.config.ts             # base configurable con VITE_BASE (Pages: /finanzas-pwa/)
```

---

## Pruebas

### Unitarias (Vitest)

```bash
npm test
```

66 pruebas que cubren fechas, formato COP, cálculos (balance, ganancia real de Uber, promedios, categorías, tendencias), categorías personalizadas, monedas y conversión (COP/USD/CAD), consulta y respaldo de tasas públicas, cuentas de ahorro y totales por divisa, validación y migración de backups, normalización de temas, almacenamiento con recuperación desde el espejo local y estructura/contenido del Excel.

### End-to-end (Playwright)

Con `npm run preview` corriendo en `http://127.0.0.1:4173` (o ajusta `BASE` en los scripts):

```bash
# Flujo completo móvil (Chromium con perfil iPhone 15): 18 movimientos (ingresos generales y de Uber), edición,
# borrado + deshacer, navegación de meses, análisis, Excel, backup, restaurar,
# borrar todo, persistencia, modo offline y verificación PWA.
npm run test:e2e

# El mismo flujo completo usando WebKit (motor de Safari)
npm run test:e2e:webkit

# Escritorio 1440×1000 (importa una copia semilla, capturas y descarga directa de Excel)
node e2e/desktop.mjs

# Simulación de iPhone standalone con Web Share API nivel 2 (compartir Excel y JSON)
node e2e/ios-share.mjs

# Flujo general sin Uber: cambio de categoría en el formulario
# (Salario → Uber → Bonos), sin pedir viajes/horas y coherencia del respaldo
node e2e/general-flow.mjs

# Temas: cambio inmediato Claro/Oscuro/Rosa, persistencia tras recarga,
# respaldo con tema, restauración y borrado; conserva el formulario sin guardar
node e2e/theme-flow.mjs

# Categorías personalizadas: crear, validar duplicados, usar en movimientos,
# editar, exportar a Excel, eliminar en uso (pasa a Otros) y restaurar respaldo
node e2e/categories-flow.mjs

# Monedas y ahorros: cuentas en COP/USD/CAD, abonos y retiros, totales por
# divisa y total general, convertidor, tasas públicas automáticas y fallback
# sin conexión, movimientos por moneda, respaldo, Excel y persistencia
node e2e/currencies-flow.mjs
```

Los scripts guardan capturas y archivos de prueba en `/tmp/ruta-shots`. En una máquina nueva instala los navegadores con `npx playwright install chromium webkit --with-deps`.

### Resultados de la última verificación

- `npm run build`: correcto; PWA con ~2 MB precargados y `sw.js` generado.
- `npm run build:pages` (base `/finanzas-pwa/`): manifest, `start_url`, `scope`, íconos, splash, service worker y fallback offline verificados en Chromium y WebKit; el flujo completo también pasa sirviendo la app bajo `/finanzas-pwa/`.
- `npm test`: 66/66 pruebas superadas.
- Flujo completo móvil: superado en **Chromium** y en **WebKit** (Safari), incluido modo offline y exportación.
- Escritorio 1440×1000: sin desbordamiento horizontal; descarga directa de Excel.
- Simulación iOS Share: Excel y JSON compartidos con nombre y MIME correctos; cancelación manejada.
- Flujo general sin Uber y cambios de categoría (Salario → Uber → Bonos): superado en Chromium y WebKit.
- Flujo de temas (Claro, Oscuro, Rosa; persistencia, respaldo/restauración y formulario sin guardar): superado en Chromium y WebKit.
- Flujo de categorías personalizadas (crear, usar, editar, Excel, eliminar en uso y restaurar respaldo): superado en Chromium y WebKit.
- Flujo de monedas y ahorros (cuentas COP/USD/CAD, abonos/retiros, totales, convertidor, actualización automática de tasas, respaldo sin conexión, movimientos por divisa, Excel y persistencia): superado en Chromium y WebKit.
- Lighthouse (versión de producción): **Performance 99, Accessibility 100, Best Practices 100**.
- Archivo Excel validado con ExcelJS: 6 hojas, valores correctos, filtros, fórmulas de totales, totales separados por moneda y formatos de moneda/porcentaje.

---

## Notas y decisiones

- **Montos por moneda.** COP se guarda en pesos enteros; USD y CAD se guardan con dos decimales. Los ingresos de Uber se registran por el **monto neto recibido** (después de la comisión); si quieres estimar el bruto, puedes anotarlo en la descripción.
- **Tasas de cambio automáticas con respaldo offline.** Ruta consulta fuentes públicas gratuitas con CORS (primero `open.er-api.com`; si falla, `exchangerate-api.com` y `currency-api`) y guarda las tasas con 4 decimales, la fecha de la última actualización y la fuente. Si no hay conexión o todas las fuentes fallan, conserva las últimas tasas almacenadas. La app no envía datos personales: solo hace la consulta pública de tasas. También puedes fijar tasas manuales en **Ahorros → Editar tasas**.
- **Ahorros separados de los movimientos.** Las cuentas de ahorro llevan su propio saldo inicial, abonos y retiros; no se crean ni modifican automáticamente desde los ingresos/gastos. El total general de ahorro suma cada cuenta convertida a la moneda de visualización.
- **Un ingreso de Uber = un viaje.** El número de viajes es simplemente el conteo de ingresos de la categoría Uber; el promedio por viaje se calcula como ingresos de Uber ÷ número de viajes. No se piden horas ni número de viajes por registro.
- **Categorías de ingreso:** Uber, Salario, Negocio, Ventas, Bonos, Propinas, Préstamo, Regalo y Otros. Los ingresos de Uber son los que usan la categoría Uber; los demás son “otros ingresos”.
- **Ganancia real de Uber** = ingresos de Uber − gastos marcados como “Trabajo Uber”. Los gastos personales no se descuentan de esa métrica, pero sí del balance general.
- **Presupuesto mensual** = límite de todos los gastos del mes (trabajo + personales). **Meta de ingresos Uber** = meta opcional de ingresos de Uber del mes.
- La fecha se guarda como `YYYY-MM-DD` local (sin UTC) para evitar que un movimiento se corra de día o de mes.
- No hay conexión automática con Uber: el registro es manual y privado.
- La app no envía datos a ningún servidor ni usa analítica.

---

## Despliegue

### GitHub Pages (despliegue actual)

- **URL:** https://xxdeamxx.github.io/finanzas-pwa/
- **Repositorio:** https://github.com/XxDEAMxX/finanzas-pwa
- Cada push a `main` (o una ejecución manual del workflow) corre `npm ci`, `npm test`, `npm run build:pages`, sube `dist/` y despliega en GitHub Pages.
- La base `/finanzas-pwa/` se pasa con `VITE_BASE`; el `vite.config.ts` la aplica al manifest (`start_url`, `scope`, `id`, íconos), al registro del service worker y al fallback de navegación offline.

Para compilar localmente la variante de GitHub Pages:

```bash
npm run build:pages
VITE_BASE=/finanzas-pwa/ npm run preview
# abre http://localhost:4173/finanzas-pwa/
```

### Otros hostings (raíz del dominio)

**Netlify:** importa el repositorio o arrastra la carpeta `dist/` a Netlify Drop. `netlify.toml` ya define `npm run build` y `publish = "dist"`.

**Vercel:** importa el repositorio; `vercel.json` define el build y la carpeta de salida.

**Cloudflare Pages:** build command `npm run build`, output directory `dist`.

> En Netlify/Vercel/Cloudflare se usa la raíz (`/`). Si quieres publicar en otro subdirectorio, compila con `VITE_BASE=/tu-subruta/ npm run build`.
