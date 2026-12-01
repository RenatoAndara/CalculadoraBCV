# HISTORIAL DE VERSIONES (CHANGELOG)

Todas las modificaciones notables de este proyecto están documentadas en este archivo según los lineamientos de [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.6.0] - 2026-12-01

### 💳 Perfiles de pago (Pago Móvil) y botón Compartir
- **Pantalla aparte "Perfiles de pago"** (fila nueva bajo el interruptor USDT): lista, **crea, edita y borra** perfiles. Al borrar, una advertencia explica que se elimina de este teléfono y no se puede deshacer.
- **Solo Pago Móvil por ahora**, con el selector de tipo ya listo para Binance y transferencia (aparecen como "próximamente"). El modelo es una unión por `tipo` ([`src/types/payment.ts`](src/types/payment.ts)): agregar un tipo no toca los perfiles guardados.
- Cada perfil: nombre del titular, teléfono (prefijo 0424/0414/0412/0416/0426/0422 + 7 dígitos), documento (V, E, P, J, G) y banco con buscador por nombre o código. **El prefijo no trae valor por defecto**, para no guardar uno equivocado sin darse cuenta.
- **Todo queda solo en el teléfono** (`localStorage`): no se envía a ningún servidor. Se rechazan duplicados (mismo banco, teléfono y documento).
- **Botón Compartir** en el resultado: vista previa del mensaje (monto, tasa y fecha valor, desglose de IVA/IGTF) y, si se elige, los datos de Pago Móvil. Se envía por la **hoja de compartir de Android** (WhatsApp, SMS, Telegram, correo…) o se **copia** al portapapeles. Cada perfil también se puede compartir solo, desde la lista.
- El documento se muestra con puntos (V-12.345.678) pero se comparte sin ellos (V-12345678) para poder pegarlo en la app del banco. Se recuerda el último perfil elegido.
- Plugin nativo propio [`CompartirPlugin.java`](android/app/src/main/java/com/calculadora/bcv/CompartirPlugin.java): no agrega paquetes npm (el `package-lock.json` no cambia). Si falla, usa Web Share y luego el portapapeles.
- El botón **Atrás** de Android vuelve de la pantalla de perfiles (y del formulario) a la calculadora en vez de cerrar la app.

### 🏦 Bancos de Venezuela, con actualización semanal
- [`public/bancos.json`](public/bancos.json): código (siempre texto, `"0134"`), nombre oficial, nombre corto y estado, tomado del listado de la Cámara de Compensación Electrónica del BCV. Los bancos liquidados (BOD, Citibank, Novo Banco) quedan como inactivos y el BCV (0001) no se ofrece en Pago Móvil.
- [`scripts/update_bancos.py`](scripts/update_bancos.py) + [`update-bancos.yml`](.github/workflows/update-bancos.yml): cada lunes (6:00 am, hora de Venezuela) lee el PDF oficial del BCV; si no lo logra, usa como respaldo el gist de arodu (solo agrega bancos nuevos, nunca desactiva). **Nunca borra un banco** (los desactiva) y **no escribe nada** si el resultado es dudoso (menos de 20 bancos, faltan Banesco/Mercantil/Venezuela o se darían de baja más de 5 de golpe).
- La app descarga el listado solo al abrir la pantalla de perfiles y como mucho una vez por semana; sin conexión usa la copia guardada o el listado de respaldo incluido en la app.

### 🧪 Pruebas
- Nuevas: bancos, validación, perfiles, conversión, mensajes y el actualizador de bancos (`python -m unittest scripts/test_update_bancos.py`).
- La aritmética de conversión pasó a [`src/services/conversion.ts`](src/services/conversion.ts) para que la calculadora y el mensaje compartido usen exactamente los mismos números.

---

## [1.5.1] - 2026-11-20

