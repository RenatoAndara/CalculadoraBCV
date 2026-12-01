// Pruebas de la conversión compartida con el mensaje — Autor: Renato Andara
import { describe, it, expect } from 'vitest';
import { calcularConversion } from './conversion';

describe('calcularConversion', () => {
  it('USD a Bs. y Bs. a USD', () => {
    expect(calcularConversion(100, 930, 'TO_VES', false, false).totalResult).toBeCloseTo(93000, 6);
    expect(calcularConversion(93000, 930, 'FROM_VES', false, false).totalResult).toBeCloseTo(100, 6);
  });
  it('suma IVA 16% e IGTF 3% sobre el subtotal', () => {
    const c = calcularConversion(100, 10, 'TO_VES', true, true);
    expect(c.baseResult).toBe(1000);
    expect(c.ivaAmount).toBeCloseTo(160, 6);
    expect(c.igtfAmount).toBeCloseTo(30, 6);
    expect(c.totalResult).toBeCloseTo(1190, 6);
  });
  it('devuelve cero con monto o tasa inválidos', () => {
    expect(calcularConversion(0, 930, 'TO_VES', true, true).totalResult).toBe(0);
    expect(calcularConversion(10, 0, 'TO_VES', true, true).totalResult).toBe(0);
  });
});
