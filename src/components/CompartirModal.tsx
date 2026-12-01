/**
 * "Compartir cambio": vista previa del mensaje, elección opcional de un perfil de Pago Móvil
 * y envío por la hoja de compartir de Android (WhatsApp, SMS, Telegram…) o copia.
 * Autor: Renato Andara (RA 2026)
 */
import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Share2, X } from 'lucide-react';
import type { Banco, PaymentProfile } from '../types/payment';
import { mensajeConversion, type DatosConversion } from '../services/mensajes';
import { compartirTexto, copiarTexto } from '../services/compartir';
import { getStoredPrefs, savePrefsToStorage } from '../services/storage';
import { etiquetaBanco } from '../services/bancos';

interface CompartirModalProps {
  datos: DatosConversion;
  perfiles: PaymentProfile[];
  bancos: Banco[];
  onClose: () => void;
  /** Ir a crear un perfil de pago */
  onCrearPerfil: () => void;
}

const chip = (activo: boolean) =>
  `min-h-[44px] px-3 py-1.5 rounded-xl border text-left text-xs font-bold transition-all active:scale-95 ${
    activo ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200' : 'bg-slate-800 border-slate-700 text-slate-300'
  }`;

export const CompartirModal: React.FC<CompartirModalProps> = ({ datos, perfiles, bancos, onClose, onCrearPerfil }) => {
  // Se recuerda el último perfil elegido; si ya no existe, se parte sin datos de pago
  const [perfilId, setPerfilId] = useState<string | null>(() => {
    const id = getStoredPrefs().perfilCompartidoId;
    return id && perfiles.some((p) => p.id === id) ? id : null;
  });
  const [estado, setEstado] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const perfil = perfiles.find((p) => p.id === perfilId) ?? null;
  const texto = useMemo(() => mensajeConversion(datos, perfil, bancos), [datos, perfil, bancos]);

  const elegir = (id: string | null) => {
    setPerfilId(id);
    setEstado(null);
    savePrefsToStorage({ perfilCompartidoId: id });
  };

  const compartir = async () => {
    const r = await compartirTexto(texto, 'Cambio de divisas');
    if (r === 'compartido') onClose();
    else if (r === 'copiado') setEstado('Este dispositivo no tiene hoja de compartir: el mensaje se copió al portapapeles.');
    else if (r === 'error') setEstado('No se pudo compartir. Prueba con Copiar.');
  };

  const copiar = async () => {
    if (await copiarTexto(texto)) {
      setCopiado(true);
      setEstado(null);
      window.setTimeout(() => setCopiado(false), 2000);
    } else {
      setEstado('No se pudo copiar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 app-modal-pad" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compartir-titulo"
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="compartir-titulo" className="text-base font-black text-white">Compartir cambio</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-800 text-slate-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Datos de pago a incluir</div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => elegir(null)} aria-pressed={perfilId === null} className={chip(perfilId === null)}>
              Sin datos de pago
            </button>
            {perfiles.map((p) => (
              <button key={p.id} type="button" onClick={() => elegir(p.id)} aria-pressed={perfilId === p.id} className={chip(perfilId === p.id)}>
                {p.nombre}
                <span className="block font-normal text-[10px] text-slate-400">{etiquetaBanco(bancos, p.bancoCodigo)}</span>
              </button>
            ))}
            <button type="button" onClick={onCrearPerfil} className="min-h-[44px] px-3 py-1.5 rounded-xl border border-dashed border-slate-600 text-xs font-bold text-slate-300 flex items-center gap-1 active:scale-95">
              <Plus className="w-3.5 h-3.5" />{perfiles.length ? 'Otro perfil' : 'Crear perfil de pago'}
            </button>
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Así se verá el mensaje</div>
          <pre className="whitespace-pre-wrap break-words rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs leading-relaxed text-slate-200 font-sans select-text">
            {texto}
          </pre>
        </div>

        {estado && <p role="status" className="text-xs text-amber-300">{estado}</p>}

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button type="button" onClick={compartir} className="h-12 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 active:scale-95 text-white text-base font-bold">
            <Share2 className="w-5 h-5" />Compartir
          </button>
          <button
            type="button"
            onClick={copiar}
            className={`h-12 px-4 flex items-center justify-center gap-1.5 rounded-xl border font-bold active:scale-95 ${
              copiado ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-slate-800 border-slate-600 text-slate-100'
            }`}
          >
            {copiado ? <><Check className="w-4 h-4" />Copiado</> : <><Copy className="w-4 h-4" />Copiar</>}
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          Se abrirá la lista de aplicaciones de tu teléfono (WhatsApp, SMS, Telegram…). Tus datos solo salen si tú eliges enviarlos.
        </p>
      </div>
    </div>
  );
};
