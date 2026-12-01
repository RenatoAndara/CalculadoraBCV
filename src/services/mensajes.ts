/**
 * Textos que se comparten (WhatsApp, SMS, Telegram, portapapeles…).
 * Autor: Renato Andara (RA 2026)
 */
import type { Currency } from '../types';
import type { Banco, PaymentProfile } from '../types/payment';
import { formatCurrency } from '../utils/formatters';
import type { Conversion } from './conversion';
import { etiquetaBanco } from './bancos';
import { documentoParaCompartir, telefonoCompleto } from './perfilesValidacion';

const NOMBRE: Record<Currency, string> = { USD: 'USD', EUR: 'EUR', USDT: 'USDT', VES: 'Bs.' };

/**
 * Datos de Pago Móvil listos para pegar. Teléfono con guion y documento SIN puntos,
 * porque así se copian y se escriben tal cual en la app del banco.
 */
export function mensajePagoMovil(perfil: PaymentProfile, bancos: Banco[]): string {
  return [
    'Pago Móvil',
    `Banco: ${etiquetaBanco(bancos, perfil.bancoCodigo)}`,
    `Teléfono: ${telefonoCompleto(perfil.telefonoPrefijo, perfil.telefonoNumero)}`,
    `Cédula/RIF: ${documentoParaCompartir(perfil.documentoTipo, perfil.documentoNumero)}`,
    `Titular: ${perfil.nombre}`,
  ].join('\n');
}

export interface DatosConversion {
  /** Monto que escribió el usuario, en la moneda de origen */
  monto: number;
  fromCurrency: Currency;
  toCurrency: Currency;
  /** Divisa elegida (la tasa es de 1 <divisa> en bolívares) */
  divisa: Exclude<Currency, 'VES'>;
  tasa: number;
  /** 'BCV', 'BCV próx. día' o 'Binance P2P' */
  fuenteTasa: string;
  /** Fecha valor de la tasa BCV; no aplica a Binance */
  fechaValor?: string;
  conversion: Conversion;
  includeIVA: boolean;
  includeIGTF: boolean;
}

/** Conversión realizada, con el desglose de impuestos si los hay y, opcionalmente, los datos de Pago Móvil. */
export function mensajeConversion(d: DatosConversion, perfil?: PaymentProfile | null, bancos: Banco[] = []): string {
  const { conversion: c } = d;
  const lineas: string[] = [
    `💱 ${formatCurrency(d.monto, d.fromCurrency)} ${NOMBRE[d.fromCurrency]} → ${formatCurrency(c.totalResult, d.toCurrency)} ${NOMBRE[d.toCurrency]}`,
    `Tasa: 1 ${NOMBRE[d.divisa]} = ${formatCurrency(d.tasa, 'VES', 4)} Bs. (${d.fuenteTasa}${d.fechaValor ? `, fecha valor ${d.fechaValor}` : ''})`,
  ];

  if (d.includeIVA || d.includeIGTF) {
    const u = NOMBRE[d.toCurrency];
    lineas.push(`Subtotal: ${formatCurrency(c.baseResult, d.toCurrency)} ${u}`);
    if (d.includeIVA) lineas.push(`IVA 16%: +${formatCurrency(c.ivaAmount, d.toCurrency)} ${u}`);
    if (d.includeIGTF) lineas.push(`IGTF 3%: +${formatCurrency(c.igtfAmount, d.toCurrency)} ${u}`);
    lineas.push(`Total: ${formatCurrency(c.totalResult, d.toCurrency)} ${u}`);
  }

  let texto = lineas.join('\n');
  if (perfil) texto += `\n\n${mensajePagoMovil(perfil, bancos)}`;
  return `${texto}\n\n— Calculadora BCV`;
}
