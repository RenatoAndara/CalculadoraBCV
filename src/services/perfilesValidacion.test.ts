// Pruebas de validación y formato de perfiles de Pago Móvil — Autor: Renato Andara
import { describe, it, expect } from 'vitest';
import { BANCOS_SEMILLA } from '../data/bancosSemilla';
import type { PagoMovilDatos } from '../types/payment';
import {
  PREFIJOS_MOVIL, documentoParaCompartir, documentoParaMostrar, formatearTelefonoNumero,
  normalizarDocumentoNumero, validarPagoMovil,
} from './perfilesValidacion';

const ok: PagoMovilDatos = {
  tipo: 'pago_movil', nombre: 'Pedro Pérez', telefonoPrefijo: '0414', telefonoNumero: '1234567',
  documentoTipo: 'V', documentoNumero: '12345678', bancoCodigo: '0134',
};

describe('validarPagoMovil', () => {
  it('acepta datos correctos', () => {
    expect(validarPagoMovil(ok, BANCOS_SEMILLA)).toEqual({});
  });
  it('exige nombre, teléfono de 7 dígitos y banco de la lista', () => {
    const e = validarPagoMovil({ ...ok, nombre: ' ', telefonoNumero: '12345', bancoCodigo: '' }, BANCOS_SEMILLA);
    expect(Object.keys(e).sort()).toEqual(['bancoCodigo', 'nombre', 'telefonoNumero']);
  });
  it('rechaza un banco inactivo o el BCV', () => {
    expect(validarPagoMovil({ ...ok, bancoCodigo: '0116' }, BANCOS_SEMILLA).bancoCodigo).toBeTruthy();
    expect(validarPagoMovil({ ...ok, bancoCodigo: '0001' }, BANCOS_SEMILLA).bancoCodigo).toBeTruthy();
  });
  it('valida el largo del documento según su tipo', () => {
    expect(validarPagoMovil({ ...ok, documentoNumero: '1234' }, BANCOS_SEMILLA).documentoNumero).toBeTruthy();
    expect(validarPagoMovil({ ...ok, documentoNumero: '123456789' }, BANCOS_SEMILLA).documentoNumero).toBeTruthy();
    expect(validarPagoMovil({ ...ok, documentoTipo: 'J', documentoNumero: '123456789' }, BANCOS_SEMILLA)).toEqual({});
    expect(validarPagoMovil({ ...ok, documentoTipo: 'P', documentoNumero: 'AB123456' }, BANCOS_SEMILLA)).toEqual({});
  });
  it('rechaza prefijos que no son de celular', () => {
    expect(validarPagoMovil({ ...ok, telefonoPrefijo: '0212' }, BANCOS_SEMILLA).telefonoNumero).toBeTruthy();
    expect(PREFIJOS_MOVIL).toContain('0422');
  });
  it('exige elegir el prefijo (no hay valor por defecto)', () => {
    const e = validarPagoMovil({ ...ok, telefonoPrefijo: '' }, BANCOS_SEMILLA);
    expect(e.telefonoNumero).toContain('prefijo');
  });
});

describe('formato', () => {
  it('arma el teléfono mientras se escribe', () => {
    expect(formatearTelefonoNumero('12')).toBe('12');
    expect(formatearTelefonoNumero('1234')).toBe('123-4');
    expect(formatearTelefonoNumero('1234567999')).toBe('123-4567');
  });
  it('limpia el documento según el tipo', () => {
    expect(normalizarDocumentoNumero('V', '12.345.678-9')).toBe('12345678');
    expect(normalizarDocumentoNumero('P', 'ab-123456')).toBe('AB123456');
  });
  it('muestra con puntos y comparte sin puntos', () => {
    expect(documentoParaMostrar('V', '12345678')).toBe('V-12.345.678');
    expect(documentoParaCompartir('V', '12345678')).toBe('V-12345678');
  });
});
