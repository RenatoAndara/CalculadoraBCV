// Pruebas de los mensajes para compartir — Autor: Renato Andara
import { describe, it, expect } from 'vitest';
import { BANCOS_SEMILLA } from '../data/bancosSemilla';
import type { PaymentProfile } from '../types/payment';
import { calcularConversion } from './conversion';
import { mensajeConversion, mensajePagoMovil } from './mensajes';

const perfil: PaymentProfile = {
  id: 'a', tipo: 'pago_movil', nombre: 'Pedro Pérez', telefonoPrefijo: '0414', telefonoNumero: '1234567',
  documentoTipo: 'V', documentoNumero: '12345678', bancoCodigo: '0134', creado: 1, actualizado: 1,
};

const base = (extra = {}) => ({
  monto: 100, fromCurrency: 'USD' as const, toCurrency: 'VES' as const, divisa: 'USD' as const,
  tasa: 930.0032, fuenteTasa: 'BCV', fechaValor: 'Martes, 01 Diciembre 2026',
  conversion: calcularConversion(100, 930.0032, 'TO_VES', false, false),
  includeIVA: false, includeIGTF: false, ...extra,
});

describe('mensajePagoMovil', () => {
  it('lista banco con código, teléfono con guion y documento sin puntos', () => {
    expect(mensajePagoMovil(perfil, BANCOS_SEMILLA)).toBe(
      ['Pago Móvil', 'Banco: 0134 - Banesco', 'Teléfono: 0414-1234567', 'Cédula/RIF: V-12345678', 'Titular: Pedro Pérez'].join('\n'),
    );
  });
});

describe('mensajeConversion', () => {
  it('muestra el monto, el resultado y la tasa con su fecha valor', () => {
    const t = mensajeConversion(base());
    expect(t).toContain('💱 100,00 USD → 93.000,32 Bs.');
    expect(t).toContain('Tasa: 1 USD = 930,0032 Bs. (BCV, fecha valor Martes, 01 Diciembre 2026)');
    expect(t).not.toContain('Pago Móvil');
    expect(t.endsWith('— Calculadora BCV')).toBe(true);
  });
  it('agrega el desglose cuando hay impuestos', () => {
    const t = mensajeConversion(base({
      conversion: calcularConversion(100, 10, 'TO_VES', true, true), tasa: 10, includeIVA: true, includeIGTF: true,
    }));
    expect(t).toContain('Subtotal: 1.000,00 Bs.');
    expect(t).toContain('IVA 16%: +160,00 Bs.');
    expect(t).toContain('IGTF 3%: +30,00 Bs.');
    expect(t).toContain('Total: 1.190,00 Bs.');
  });
  it('incluye los datos de Pago Móvil solo si se elige un perfil', () => {
    expect(mensajeConversion(base(), perfil, BANCOS_SEMILLA)).toContain('Banco: 0134 - Banesco');
  });
  it('no muestra fecha valor para Binance P2P', () => {
    const t = mensajeConversion(base({ divisa: 'USDT', fromCurrency: 'USDT', fuenteTasa: 'Binance P2P', fechaValor: undefined }));
    expect(t).toContain('(Binance P2P)');
    expect(t).not.toContain('fecha valor');
  });
});