### 🐛 La tasa del siguiente día hábil llegaba tarde (o no llegaba)
- **Caso:** el viernes 20/11 el BCV publicó la tasa del martes 24 (el lunes era feriado bancario), pero el actualizador había corrido a las 4:50 pm, antes de la publicación, y GitHub no lo volvió a ejecutar en horas pese a tener corridas programadas cada 30 min.
- **Solución:** [`scripts/update_bcv_rates.py`](scripts/update_bcv_rates.py) tiene un modo `--esperar`. De lunes a viernes entre 3:30 y 10:00 pm, si aún no hay una tasa con fecha posterior a hoy, se queda revisando el BCV **cada 5 minutos** hasta que aparece. Basta con que GitHub inicie una sola ejecución en la tarde.
- [`update-bcv-rates.yml`](.github/workflows/update-bcv-rates.yml): nueva corrida a las 3:30 pm, grupo de concurrencia (una ejecución a la vez, las demás en cola), límite de 7 h y `git pull --rebase` antes de enviar.
- Funciona igual con feriados: lo que cuenta es que la fecha valor publicada sea posterior a hoy.

---

## [1.5.0] - 2026-11-16

### 🐛 La app no mostraba la tasa del día siguiente ya publicada por el BCV
- **Causa:** la app descargaba primero `bcv_rates.json` desde jsDelivr, que guarda copias de los archivos de una rama hasta ~12 horas. Aunque el actualizador ya había guardado la tasa del martes 17, la app recibía la versión anterior.
- **Solución:** [`src/services/rates.ts`](src/services/rates.ts) consulta primero `raw.githubusercontent.com` (copia renovada cada 5 min) con un parámetro anti-caché; jsDelivr queda de respaldo. Además, si una fuente trae datos más viejos que los guardados en el teléfono, se descarta.
- [`update-bcv-rates.yml`](.github/workflows/update-bcv-rates.yml): GitHub omitía varias ejecuciones programadas. Ahora el actualizador corre cada 30 min de 4:00 pm a 9:30 pm (hora de Venezuela), de lunes a viernes; si no hay cambios no hace commit.

### 📅 Historial de 30 días
- Nuevo botón de calendario: muestra las tasas USD y EUR guardadas en el teléfono (máximo 30 días), con la variación diaria y las etiquetas *Vigente* y *Próx.*
- [`src/services/history.ts`](src/services/history.ts) guarda cada tasa recibida, sin duplicar fechas, y funciona sin conexión.

### 📱 Pantalla
- Botón **Actualizar** más grande (44 px de alto, con texto) y botón de calendario del mismo tamaño.
- Contenido centrado verticalmente.
- Márgenes seguros: el encabezado ya no queda bajo la barra de estado ni el pie bajo los botones de navegación de Android.

---

## [1.4.0] - 2026-11-14

### ✨ Tasas USDT de Binance P2P (opcional)
- Nuevo interruptor **"Ver USDT (Binance P2P)"**, apagado por defecto para no aumentar las conexiones.
- Al activarlo, una ventana advierte que usará más datos y que es un precio referencial, y pide elegir cuándo actualizar: **al abrir la app** (máx. una vez cada 5 min), **cada 30 min** o **cada 45 min**. El botón ⟳ actualiza BCV y USDT en cualquier momento.
- Tarjeta USDT con **promedio**, **compra** y **venta** (promedio de los 10 mejores anuncios de cada lado) y brecha frente al BCV. Al tocarla se convierte Bs. ↔ USDT con el promedio.
- Nuevo servicio [`src/services/usdt.ts`](src/services/usdt.ts): en Android consulta con la conexión nativa (`CapacitorHttp`) para evitar bloqueos CORS; guarda la última tasa para uso sin conexión.

### 🧹 Pantalla más compacta (sin redundancias)
- Eliminado el selector Dólar/Euro duplicado: se elige tocando las tarjetas de tasas.
- La dirección (⇄ Invertir) pasa dentro de la tarjeta del monto; se eliminó el bloque Origen/Destino.
- La barra "Conectado al BCV" se reemplaza por una línea de estado (fecha valor y última actualización).
- Pestañas con fecha: "Vigente Hoy · Vie 13/11" / "Próx. Día · Lun 16/11".
- Sin botón Reset duplicado (queda la ✕ del campo), montos rápidos e impuestos en una sola fila, encabezado y pie más pequeños.

### 📋 Copiar monto
- Se copia solo el número, **sin separador de miles y con coma decimal** (ej. `45581,22`), listo para pegar en Pago Móvil o apps bancarias.

