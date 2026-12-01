/**
 * Selector de banco con buscador (código o nombre). Se abre como hoja inferior para
 * que funcione bien con el teclado del teléfono. Autor: Renato Andara (RA 2026)
 */
import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { Banco } from '../types/payment';
import { bancosParaPagoMovil, buscarBanco, filtrarBancos } from '../services/bancos';

interface BancoSelectProps {
  bancos: Banco[];
  value: string;
  onChange: (codigo: string) => void;
  invalid?: boolean;
}

export const BancoSelect: React.FC<BancoSelectProps> = ({ bancos, value, onChange, invalid }) => {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const disponibles = useMemo(() => bancosParaPagoMovil(bancos), [bancos]);
  const filtrados = useMemo(() => filtrarBancos(disponibles, texto), [disponibles, texto]);
  const elegido = buscarBanco(bancos, value);

  const cerrar = () => { setAbierto(false); setTexto(''); };

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-haspopup="dialog"
        className={`w-full h-12 px-3 flex items-center justify-between rounded-xl bg-slate-900 border-2 text-left ${
          invalid ? 'border-rose-500' : 'border-slate-700'
        }`}
      >
        <span className={elegido ? 'text-white font-semibold truncate' : 'text-slate-500'}>
          {elegido ? `${elegido.codigo} - ${elegido.corto}` : '0000 - Banco'}
        </span>
        <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
      </button>

      {abierto && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70" onClick={cerrar}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Elegir banco"
            className="w-full max-w-md max-h-[75dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-2xl app-modal-pad"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 pb-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  autoFocus
                  type="text"
                  inputMode="search"
                  autoComplete="off"
                  placeholder="Buscar por nombre o código"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>
              <button type="button" onClick={cerrar} aria-label="Cerrar" className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <ul className="overflow-y-auto -mx-1">
              {filtrados.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">Ningún banco coincide.</li>}
              {filtrados.map((b) => (
                <li key={b.codigo}>
                  <button
                    type="button"
                    onClick={() => { onChange(b.codigo); cerrar(); }}
                    className={`w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 rounded-xl text-left active:bg-slate-800 ${
                      b.codigo === value ? 'bg-slate-800' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-white">{b.codigo} - {b.corto}</span>
                      <span className="block text-[11px] text-slate-400 truncate">{b.nombre}</span>
                    </span>
                    {b.codigo === value && <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
};
