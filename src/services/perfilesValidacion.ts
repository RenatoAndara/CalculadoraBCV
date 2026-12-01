/**
 * Validación y formato de los datos de un perfil de Pago Móvil.
 * Autor: Renato Andara (RA 2026)
 */
import type { Banco, DocumentoTipo, PagoMovilDatos } from '../types/payment';
import { bancosParaPagoMovil } from './bancos';

/** Prefijos de celulares venezolanos, del más usado al menos usado. */
export const PREFIJOS_MOVIL = ['0424', '0414', '0412', '0416', '0426', '0422'] as const;
export const DOCUMENTO_TIPOS: readonly DocumentoTipo[] = ['V', 'E', 'P', 'J', 'G'];

export const soloDigitos = (s: string): string => s.replace(/\D/g, '');

export const limpiarNombre = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Quita lo que no corresponde y recorta al largo máximo del tipo de documento. */
export function normalizarDocumentoNumero(tipo: DocumentoTipo, crudo: string): string {
  if (tipo === 'P') return crudo.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return soloDigitos(crudo).slice(0, tipo === 'V' || tipo === 'E' ? 8 : 9);
}

/** '1234567' -> '123-4567' (se va armando mientras se escribe) */
export function formatearTelefonoNumero(digitos: string): string {
  const d = soloDigitos(digitos).slice(0, 7);
  return d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
}

/** '12345678' -> '12.345.678' (pasaporte: tal cual) */
export function formatearDocumentoNumero(tipo: DocumentoTipo, numero: string): string {
  if (tipo === 'P') return numero;
  return numero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 'V-12.345.678', para mostrar en pantalla */
export function documentoParaMostrar(tipo: DocumentoTipo, numero: string): string {
  return `${tipo}-${formatearDocumentoNumero(tipo, numero)}`;
}

/** 'V-12345678', para mensajes: sin puntos para que se pueda copiar y pegar en la app del banco */
export function documentoParaCompartir(tipo: DocumentoTipo, numero: string): string {
  return `${tipo}-${numero}`;
}

/** '0414-1234567' */
export function telefonoCompleto(prefijo: string, numero: string): string {
  return `${prefijo}-${numero}`;
}

export interface ErroresPagoMovil {
  nombre?: string;
  telefonoNumero?: string;
  documentoNumero?: string;
  bancoCodigo?: string;
}

const REGEX_NOMBRE = /^[\p{L}\p{M}0-9 .,'&-]+$/u;

/** Devuelve los errores por campo; un objeto vacío significa que los datos son válidos. */
export function validarPagoMovil(datos: PagoMovilDatos, bancos: Banco[]): ErroresPagoMovil {
  const errores: ErroresPagoMovil = {};

  const nombre = limpiarNombre(datos.nombre);
  if (nombre.length < 2) errores.nombre = 'Escribe el nombre del titular.';
  else if (nombre.length > 60) errores.nombre = 'Máximo 60 caracteres.';
  else if (!REGEX_NOMBRE.test(nombre)) errores.nombre = 'Usa solo letras, números y espacios.';

  if (!(PREFIJOS_MOVIL as readonly string[]).includes(datos.telefonoPrefijo)) {
    errores.telefonoNumero = 'Elige el prefijo del teléfono (0414, 0424…).';
  } else if (!/^\d{7}$/.test(datos.telefonoNumero)) {
    errores.telefonoNumero = 'Escribe los 7 dígitos del teléfono.';
  }

  const doc = datos.documentoNumero;
  const docValido =
    datos.documentoTipo === 'P'
      ? /^[A-Z0-9]{5,12}$/.test(doc)
      : datos.documentoTipo === 'V' || datos.documentoTipo === 'E'
        ? /^\d{5,8}$/.test(doc)
        : /^\d{8,9}$/.test(doc);
  if (!docValido) {
    errores.documentoNumero =
      datos.documentoTipo === 'P'
        ? 'El pasaporte debe tener de 5 a 12 letras o números.'
        : datos.documentoTipo === 'V' || datos.documentoTipo === 'E'
          ? 'La cédula debe tener de 5 a 8 dígitos.'
          : 'El RIF debe tener 8 o 9 dígitos.';
  }

  if (!bancosParaPagoMovil(bancos).some((b) => b.codigo === datos.bancoCodigo)) {
    errores.bancoCodigo = 'Elige un banco de la lista.';
  }

  return errores;
}