---

## [1.3.2] - 2026-11-13

### 🔐 Firma permanente del APK (actualizaciones sin desinstalar)
- **Problema:** el workflow compilaba `app-debug.apk`, que GitHub firma con una llave temporal distinta en cada ejecución. Android rechazaba instalar la versión nueva encima ("No se instaló la app").
- **Solución:** [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) compila `assembleRelease` firmado con una llave fija tomada de los Secretos del repositorio (`FIRMA_BASE64`, `FIRMA_CLAVE`, `FIRMA_ALIAS`). La llave nunca se guarda en el repositorio (es público).
- `versionCode` = número de compilación de GitHub (siempre creciente) y `versionName` = versión de `package.json`, en [`android/app/build.gradle`](android/app/build.gradle).
- El APK se llama `CalculadoraBCV-v<versión>.apk` y el workflow verifica su firma con `apksigner`.
- Si faltan los secretos, se compila la versión debug como antes, con un aviso.

---

## [1.3.1] - 2026-11-13

### 🐛 Corrección: "Vigente Hoy" mostraba la tasa de ayer
- **Causa:** la tasa "vigente" y la de "próximo día" se asignaban según el orden de publicación del BCV. En la mañana, la última tasa publicada (con fecha valor de hoy) aparecía como "Próx. Día" y la de ayer como "Vigente Hoy".
- **Solución:** la clasificación ahora se hace por **fecha valor frente a la fecha de hoy en Caracas**:
  - *Vigente Hoy* = la tasa más reciente con fecha valor igual o anterior a hoy.
  - *Próx. Día* = la tasa con fecha valor posterior a hoy; solo aparece cuando el BCV ya la publicó (desde ~4 pm o fines de semana), con su día en la pestaña (ej. "Próx. Día · Lun 16/11").
- Nuevo módulo [`src/services/schedule.ts`](src/services/schedule.ts): la app reclasifica en el dispositivo, sin conexión y al pasar la medianoche, aunque no descargue el JSON de nuevo.
- [`scripts/update_bcv_rates.py`](scripts/update_bcv_rates.py) aplica la misma regla al generar `public/bcv_rates.json`.
- La app abre siempre en *Vigente Hoy*; la selección de *Próx. Día* vuelve sola a *Vigente Hoy* cuando esa tasa entra en vigencia.
- Workflow de tasas: nuevas ejecuciones a las 16:30 (lun–vie) y 00:05 (diaria), hora de Venezuela.
- Pruebas: [`src/services/schedule.test.ts`](src/services/schedule.test.ts) con los casos de mañana, tarde, fin de semana y cambio de día.

---

## [1.3.0] - 2026-11-08

### 🚀 Novedades: Motor Dual de Tasas BCV (Vigente vs Próximo Día Hábil)
- **Soporte de doble tasa en vivo y alternancia instantánea:**
  - Implementada la opción para alternar entre la **Tasa Vigente de Hoy** (tasa de facturación legal del día) y la **Tasa Publicada para el Próximo Día Hábil** (emitida por el BCV entre 4:30 pm y 5:30 pm o durante fines de semana).
  - Añadido un selector interactivo tipo cápsula en [`src/components/Header.tsx`](src/components/Header.tsx) con iconos accesibles (`Clock` y `Calendar`).
  - Recálculo matemático inmediato en 0 ms en toda la aplicación (`Calculator`, `TaxCalculator`, tarjetas de divisas) sin recargar la página.
- **Estructura de datos y persistencia histórica:**
  - Actualizado [`public/bcv_rates.json`](public/bcv_rates.json) con el objeto estructurado `rates.current`, `rates.next` y el array acumulativo `history` (últimos 30 registros), manteniendo retrocompatibilidad total con las claves raíz `usd`, `eur` y `fecha_valor`.
  - Actualizado [`scripts/update_bcv_rates.py`](scripts/update_bcv_rates.py) para promover de manera automática la tasa previa a `current` al detectar una nueva `Fecha Valor`.
  - Persistencia de la preferencia de tasa en `localStorage` mediante `rateScheduleMode` ('current' | 'next') y soporte offline garantizado en el Service Worker.
