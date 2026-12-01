/**
 * Perfiles de pago guardados SOLO en el teléfono (localStorage).
 * Autor: Renato Andara (RA 2026)
 *
 * Las funciones de lista son puras (reciben y devuelven arreglos) para poder
 * probarlas sin almacenamiento; leerPerfiles/guardarPerfiles hacen la parte de disco.
 */
import type { PagoMovilDatos, PagoMovilProfile, PaymentProfile } from '../types/payment';
import { DOCUMENTO_TIPOS, PREFIJOS_MOVIL, limpiarNombre } from './perfilesValidacion';

const CLAVE = 'bcv_perfiles_pago_v1';

export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Comprueba la forma de un perfil leído del almacenamiento (descarta registros dañados). */
export function esPerfilValido(x: unknown): x is PaymentProfile {
  const p = x as Partial<PagoMovilProfile> | null;
  return (
    !!p &&
    p.tipo === 'pago_movil' &&
    typeof p.id === 'string' && p.id.length > 0 &&
    typeof p.nombre === 'string' &&
    typeof p.telefonoPrefijo === 'string' && (PREFIJOS_MOVIL as readonly string[]).includes(p.telefonoPrefijo) &&
    typeof p.telefonoNumero === 'string' && /^\d{7}$/.test(p.telefonoNumero) &&
    typeof p.documentoTipo === 'string' && (DOCUMENTO_TIPOS as readonly string[]).includes(p.documentoTipo) &&
    typeof p.documentoNumero === 'string' && p.documentoNumero.length > 0 &&
    typeof p.bancoCodigo === 'string' && /^\d{4}$/.test(p.bancoCodigo) &&
    typeof p.creado === 'number' &&
    typeof p.actualizado === 'number'
  );
}

export function leerPerfiles(): PaymentProfile[] {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(d) ? d.filter(esPerfilValido) : [];
  } catch {
    return [];
  }
}

/** Devuelve false si el teléfono no dejó guardar (almacenamiento lleno o bloqueado). */
export function guardarPerfiles(lista: PaymentProfile[]): boolean {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

function limpiar(datos: PagoMovilDatos): PagoMovilDatos {
  return { ...datos, nombre: limpiarNombre(datos.nombre) };
}

export function crearPerfil(
  lista: PaymentProfile[],
  datos: PagoMovilDatos,
  ahora = Date.now(),
  id = nuevoId(),
): PaymentProfile[] {
  return [...lista, { ...limpiar(datos), id, creado: ahora, actualizado: ahora }];
}

export function actualizarPerfil(
  lista: PaymentProfile[],
  id: string,
  datos: PagoMovilDatos,
  ahora = Date.now(),
): PaymentProfile[] {
  return lista.map((p) => (p.id === id ? { ...limpiar(datos), id, creado: p.creado, actualizado: ahora } : p));
}

export function eliminarPerfil(lista: PaymentProfile[], id: string): PaymentProfile[] {
  return lista.filter((p) => p.id !== id);
}

/** Otro perfil con el mismo banco, teléfono y documento (se ignora el que se está editando). */
export function buscarDuplicado(
  lista: PaymentProfile[],
  datos: PagoMovilDatos,
  excluirId?: string,
): PaymentProfile | undefined {
  return lista.find(
    (p) =>
      p.id !== excluirId &&
      p.bancoCodigo === datos.bancoCodigo &&
      p.telefonoPrefijo === datos.telefonoPrefijo &&
      p.telefonoNumero === datos.telefonoNumero &&
      p.documentoTipo === datos.documentoTipo &&
      p.documentoNumero === datos.documentoNumero,
  );
}
