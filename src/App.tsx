import React, { useState, useEffect, useCallback } from 'react';
import { Download, AlertCircle } from 'lucide-react';
import { Header } from './components/Header';
import { QuickAmounts } from './components/QuickAmounts';
import { Calculator } from './components/Calculator';
import { TaxCalculator } from './components/TaxCalculator';
import { UsdtSwitch } from './components/UsdtSwitch';
import { HistoryModal } from './components/HistoryModal';
import { PerfilesEntrada } from './components/PerfilesEntrada';
import { PerfilesScreen } from './components/PerfilesScreen';
import { leerPerfiles } from './services/profiles';
import type { PaymentProfile } from './types/payment';
import { actualizarHistorial, leerHistorial, type EntradaHistorial } from './services/history';
import { Footer } from './components/Footer';
import { getLiveRates } from './services/rates';
import { clasificarTasas, hoyCaracas } from './services/schedule';
import { getStoredPrefs, getStoredRates, savePrefsToStorage } from './services/storage';
import { leerUsdtGuardado, obtenerUsdtP2P, usdtVencido } from './services/usdt';
import type { ConversionDirection, Divisa, ExchangeRates, RateScheduleMode, UsdtRates, UsdtRefresh } from './types';

export const App: React.FC = () => {
  // Estado de tasas con carga inmediata de caché para arranque a velocidad instantánea (0ms)
  const [rates, setRates] = useState<ExchangeRates>(() => getStoredRates());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Preferencias de usuario
  // Historial interno de tasas (30 días máx.) y su ventana de calendario
  const [historial, setHistorial] = useState<EntradaHistorial[]>(() => {
    const h = leerHistorial();
    return h.length ? h : actualizarHistorial(getStoredRates());
  });
  const [historialAbierto, setHistorialAbierto] = useState(false);

  // USDT Binance P2P (opcional, apagado por defecto)
  const [usdtEnabled, setUsdtEnabled] = useState<boolean>(() => Boolean(getStoredPrefs().usdtEnabled));
  const [usdtRefresh, setUsdtRefresh] = useState<UsdtRefresh>(() => getStoredPrefs().usdtRefresh || 'open');
  const [usdt, setUsdt] = useState<UsdtRates | null>(() => leerUsdtGuardado());
  const [usdtLoading, setUsdtLoading] = useState(false);
  const [usdtError, setUsdtError] = useState<string | null>(null);

  const [selectedCurrency, setSelectedCurrency] = useState<Divisa>(() => {
    const p = getStoredPrefs();
    const c = p.lastCurrency || 'USD';
    return c === 'USDT' && !p.usdtEnabled ? 'USD' : c;
  });
  const [direction, setDirection] = useState<ConversionDirection>(() => {
    return getStoredPrefs().direction || 'TO_VES';
  });
  const [includeIVA, setIncludeIVA] = useState<boolean>(() => {
    return getStoredPrefs().includeIVA || false;
  });
  const [includeIGTF, setIncludeIGTF] = useState<boolean>(() => {
    return getStoredPrefs().includeIGTF || false;
  });
  // Siempre abre en "Vigente Hoy": es la tasa legal del día. "Próx. Día" solo
  // aparece cuando el BCV ya publicó la tasa del siguiente día hábil.
  // Se guarda la fecha valor elegida, no solo "next": si esa tasa pasa a ser la
  // vigente (medianoche), la selección vuelve sola a "Vigente Hoy".
  const [proximoElegido, setProximoElegido] = useState<string | null>(null);

  // Fecha de hoy en Caracas: se revisa cada minuto y al volver a la app, para
  // que a medianoche la tasa "Próx. Día" pase sola a "Vigente Hoy".
  const [hoy, setHoy] = useState<string>(() => hoyCaracas());
  useEffect(() => {
    const revisar = () => setHoy(hoyCaracas());
    const id = window.setInterval(revisar, 60_000);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, []);

  // Perfiles de pago (solo en el teléfono) y pantalla aparte para administrarlos.
  // La pantalla usa el historial del navegador: así el botón Atrás de Android
  // vuelve a la calculadora en vez de cerrar la app.
  const [perfiles, setPerfiles] = useState<PaymentProfile[]>(() => leerPerfiles());
  const [pantalla, setPantalla] = useState<'calculadora' | 'perfiles'>('calculadora');
  const [perfilesNuevo, setPerfilesNuevo] = useState(false);

  useEffect(() => {
    const alAtras = () => setPantalla(history.state?.pantalla === 'perfiles' ? 'perfiles' : 'calculadora');
    window.addEventListener('popstate', alAtras);
    return () => window.removeEventListener('popstate', alAtras);
  }, []);

  const abrirPerfiles = useCallback((nuevo = false) => {
    history.pushState({ pantalla: 'perfiles' }, '');
    setPerfilesNuevo(nuevo);
    setPantalla('perfiles');
  }, []);

  const cerrarPerfiles = useCallback(() => {
    if (history.state?.pantalla === 'perfiles') history.back();
    else setPantalla('calculadora');
  }, []);

  // Estado de la calculadora
  const [inputAmount, setInputAmount] = useState<string>('1');

  // Soporte para instalación standalone en Android (PWA BeforeInstallPrompt)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [canInstall, setCanInstall] = useState<boolean>(false);

  // Función de actualización de tasas desde la red
  const handleFetchRates = useCallback(async () => {
    setIsLoading(true);
    setErrorNotice(null);
    try {
      const result = await getLiveRates();
      setHistorial(actualizarHistorial(result.rates));
      setRates(result.rates);
      setIsOffline(result.isOffline);
      if (result.errorNotice) {
        setErrorNotice(result.errorNotice);
      }
    } catch {
      setIsOffline(true);
      setErrorNotice('No se pudo conectar a los servidores. Usando datos guardados.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Consulta de USDT a Binance P2P (solo si el usuario lo activó)
  const usdtRef = React.useRef(usdt);
  useEffect(() => {
    usdtRef.current = usdt;
  }, [usdt]);
  const handleFetchUsdt = useCallback(async () => {
    if (!navigator.onLine) {
      setUsdtError('Sin conexión.');
      return;
    }
    setUsdtLoading(true);
    try {
      setUsdt(await obtenerUsdtP2P());
      setUsdtError(null);
    } catch {
      setUsdtError('No se pudo consultar Binance.');
    } finally {
      setUsdtLoading(false);
    }
  }, []);

  // Frecuencia elegida: al abrir (y al volver a la app), o cada 30/45 minutos
  useEffect(() => {
    if (!usdtEnabled) return;
    const revisar = () => {
      if (document.visibilityState === 'visible' && usdtVencido(usdtRef.current, usdtRefresh)) {
        handleFetchUsdt();
      }
    };
    revisar();
    document.addEventListener('visibilitychange', revisar);
    const id = usdtRefresh === 'open' ? undefined : window.setInterval(revisar, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      if (id) window.clearInterval(id);
    };
  }, [usdtEnabled, usdtRefresh, handleFetchUsdt]);

  const handleUsdtChange = useCallback((enabled: boolean, refresh: UsdtRefresh) => {
    setUsdtEnabled(enabled);
    setUsdtRefresh(refresh);
    savePrefsToStorage({ usdtEnabled: enabled, usdtRefresh: refresh });
    if (!enabled) {
      setSelectedCurrency((c) => (c === 'USDT' ? 'USD' : c));
      setUsdtError(null);
    }
  }, []);

  // El botón ⟳ actualiza BCV y, si está activo, USDT
  const handleRefreshAll = useCallback(() => {
    handleFetchRates();
    if (usdtEnabled) handleFetchUsdt();
  }, [handleFetchRates, handleFetchUsdt, usdtEnabled]);

  // Carga inicial y eventos de conectividad del sistema
  useEffect(() => {
    handleFetchRates();

    const handleOnline = () => {
      setIsOffline(false);
      handleFetchRates();
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Capturar evento de instalación nativa en Android
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setCanInstall(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [handleFetchRates]);

  // Manejo de instalación PWA en Android
  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setCanInstall(false);
    }
    setDeferredPrompt(null);
  };

  // Guardar preferencias cuando cambian (memorizados para evitar re-renderizados en cascada)
  const handleSelectCurrency = useCallback((curr: Divisa) => {
    setSelectedCurrency(curr);
    savePrefsToStorage({ lastCurrency: curr });
  }, []);

  const handleToggleDirection = useCallback(() => {
    setDirection((prev) => {
      const newDir: ConversionDirection = prev === 'TO_VES' ? 'FROM_VES' : 'TO_VES';
      savePrefsToStorage({ direction: newDir });
      return newDir;
    });
  }, []);

  const handleToggleIVA = useCallback(() => {
    setIncludeIVA((prev) => {
      const next = !prev;
      savePrefsToStorage({ includeIVA: next });
      return next;
    });
  }, []);

  const handleToggleIGTF = useCallback(() => {
    setIncludeIGTF((prev) => {
      const next = !prev;
      savePrefsToStorage({ includeIGTF: next });
      return next;
    });
  }, []);

  // Clasificación por fecha valor vs. hoy en Caracas (ver services/schedule.ts)
  const clasificadas = React.useMemo(
    () => clasificarTasas(rates, new Date(`${hoy}T12:00:00-04:00`)),
    [rates, hoy],
  );

  const rateScheduleMode: RateScheduleMode =
    clasificadas.next && proximoElegido === clasificadas.next.fecha_valor ? 'next' : 'current';

  const handleSelectScheduleMode = useCallback((mode: RateScheduleMode) => {
    setProximoElegido(mode === 'next' ? clasificadas.next?.fecha_valor ?? null : null);
  }, [clasificadas]);

  // Tasas efectivas según la selección: Vigente Hoy vs Próximo Día Hábil
  const effectiveRates = React.useMemo<ExchangeRates>(() => {
    const { current, next } = clasificadas;
    if (!current && !next) return rates;  // fuente sin fechas: se usa tal cual
    const elegida = rateScheduleMode === 'next' && next ? next : current || next!;
    return {
      ...rates,
      rates: { current, next },
      usd: elegida.usd,
      eur: elegida.eur,
      date: elegida.fecha_valor,
    };
  }, [rates, clasificadas, rateScheduleMode]);

  // Tasa con la que se convierte según la divisa elegida
  const activeRate =
    selectedCurrency === 'USDT' ? usdt?.promedio || 0 : selectedCurrency === 'EUR' ? effectiveRates.eur : effectiveRates.usd;
  const rateLabel =
    selectedCurrency === 'USDT' ? 'Binance P2P' : rateScheduleMode === 'next' ? 'BCV próx. día' : 'BCV';

  // Botón de Reset para limpiar entradas de datos
  const handleReset = useCallback(() => {
    setInputAmount('');
  }, []);

  return (
    <div className="app-shell min-h-[100dvh] bg-slate-950 flex flex-col items-center selection:bg-emerald-500 selection:text-slate-950">
      {/* Contenedor centralizado para celulares Android y responsive */}
      {/* Contenido centrado verticalmente cuando sobra espacio en la pantalla */}
      {pantalla === 'perfiles' ? (
        <PerfilesScreen
          perfiles={perfiles}
          onPerfilesChange={setPerfiles}
          onClose={cerrarPerfiles}
          abrirNuevo={perfilesNuevo}
        />
      ) : (
      <main className="w-full max-w-md mx-auto px-4 py-4 flex-1 flex flex-col justify-center gap-3">
        {/* Banner de instalación Standalone en Android si el navegador lo ofrece */}
        {canInstall && (
          <div className="w-full flex items-center justify-between p-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-900/30 animate-in fade-in">
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <Download className="w-4 h-4" />
              <span>Instalar app en tu Android</span>
            </div>
            <button
              onClick={handleInstallClick}
              className="px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-black shadow active:scale-95 transition-transform"
            >
              Instalar
            </button>
          </div>
        )}

        {/* Notificación de aviso si hay error de red */}
        {errorNotice && (
          <div className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-amber-950/60 border border-amber-600/50 text-amber-200 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
            <span>{errorNotice}</span>
          </div>
        )}

        {/* Encabezado: tasas, pestañas Vigente/Próx. Día, USDT opcional y estado */}
        <Header
          rates={effectiveRates}
          isLoading={isLoading}
          isOffline={isOffline}
          onRefresh={handleRefreshAll}
          selectedCurrency={selectedCurrency}
          onSelectCurrency={handleSelectCurrency}
          rateScheduleMode={rateScheduleMode}
          onSelectScheduleMode={handleSelectScheduleMode}
          usdt={usdtEnabled ? usdt : undefined}
          usdtLoading={usdtLoading}
          usdtError={usdtEnabled ? usdtError : null}
          onOpenHistory={() => setHistorialAbierto(true)}
        />

        <Calculator
          activeRate={activeRate}
          rateLabel={rateLabel}
          rateDate={effectiveRates.date}
          perfiles={perfiles}
          onCrearPerfil={() => abrirPerfiles(true)}
          selectedCurrency={selectedCurrency}
          direction={direction}
          onToggleDirection={handleToggleDirection}
          inputAmount={inputAmount}
          onInputChange={setInputAmount}
          onReset={handleReset}
          includeIVA={includeIVA}
          includeIGTF={includeIGTF}
        />

        <QuickAmounts
          direction={direction}
          selectedCurrency={selectedCurrency}
          onSelectAmount={(val) => setInputAmount(val)}
        />

        <TaxCalculator
          includeIVA={includeIVA}
          onToggleIVA={handleToggleIVA}
          includeIGTF={includeIGTF}
          onToggleIGTF={handleToggleIGTF}
        />

        <UsdtSwitch enabled={usdtEnabled} refresh={usdtRefresh} onChange={handleUsdtChange} />

        <PerfilesEntrada cantidad={perfiles.length} onOpen={() => abrirPerfiles(false)} />
      </main>
      )}

      {/* Pie de página con créditos requeridos: Desarrollado por RA 2026 */}
      <Footer />

      {historialAbierto && <HistoryModal historial={historial} onClose={() => setHistorialAbierto(false)} />}
    </div>
  );
};

export default App;