- **Suite de pruebas:**
  - Añadidos casos de prueba en [`src/services/calculation.test.ts`](src/services/calculation.test.ts) validando la conmutación entre ambas tasas.

---

## [1.2.0] - 2026-11-08

### 🚀 Novedades y Automatización Oficial
- **Integración del extractor directo del Banco Central de Venezuela:**
  - Creado el script Python [`scripts/update_bcv_rates.py`](scripts/update_bcv_rates.py) con cero dependencias externas y soporte para el certificado SSL oficial del BCV (cadena PROCERT / FII).
  - Creado el workflow automatizado [`.github/workflows/update-bcv-rates.yml`](.github/workflows/update-bcv-rates.yml) en GitHub Actions para extraer y actualizar las tasas de Lunes a Viernes a las 09:00, 13:00, 17:00 y 19:00 (hora Venezuela), con opción de ejecución manual `workflow_dispatch`.
  - Agregado el archivo estático [`public/bcv_rates.json`](public/bcv_rates.json) con distribución global a través de jsDelivr CDN y fallback a GitHub raw.
  - Integrado el nuevo proveedor prioritario `bcv-direct` en [`src/services/rates.ts`](src/services/rates.ts) y [`src/types/index.ts`](src/types/index.ts).

### ⚡ Optimizaciones de Rendimiento (Guía de 31 Recomendaciones)
- **Prevención de re-renders innecesarios (Regla #26):**
  - Memoizados los componentes `Header`, `CurrencySelector`, `QuickAmounts`, `TaxCalculator`, `OfflineBadge` y `Footer` con `React.memo`.
  - Memorizados los controladores de eventos en `App.tsx` con `useCallback`.
  - El tipeo en la calculadora ahora solo vuelve a renderizar el componente `Calculator`.
- **Deduplicación de llamadas a la API (Regla #3):**
  - Implementado sistema de deduplicación de promesas activas en `getLiveRates()` para compartir peticiones concurrentes.
- **Skeletons de carga (Regla #1):**
  - Agregados estados esqueleto con animación `animate-pulse` en las tarjetas de tasas de `Header.tsx` para eliminar saltos de diseño (CLS = 0).
- **División de bundles / Vendor Chunking (Regla #22):**
  - Configurado Rollup `manualChunks` en `vite.config.ts` separando `vendor` (React/React-DOM) e `icons` (Lucide React) de la lógica de la app (24 KB).
- **Caché en Service Worker (Regla #27):**
  - Incluido `/bcv_rates.json` dentro del precaché estático de `public/sw.js`.
- **Eliminación de código muerto y activos obsoletos (Regla #11):**
  - Eliminados archivos no utilizados: `src/App.css`, `hero.png`, `react.svg` y `vite.svg`.

### 📚 Documentación
- Creada la documentación completa del sistema:
  - [`MEMORIA.md`](MEMORIA.md): Justificación técnica, lógica de negocio y tratamiento tributario.
  - [`ARQUITECTURA.md`](ARQUITECTURA.md): Diagrama global, capas del sistema y detalle de optimizaciones.
  - [`VERSION.md`](VERSION.md): Historial de versiones y control de cambios.

---

## [1.1.0] - 2026-10-25

### Agregado
- Integración de **Capacitor 8** para generación de proyectos Android nativos (`android/`).
- Workflow de GitHub Actions `.github/workflows/build-apk.yml` para compilar el paquete `.apk` de forma continua.
- Sistema de conmutación por falla con múltiples proveedores: DolarApi, CromStudio y BCV Today.
- Persistencia de preferencias del usuario y almacenamiento de tasas en `localStorage`.

---

## [1.0.0] - 2026-10-15

### Versión Inicial
- Lanzamiento inicial de la calculadora en React 19, TypeScript y Tailwind CSS.
- Conversión bidireccional entre USD/EUR y Bolívares (VES).
- Módulo de cálculo de impuestos venezolanos (IVA 16% e IGTF 3%).
- Configuración básica de Progressive Web App (PWA) con Service Worker y Web Manifest.
- Soporte para botones de selección rápida de montos.
- Función de copiado al portapapeles.
