/**
 * Cálculo de la conversión (con IVA e IGTF opcionales). Autor: Renato Andara (RA 2026)
 * Es la misma aritmética que usa la calculadora en pantalla, separada para poder
 * reutilizarla al armar el mensaje que se comparte (así nunca difieren).
 */
import type { ConversionDirection } from '../types';

export const IVA = 0.16;
export const IGTF = 0.03;

export interface Conversion {
  baseResult: number;
  ivaAmount: number;
  igtfAmount: number;
  totalResult: number;
}

export function calcularConversion(
  monto: number,
  tasa: number,
  direccion: ConversionDirection,
  includeIVA: boolean,
  includeIGTF: boolean,
): Conversion {
  let baseResult = 0;
  if (monto > 0 && tasa > 0) {
    baseResult = direccion === 'TO_VES' ? monto * tasa : monto / tasa;
  }
  const ivaAmount = includeIVA ? baseResult * IVA : 0;
  const igtfAmount = includeIGTF ? baseResult * IGTF : 0;
  return { baseResult, ivaAmount, igtfAmount, totalResult: baseResult + ivaAmount + igtfAmount };
}
