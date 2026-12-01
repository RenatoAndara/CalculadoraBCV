// Pruebas del listado de bancos — Autor: Renato Andara
import { describe, it, expect } from 'vitest';
import bancosCrudo from '../../public/bancos.json?raw';
import { BANCOS_SEMILLA } from '../data/bancosSemilla';
import { bancosParaPagoMovil, etiquetaBanco, filtrarBancos, normalizarBancos } from './bancos';

describe('listado de respaldo', () => {
  it('guarda los códigos como texto de 4 dígitos y sin repetir', () => {
    const codigos = BANCOS_SEMILLA.map((b) => b.codigo);
    expect(codigos.every((c) => /^\d{4}$/.test(c))).toBe(true);
    expect(new Set(codigos).size).toBe(codigos.length);
  });
  it('public/bancos.json es válido y compatible con el listado de respaldo', () => {
    const json = JSON.parse(bancosCrudo);
    const publicados = normalizarBancos(json);
    expect(publicados).not.toBeNull();
    if (!publicados) return;
    const codigosPublicados = new Set(publicados.map((b) => b.codigo));
    // El actualizador del BCV nunca elimina bancos (solo actualiza nombres o marca activo=false)
    for (const semilla of BANCOS_SEMILLA) {
      expect(codigosPublicados.has(semilla.codigo)).toBe(true);
    }
    const ofrecidos = bancosParaPagoMovil(publicados).map((b) => b.codigo);
    expect(ofrecidos).toContain('0102');
    expect(ofrecidos).toContain('0105');
    expect(ofrecidos).toContain('0134');
    expect(ofrecidos).not.toContain('0001');
  });
  it('marca como inactivos los bancos liquidados y no ofrece el BCV en Pago Móvil', () => {
    const ofrecidos = bancosParaPagoMovil(BANCOS_SEMILLA).map((b) => b.codigo);
    expect(ofrecidos).not.toContain('0116');
    expect(ofrecidos).not.toContain('0190');
    expect(ofrecidos).not.toContain('0176');
    expect(ofrecidos).not.toContain('0001');
    expect(ofrecidos).toContain('0134');
    expect(ofrecidos).toEqual([...ofrecidos].sort());
  });
});

describe('normalizarBancos', () => {
  it('rechaza un listado dañado o demasiado corto', () => {
    expect(normalizarBancos(null)).toBeNull();
    expect(normalizarBancos({ bancos: 'x' })).toBeNull();
    expect(normalizarBancos({ bancos: [{ codigo: '0102', nombre: 'BDV' }] })).toBeNull();
  });
  it('descarta registros con código numérico o sin nombre', () => {
    const lista = [
      ...BANCOS_SEMILLA,
      { codigo: 108, nombre: 'mal tipado' },
      { codigo: '0999', nombre: '  ' },
      { codigo: '12', nombre: 'corto' },
    ];
    expect(normalizarBancos({ bancos: lista })).toHaveLength(BANCOS_SEMILLA.length);
  });
});

describe('etiquetas y búsqueda', () => {
  it('muestra código - nombre corto', () => {
    expect(etiquetaBanco(BANCOS_SEMILLA, '0134')).toBe('0134 - Banesco');
    expect(etiquetaBanco(BANCOS_SEMILLA, '9999')).toContain('no listado');
  });
  it('filtra por código o nombre sin distinguir tildes ni mayúsculas', () => {
    expect(filtrarBancos(BANCOS_SEMILLA, '0134').map((b) => b.codigo)).toEqual(['0134']);
    expect(filtrarBancos(BANCOS_SEMILLA, 'agricola').map((b) => b.codigo)).toContain('0166');
    expect(filtrarBancos(BANCOS_SEMILLA, 'BANESCO')).toHaveLength(1);
    expect(filtrarBancos(BANCOS_SEMILLA, '')).toHaveLength(BANCOS_SEMILLA.length);
  });
});
