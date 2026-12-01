/**
 * Formulario de un perfil de pago. Hoy solo Pago Móvil; el selector de tipo ya deja
 * el lugar para Binance y transferencia. Autor: Renato Andara (RA 2026)
 */
import React, { useState } from 'react';
import type { Banco, DocumentoTipo, PagoMovilDatos, PagoMovilProfile } from '../types/payment';
import {
  DOCUMENTO_TIPOS, PREFIJOS_MOVIL, formatearDocumentoNumero, formatearTelefonoNumero,
  normalizarDocumentoNumero, soloDigitos, validarPagoMovil,
} from '../services/perfilesValidacion';
import { BancoSelect } from './BancoSelect';

interface PerfilFormProps {
  /** Perfil a editar; sin él, se crea uno nuevo */
  inicial?: PagoMovilProfile;
  bancos: Banco[];
  /** Mensaje general que pone la pantalla (p. ej. perfil duplicado o error al guardar) */
  errorGeneral?: string | null;
  onGuardar: (datos: PagoMovilDatos) => void;
  onCancelar: () => void;
}

const campo =
  'w-full h-12 px-3 rounded-xl bg-slate-900 border-2 text-white placeholder-slate-500 outline-none focus:border-emerald-500';
const borde = (invalido: boolean) => (invalido ? 'border-rose-500' : 'border-slate-700');
const etiqueta = 'block mb-1.5 text-sm font-bold text-slate-300';

const MensajeError: React.FC<{ texto?: string }> = ({ texto }) =>
  texto ? <p role="alert" className="mt-1 text-xs text-rose-400">{texto}</p> : null;

export const PerfilForm: React.FC<PerfilFormProps> = ({ inicial, bancos, errorGeneral, onGuardar, onCancelar }) => {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [prefijo, setPrefijo] = useState<string>(inicial?.telefonoPrefijo ?? ''); // sin valor por defecto: evita guardar un prefijo equivocado
  const [telefono, setTelefono] = useState(inicial?.telefonoNumero ?? '');
  const [docTipo, setDocTipo] = useState<DocumentoTipo>(inicial?.documentoTipo ?? 'V');
  const [docNumero, setDocNumero] = useState(inicial?.documentoNumero ?? '');
  // Si el banco del perfil dejó de estar activo, se obliga a elegir otro
  const [banco, setBanco] = useState(inicial?.bancoCodigo ?? '');
  const [intento, setIntento] = useState(false);

  const datos: PagoMovilDatos = {
    tipo: 'pago_movil', nombre, telefonoPrefijo: prefijo, telefonoNumero: telefono,
    documentoTipo: docTipo, documentoNumero: docNumero, bancoCodigo: banco,
  };
  const errores = intento ? validarPagoMovil(datos, bancos) : {};

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (Object.keys(validarPagoMovil(datos, bancos)).length === 0) onGuardar(datos);
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <h2 className="text-center text-xl font-black text-white">
        {inicial ? 'Editar Perfil de Pago' : 'Nuevo Perfil de Pago'}
      </h2>

      {/* Tipo de perfil: hoy solo Pago Móvil */}
      <div>
        <label htmlFor="tipo-perfil" className="sr-only">Tipo de perfil</label>
        <select
          id="tipo-perfil"
          value="pago_movil"
          onChange={() => undefined}
          className="w-full h-12 px-4 rounded-full bg-emerald-900/70 border border-emerald-700 text-center text-base font-bold text-white"
        >
          <option value="pago_movil">Pago Móvil</option>
          <option value="binance" disabled>Binance (próximamente)</option>
          <option value="transferencia" disabled>Transferencia (próximamente)</option>
        </select>
      </div>

      <div>
        <label htmlFor="perfil-nombre" className={etiqueta}>Nombre:</label>
        <input
          id="perfil-nombre"
          type="text"
          autoComplete="off"
          maxLength={60}
          placeholder="Pedro Pérez"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className={`${campo} ${borde(!!errores.nombre)}`}
        />
        <MensajeError texto={errores.nombre} />
      </div>

      <div>
        <label htmlFor="perfil-telefono" className={etiqueta}>Número de teléfono:</label>
        <div className="flex gap-2">
          <select
            aria-label="Prefijo del teléfono"
            value={prefijo}
            onChange={(e) => setPrefijo(e.target.value)}
            className={`w-28 h-12 px-2 rounded-xl bg-slate-900 border-2 text-white font-semibold ${borde(!!errores.telefonoNumero && !prefijo)}`}
          >
            <option value="" disabled>04XX</option>
            {PREFIJOS_MOVIL.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <input
            id="perfil-telefono"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="123-XXXX"
            value={formatearTelefonoNumero(telefono)}
            onChange={(e) => setTelefono(soloDigitos(e.target.value).slice(0, 7))}
            className={`${campo} ${borde(!!errores.telefonoNumero)}`}
          />
        </div>
        <MensajeError texto={errores.telefonoNumero} />
      </div>

      <div>
        <label htmlFor="perfil-documento" className={etiqueta}>Documento de identidad:</label>
        <div className="flex gap-2">
          <select
            aria-label="Tipo de documento"
            value={docTipo}
            onChange={(e) => {
              const tipo = e.target.value as DocumentoTipo;
              setDocTipo(tipo);
              setDocNumero((n) => normalizarDocumentoNumero(tipo, n));
            }}
            className="w-28 h-12 px-2 rounded-xl bg-slate-900 border-2 border-slate-700 text-white font-semibold"
          >
            {DOCUMENTO_TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input
            id="perfil-documento"
            type="text"
            inputMode={docTipo === 'P' ? 'text' : 'numeric'}
            autoComplete="off"
            placeholder={docTipo === 'P' ? 'AB123456' : '12.XXX.XXX'}
            value={formatearDocumentoNumero(docTipo, docNumero)}
            onChange={(e) => setDocNumero(normalizarDocumentoNumero(docTipo, e.target.value))}
            className={`${campo} ${borde(!!errores.documentoNumero)}`}
          />
        </div>
        <MensajeError texto={errores.documentoNumero} />
      </div>

      <div>
        <span className={etiqueta}>Banco:</span>
        <BancoSelect bancos={bancos} value={banco} onChange={setBanco} invalid={!!errores.bancoCodigo} />
        <MensajeError texto={errores.bancoCodigo} />
      </div>

      <p className="text-center text-xs text-amber-300">
        Calculadora BCV no almacena ni tiene acceso a tus datos: todo queda guardado en tu teléfono.
      </p>

      {errorGeneral && (
        <p role="alert" className="text-center text-sm text-rose-300 bg-rose-950/50 border border-rose-700/60 rounded-xl p-2.5">
          {errorGeneral}
        </p>
      )}

      <div className="space-y-1">
        <button type="submit" className="w-full h-12 rounded-full bg-emerald-600 active:scale-[0.98] text-white text-base font-bold">
          Guardar
        </button>
        <button type="button" onClick={onCancelar} className="w-full h-12 text-slate-300 underline">
          Cancelar
        </button>
      </div>
    </form>
  );
};
