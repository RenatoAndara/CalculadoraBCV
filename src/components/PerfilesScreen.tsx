/**
 * Pantalla de perfiles de pago: lista, crear, editar, borrar (con advertencia) y compartir.
 * Autor: Renato Andara (RA 2026)
 *
 * Los perfiles se guardan solo en el teléfono. El formulario es una vista interna de esta
 * pantalla y usa el historial del navegador para que el botón Atrás de Android vuelva
 * primero del formulario a la lista y luego a la calculadora.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Pencil, Plus, Share2, Smartphone, Trash2 } from 'lucide-react';
import type { Banco, PagoMovilDatos, PaymentProfile } from '../types/payment';
import { buscarBanco, leerBancos, refrescarBancosSiVencido } from '../services/bancos';
import { actualizarPerfil, buscarDuplicado, crearPerfil, eliminarPerfil, guardarPerfiles } from '../services/profiles';
import { documentoParaMostrar, telefonoCompleto } from '../services/perfilesValidacion';
import { mensajePagoMovil } from '../services/mensajes';
import { compartirTexto } from '../services/compartir';
import { PerfilForm } from './PerfilForm';

interface PerfilesScreenProps {
  perfiles: PaymentProfile[];
  onPerfilesChange: (lista: PaymentProfile[]) => void;
  onClose: () => void;
  /** Abrir directamente el formulario de un perfil nuevo (p. ej. desde "Compartir cambio") */
  abrirNuevo?: boolean;
}

type Vista = { tipo: 'lista' } | { tipo: 'form'; editarId?: string };

