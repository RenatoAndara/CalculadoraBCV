# ARQUITECTURA DEL SISTEMA Y DISEÑO TÉCNICO

> **Proyecto:** Calculadora Tasas BCV  
> **Stack:** React 19 + TypeScript + Vite 8 + TailwindCSS 4 + Capacitor 8 + GitHub Actions  
> **Autor:** Renato Andara (RA 2026)  

---

## 1. Diagrama de Arquitectura Global

```mermaid
graph TD
    subgraph "Nube / Automatización Externa"
        GH[Cron GitHub Actions] -->|Ejecuta periódicamente| PY[scripts/update_bcv_rates.py]
        PY -->|HTTPS con SSL Bypass| BCV[Portal BCV bcv.org.ve]
        BCV -->|HTML con tasas oficiales| PY
        PY -->|Commit automático| REPO[Repositorio GitHub]
        REPO -->|Copia pública| CDN[jsDelivr CDN Global]
    end

    subgraph "Capa de Red y APIs (Cliente)"
        CDN -->|1. Prioritario: /bcv_rates.json| RS[src/services/rates.ts]
        FALLBACKS[DolarApi / CromStudio / BCV Today] -->|2. Conmutación por falla| RS
    end

    subgraph "Capa de Estado y Persistencia"
        RS -->|Guarda última tasa| LS[(localStorage)]
        LS -->|Carga instantánea 0ms| APP[src/App.tsx]
        SW[Service Worker sw.js] -->|Caché offline de activos| ASSETS[Assets Web]
    end

    subgraph "Capa de Presentación (React 19 Memoizado)"
        APP --> HEADER[Header.tsx con Skeletons]
        APP --> BADGE[OfflineBadge.tsx]
        APP --> CURR[CurrencySelector.tsx]
        APP --> QUICK[QuickAmounts.tsx]
        APP --> CALC[Calculator.tsx]
        APP --> TAX[TaxCalculator.tsx]
        APP --> FOOTER[Footer.tsx]
    end

    subgraph "Empaquetado y Distribución"
        APP --> PWA[PWA Standalone Web]
        APP --> CAP[Capacitor Android APK]
    end
```

---

## 2. Capas de la Aplicación

### 2.1 Capa de Presentación (UI)
- **Componentes Atómicos y Desacoplados:**
  - `Header`: Renderizado de tarjetas de tasas USD y EUR con estados esqueleto (`animate-pulse`) cuando no hay valores previos, y disparador de refresco en vivo.
  - `CurrencySelector`: Conmutación entre divisas y botón de inversión de sentido (`⇄`).
  - `QuickAmounts`: Botones con montos frecuentes de uso cotidiano.
  - `Calculator`: Campo de entrada numérico optimizado para teclado móvil decimal, display de gran formato del resultado y botón de copiado.
  - `TaxCalculator`: Controles independientes para inclusión de IVA e IGTF.
  - `OfflineBadge`: Indicador visual de modo offline/online y antigüedad del dato.
  - `Footer`: Firma requerida del autor (*Desarrollado por RA 2026*).
  - `PerfilesScreen` / `PerfilForm` / `BancoSelect` / `PerfilesEntrada`: pantalla aparte para crear, editar y borrar (con advertencia) perfiles de pago; formulario de Pago Móvil con selector de tipo listo para Binance y transferencia, y selector de banco con buscador.
  - `CompartirModal`: vista previa del mensaje, elección del perfil de pago a incluir y envío por la hoja de compartir de Android o copia al portapapeles.

### 2.2 Capa de Servicios y Estado
- **`src/services/rates.ts`**:
  - Contiene el motor de peticiones con `fetchWithTimeout` y `AbortController`.
  - Implementa la **deduplicación de peticiones activas** para compartir promesas en llamadas simultáneas.
  - Orquesta el orden de conmutación en cascada.
- **`src/services/storage.ts`**:
  - Gestiona la serialización y lectura de las preferencias del usuario y la última tasa de cambio conocida.
