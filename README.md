Calculadora de Tasas BCV (Android y Web)

Aplicación para celulares Android y web que consulta las tasas oficiales del **Banco Central de Venezuela (BCV)** para Dólares ($ USD) y Euros (€ EUR) y hace conversiones bidireccionales con Bolívares (Bs. VES).

> **Desarrollado por RA 2026**

---

## Características principales

- **Tasas oficiales con respaldo automático.** Orden de consulta:
  1. *BCV directo*: `public/bcv_rates.json`, que un GitHub Action extrae de `bcv.org.ve`. La app lo lee de `raw.githubusercontent.com` y, de respaldo, de jsDelivr. Nunca acepta datos más viejos que los guardados.
  2. *DolarApi* (`ve.dolarapi.com`).
  3. *CromStudio* (`datos.cromstudio.com.ve/tasa`).
  4. *BCV Today* (`bcv.today`).
  5. *Caché local*: sin internet, la app abre al instante con la última tasa guardada.
- **Tasa vigente y tasa del próximo día hábil.** Se clasifican por fecha valor frente a la fecha de hoy en Caracas y se alternan con un toque, también sin conexión.
- **Calculadora bidireccional** Divisa ↔ Bs., con botón de inversión (⇄), montos rápidos y botón **Copiar** (monto sin separador de miles y con coma decimal, listo para pegar en apps bancarias).
- **Impuestos opcionales:** IVA 16 % e IGTF 3 %, con desglose.
- **Actualizar:** botón que recarga las tasas y muestra la última actualización. El campo de monto tiene su propia ✕ para limpiar.
- **Historial de 30 días** de tasas USD y EUR guardado en el teléfono, con variación diaria.
- **USDT (Binance P2P), opcional:** apagado por defecto; promedio, compra y venta, con frecuencia de actualización a elección.
- **Perfiles de pago (Pago Móvil) y Compartir:** los perfiles se guardan solo en el teléfono. El botón **Compartir** envía la conversión (y, si se elige, los datos de Pago Móvil) por la hoja de compartir de Android o la copia al portapapeles. El listado de bancos se actualiza cada semana desde el BCV.
- **Crédito en pantalla:** "Desarrollado por RA 2026" en el pie.

---

## Instalación en Android

### Opción 1: PWA

1. Ejecuta `npm run dev -- --host` o publica el proyecto en un hosting (Vercel, Netlify, Cloudflare Pages, GitHub Pages).
2. Abre la URL en Chrome desde el celular y elige **Instalar aplicación** o **Agregar a la pantalla de inicio**.

### Opción 2: APK nativo (Capacitor)

**A) Compilación en GitHub Actions (recomendada).** El workflow `.github/workflows/build-apk.yml` corre en cada push a `main`, en cada pull request y de forma manual. Ejecuta las pruebas, compila y deja la APK como artefacto **`CalculadoraBCV-Android-APK`** en la pestaña *Actions* (se conserva 30 días). El archivo se llama `CalculadoraBCV-v<versión>.apk`.

- Firma permanente: requiere los secretos `FIRMA_BASE64`, `FIRMA_CLAVE` y `FIRMA_ALIAS`. Con la misma firma, cada APK se instala encima de la anterior.
- Sin esos secretos se compila una APK *debug*, que no se puede instalar sobre la versión anterior.
- `versionName` sale de `package.json` y `versionCode` es el número de ejecución de GitHub.

**B) Compilación local** (Android Studio y JDK 17+):

```bash
npm run cap:sync
npm run cap:open   # Build > Build APK(s)
```

### Publicar una versión nueva

1. Sube la versión: `npm version X.Y.Z --no-git-tag-version`.
2. Agrega la entrada en `VERSION.md`.
3. Fusiona el PR a `main`: el push compila la APK.

---

## Comandos

```bash
npm run dev -- --host   # servidor de desarrollo en red local
npm test                # pruebas (vitest)
python -m unittest scripts/test_update_bancos.py   # pruebas del actualizador de bancos
npm run build           # compilación web de producción
npm run cap:sync        # build + sincronizar con Android
```

---

## Estructura

```text
├── android/                    # Proyecto nativo Capacitor (incluye CompartirPlugin.java)
├── .github/workflows/
│   ├── build-apk.yml           # Pruebas + build + APK firmada
│   ├── update-bcv-rates.yml    # Extrae las tasas del BCV (lun-vie, por la tarde)
│   └── update-bancos.yml       # Actualiza public/bancos.json cada lunes
├── public/                     # manifest, sw.js, iconos, bcv_rates.json, bancos.json
├── scripts/                    # update_bcv_rates.py, update_bancos.py y sus pruebas
├── src/
│   ├── components/             # Calculator, Header, TaxCalculator, UsdtSwitch, HistoryModal,
│   │                           # CompartirModal, PerfilesScreen, PerfilForm, BancoSelect, Footer…
│   ├── services/               # rates, schedule, history, storage, usdt, bancos, profiles,
│   │                           # perfilesValidacion, conversion, mensajes, compartir
│   ├── data/bancosSemilla.ts   # Listado de bancos de respaldo
│   ├── types/ y utils/
│   └── App.tsx, main.tsx
├── ARQUITECTURA.md  MEMORIA.md  VERSION.md
└── capacitor.config.ts
```