export const PerfilesScreen: React.FC<PerfilesScreenProps> = ({ perfiles, onPerfilesChange, onClose, abrirNuevo }) => {
  const [bancos, setBancos] = useState<Banco[]>(() => leerBancos());
  const [vista, setVista] = useState<Vista>(abrirNuevo ? { tipo: 'form' } : { tipo: 'lista' });
  const [aBorrar, setABorrar] = useState<PaymentProfile | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  // Listado de bancos: se renueva solo si la copia guardada tiene más de una semana
  useEffect(() => {
    let vivo = true;
    refrescarBancosSiVencido().then((b) => { if (vivo && b) setBancos(b); });
    return () => { vivo = false; };
  }, []);

  // Botón Atrás: cierra el formulario si está abierto (el estado vive en history.state)
  useEffect(() => {
    const alAtras = () => {
      if (!history.state?.form) setVista((v) => (v.tipo === 'form' ? { tipo: 'lista' } : v));
    };
    window.addEventListener('popstate', alAtras);
    return () => window.removeEventListener('popstate', alAtras);
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 3500);
    return () => window.clearTimeout(id);
  }, [aviso]);

  const abrirForm = useCallback((editarId?: string) => {
    history.pushState({ pantalla: 'perfiles', form: true }, '');
    setErrorForm(null);
    setVista({ tipo: 'form', editarId });
  }, []);

  const cerrarForm = useCallback(() => {
    if (history.state?.form) history.back();
    else setVista({ tipo: 'lista' });
  }, []);

  const guardar = (datos: PagoMovilDatos) => {
    const editarId = vista.tipo === 'form' ? vista.editarId : undefined;
    if (buscarDuplicado(perfiles, datos, editarId)) {
      setErrorForm('Ya tienes un perfil con este banco, teléfono y documento.');
      return;
    }
    const lista = editarId ? actualizarPerfil(perfiles, editarId, datos) : crearPerfil(perfiles, datos);
    if (!guardarPerfiles(lista)) {
      setErrorForm('No se pudo guardar en este teléfono (almacenamiento bloqueado o lleno).');
      return;
    }
    onPerfilesChange(lista);
    setAviso(editarId ? 'Perfil actualizado.' : 'Perfil guardado en este teléfono.');
    cerrarForm();
  };

  const confirmarBorrado = () => {
    if (!aBorrar) return;
    const lista = eliminarPerfil(perfiles, aBorrar.id);
    if (!guardarPerfiles(lista)) {
      setAviso('No se pudo borrar: el teléfono no dejó modificar los datos.');
    } else {
      onPerfilesChange(lista);
      setAviso('Perfil borrado.');
    }
    setABorrar(null);
  };

  const compartir = async (p: PaymentProfile) => {
    const r = await compartirTexto(mensajePagoMovil(p, bancos), 'Datos de Pago Móvil');
    if (r === 'copiado') setAviso('Datos de Pago Móvil copiados al portapapeles.');
    else if (r === 'error') setAviso('No se pudo compartir.');
  };

  const editando = vista.tipo === 'form' && vista.editarId ? perfiles.find((p) => p.id === vista.editarId) : undefined;

  return (
    <main className="w-full max-w-md mx-auto px-4 py-4 flex-1 flex flex-col gap-3">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={vista.tipo === 'form' ? cerrarForm : onClose}
          aria-label="Volver"
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-800/90 border border-slate-700 text-slate-200 active:scale-95"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-base font-black text-white leading-tight">Perfiles de pago</h1>
          <p className="text-[11px] text-slate-400">Guardados solo en este teléfono</p>
        </div>
      </header>

      {aviso && (
        <div role="status" className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-700/50 text-emerald-200 text-xs">
          {aviso}
        </div>
      )}

      {vista.tipo === 'form' ? (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-4">
          <PerfilForm
            key={vista.editarId ?? 'nuevo'}
            inicial={editando}
            bancos={bancos}
            errorGeneral={errorForm}
            onGuardar={guardar}
            onCancelar={cerrarForm}
          />
        </div>
      ) : (
        <>
          {perfiles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 p-6 text-center space-y-2">
              <Smartphone className="w-8 h-8 mx-auto text-emerald-400" />
              <p className="text-sm font-bold text-white">Aún no tienes perfiles</p>
              <p className="text-xs text-slate-400">
                Guarda tus cuentas de Pago Móvil para incluirlas cuando compartas un cambio por WhatsApp, SMS o Telegram.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {perfiles.map((p) => {
                const banco = buscarBanco(bancos, p.bancoCodigo);
                const bancoInactivo = !banco || !banco.activo;
                return (
                  <li key={p.id} className="rounded-2xl bg-slate-800/80 border border-slate-700/80 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400">Pago Móvil</div>
                        <div className="text-base font-black text-white truncate">{p.nombre}</div>
                      </div>
                      <div className="text-right text-xs font-bold text-slate-200 whitespace-nowrap">
                        {p.bancoCodigo} - {banco?.corto ?? 'Banco no listado'}
                      </div>
                    </div>
                    <div className="flex justify-between text-sm text-slate-300">
                      <span className="font-mono">{telefonoCompleto(p.telefonoPrefijo, p.telefonoNumero)}</span>
                      <span className="font-mono">{documentoParaMostrar(p.documentoTipo, p.documentoNumero)}</span>
                    </div>
                    {bancoInactivo && (
                      <p className="flex items-center gap-1.5 text-[11px] text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        Este banco ya no figura entre los activos. Edita el perfil para elegir otro.
                      </p>
                    )}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button type="button" onClick={() => compartir(p)} aria-label={`Compartir perfil de ${p.nombre}`}
                        className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 active:scale-95 text-white text-sm font-bold">
                        <Share2 className="w-4 h-4" />Compartir
                      </button>
                      <button type="button" onClick={() => abrirForm(p.id)} aria-label={`Editar perfil de ${p.nombre}`}
                        className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-slate-700 active:scale-95 text-slate-100 text-sm font-bold">
                        <Pencil className="w-4 h-4" />Editar
                      </button>
                      <button type="button" onClick={() => setABorrar(p)} aria-label={`Borrar perfil de ${p.nombre}`}
                        className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-rose-950/70 border border-rose-800/70 active:scale-95 text-rose-200 text-sm font-bold">
                        <Trash2 className="w-4 h-4" />Borrar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={() => abrirForm()}
            className="w-full h-12 flex items-center justify-center gap-2 rounded-full bg-emerald-600 active:scale-[0.98] text-white text-base font-bold shadow-lg shadow-emerald-900/40"
          >
            <Plus className="w-5 h-5" />Nuevo perfil
          </button>
          <p className="text-center text-[11px] text-slate-500">
            Por ahora solo Pago Móvil. Binance y transferencia llegarán en próximas versiones.
          </p>
        </>
      )}

      {aBorrar && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 app-modal-pad" onClick={() => setABorrar(null)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="borrar-titulo"
            aria-describedby="borrar-detalle"
            className="w-full max-w-md bg-slate-900 border border-rose-800/70 rounded-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-amber-400 flex-shrink-0" />
              <h2 id="borrar-titulo" className="text-base font-black text-white">¿Borrar este perfil?</h2>
            </div>
            <div id="borrar-detalle" className="text-sm text-slate-300 space-y-2">
              <p className="rounded-xl bg-slate-800 p-2.5 text-xs">
                <b className="text-white">{aBorrar.nombre}</b><br />
                {aBorrar.bancoCodigo} - {buscarBanco(bancos, aBorrar.bancoCodigo)?.corto ?? 'Banco no listado'} ·{' '}
                {telefonoCompleto(aBorrar.telefonoPrefijo, aBorrar.telefonoNumero)}
              </p>
              <p className="text-amber-200 text-xs">
                Se eliminará de este teléfono y <b>no se puede deshacer</b>: la app no guarda ninguna copia.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" autoFocus onClick={() => setABorrar(null)} className="h-12 rounded-xl bg-slate-700 text-white font-bold active:scale-95">
                Cancelar
              </button>
              <button type="button" onClick={confirmarBorrado} className="h-12 rounded-xl bg-rose-600 text-white font-bold active:scale-95">
                Sí, borrar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
