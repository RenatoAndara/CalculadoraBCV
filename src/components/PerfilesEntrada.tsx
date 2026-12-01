/**
 * Fila de acceso a la pantalla de perfiles de pago. Autor: Renato Andara (RA 2026)
 */
import React from 'react';
import { ChevronRight, CreditCard } from 'lucide-react';

interface PerfilesEntradaProps {
  cantidad: number;
  onOpen: () => void;
}

const PerfilesEntradaComponent: React.FC<PerfilesEntradaProps> = ({ cantidad, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="w-full min-h-[48px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/40 border border-slate-700/50 active:scale-[0.99] text-left"
  >
    <span className="flex items-center gap-2 text-xs font-semibold text-slate-300">
      <CreditCard className="w-4 h-4 text-emerald-400" />
      <span>
        Perfiles de pago
        <span className="block text-[11px] font-normal text-slate-400">
          {cantidad === 0 ? 'Guarda tu Pago Móvil para compartirlo' : `${cantidad} ${cantidad === 1 ? 'guardado' : 'guardados'} en este teléfono`}
        </span>
      </span>
    </span>
    <ChevronRight className="w-4 h-4 text-slate-500" />
  </button>
);

export const PerfilesEntrada = React.memo(PerfilesEntradaComponent);