- **`src/services/profiles.ts`** y **`perfilesValidacion.ts`**: perfiles de pago solo en `localStorage` (`bcv_perfiles_pago_v1`); funciones puras de crear/editar/borrar/duplicados y validación de teléfono, documento y banco. El tipo `PaymentProfile` es una unión discriminada por `tipo` (hoy `pago_movil`).
- **`src/services/bancos.ts`** y **`src/data/bancosSemilla.ts`**: listado de bancos (`public/bancos.json`, actualizado cada semana por `scripts/update_bancos.py`), con copia guardada y listado de respaldo. Códigos siempre como texto.
- **`src/services/conversion.ts`**, **`mensajes.ts`** y **`compartir.ts`**: aritmética de conversión compartida, textos a compartir y envío. En Android usa el plugin propio `Compartir` (`CompartirPlugin.java`, registrado en `MainActivity`); en la web, Web Share y, si no hay, el portapapeles.
- **`src/utils/formatters.ts`**:
  - Formatea números en estándar venezolano (coma como separador decimal y punto para millares), así como tiempos relativos (*"hace 5 min"*).

### 2.3 Capa de Despliegue y Distribución
- **PWA (Progressive Web App):** Service Worker en `public/sw.js` con estrategia *stale-while-revalidate* para activos estáticos y precarga de `bcv_rates.json`.
- **Nativo (Android):** Puente de Capacitor configurado en `capacitor.config.ts` y proyecto Gradle en `android/`.

### 2.4 Motor Dual de Tasas (BCV Dual Engine)
- **Separación Lógica:** Diferencia entre la *Tasa Vigente* (`rates.current`) para facturación legal del día y la *Tasa Próximo Día Hábil* (`rates.next`) emitida por el BCV al cierre interbancario de la tarde o en fines de semana.
- **Alternancia Declarativa:** `App.tsx` computa en tiempo real `effectiveRates` mediante `useMemo` en función del modo seleccionado (`rateScheduleMode`), manteniendo el estado desacoplado y garantizando un tiempo de respuesta de 0 ms.
- **Historial Acumulativo:** Almacenamiento rodante de los últimos 30 días hábiles en `public/bcv_rates.json`, manteniendo retrocompatibilidad absoluta con versiones previas.

---

## 3. Optimizaciones de Rendimiento Implementadas

En cumplimiento con la guía de rendimiento (31 recomendaciones de optimización), se aplicaron mejoras medibles:

### 3.1 Prevención de Re-renderizados Innecesarios (Recomendación #26)
- **Problema previo:** En React, cuando el usuario tecleaba un dígito en el campo de entrada (`inputAmount`), el componente padre `App` provocaba el re-renderizado de toda la vista (Header, CurrencySelector, QuickAmounts, etc.).
- **Solución:**
  - Se envolvieron todos los componentes satélites con `React.memo()`.
  - Se envolvieron las funciones controladoras (`handleSelectCurrency`, `handleToggleDirection`, etc.) con `useCallback()`.
  - **Impacto:** Ahora, al escribir en el teclado numérico en un celular, **únicamente el componente `Calculator` se re-evalúa**, logrando 60 FPS estables sin tirones en dispositivos de gama baja.

### 3.2 Deduplicación de Llamadas de Red (Recomendación #3)
- **Problema previo:** Si el evento `online` se disparaba al mismo tiempo que la carga de montaje o un clic manual, se lanzaban múltiples peticiones concurrentes a las APIs externas.
- **Solución:** Se implementó una variable en módulo `activeFetchPromise` en `rates.ts`. Si ya existe una solicitud en curso, las subsiguientes llamadas esperan la misma promesa en lugar de abrir nuevas conexiones TCP/TLS.

### 3.3 Skeletons de Carga (Recomendación #1)
- Se añadieron marcadores de posición animados en `Header.tsx` mediante Tailwind (`animate-pulse bg-slate-700/60 rounded h-6 w-24`).
- **Impacto:** Evita el cambio acumulativo de diseño (*Cumulative Layout Shift* - CLS = 0) al iniciar la aplicación antes de recibir los datos.
