// Pruebas del almacén de perfiles de pago — Autor: Renato Andara
import { describe, it, expect } from 'vitest';
import type { PagoMovilDatos } from '../types/payment';
import { actualizarPerfil, buscarDuplicado, crearPerfil, eliminarPerfil, esPerfilValido } from './profiles';

const datos: PagoMovilDatos = {
  tipo: 'pago_movil', nombre: '  Pedro   Pérez ', telefonoPrefijo: '0414', telefonoNumero: '1234567',
  documentoTipo: 'V', documentoNumero: '12345678', bancoCodigo: '0134',
};

describe('crear, editar y borrar', () => {
  it('crea con id y marcas de tiempo, y limpia los espacios del nombre', () => {
    const l = crearPerfil([], datos, 1000, 'a');
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id: 'a', nombre: 'Pedro Pérez', creado: 1000, actualizado: 1000 });
  });
  it('al editar conserva el id y la fecha de creación', () => {
    const l = crearPerfil([], datos, 1000, 'a');
    const e = actualizarPerfil(l, 'a', { ...datos, bancoCodigo: '0102' }, 2000);
    expect(e[0]).toMatchObject({ id: 'a', bancoCodigo: '0102', creado: 1000, actualizado: 2000 });
  });
  it('borra solo el perfil indicado', () => {
    let l = crearPerfil([], datos, 1, 'a');
    l = crearPerfil(l, { ...datos, bancoCodigo: '0102' }, 2, 'b');
    expect(eliminarPerfil(l, 'a').map((p) => p.id)).toEqual(['b']);
    expect(eliminarPerfil(l, 'zzz')).toHaveLength(2);
  });
});

describe('duplicados', () => {
  it('detecta mismo banco, teléfono y documento, salvo el propio perfil al editar', () => {
    const l = crearPerfil([], datos, 1, 'a');
    expect(buscarDuplicado(l, datos)?.id).toBe('a');
    expect(buscarDuplicado(l, datos, 'a')).toBeUndefined();
    expect(buscarDuplicado(l, { ...datos, bancoCodigo: '0102' })).toBeUndefined();
  });
});

describe('esPerfilValido', () => {
  it('descarta registros dañados', () => {
    const bueno = crearPerfil([], datos, 1, 'a')[0];
    expect(esPerfilValido(bueno)).toBe(true);
    expect(esPerfilValido({ ...bueno, telefonoNumero: '12' })).toBe(false);
    expect(esPerfilValido({ ...bueno, tipo: 'otro' })).toBe(false);
    expect(esPerfilValido({ ...bueno, bancoCodigo: 134 })).toBe(false);
    expect(esPerfilValido(null)).toBe(false);
  });
});
