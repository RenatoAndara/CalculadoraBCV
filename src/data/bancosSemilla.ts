/**
 * Listado de respaldo de instituciones bancarias (BCV – Cámara de Compensación Electrónica).
 * Se usa mientras no haya una versión más nueva descargada (public/bancos.json, que se
 * actualiza cada semana). Los códigos son SIEMPRE texto: empiezan por 0.
 * Autor: Renato Andara (RA 2026)
 */
import type { Banco } from '../types/payment';

const b = (codigo: string, nombre: string, corto: string, activo = true, pagoMovil = true): Banco => ({
  codigo, nombre, corto, activo, pagoMovil,
});

export const BANCOS_SEMILLA: Banco[] = [
  b('0001', 'Banco Central de Venezuela', 'BCV', true, false),
  b('0102', 'Banco de Venezuela, S.A. Banco Universal', 'Banco de Venezuela'),
  b('0104', 'Banco Venezolano de Crédito, S.A. Banco Universal', 'Venezolano de Crédito'),
  b('0105', 'Banco Mercantil, C.A. Banco Universal', 'Mercantil'),
  b('0108', 'Banco Provincial, S.A. Banco Universal', 'BBVA Provincial'),
  b('0114', 'Banco del Caribe, C.A. Banco Universal', 'Bancaribe'),
  b('0115', 'Banco Exterior, C.A. Banco Universal', 'Banco Exterior'),
  b('0116', 'Banco Occidental de Descuento, Banco Universal, C.A.', 'BOD', false),
  b('0128', 'Banco Caroní, C.A. Banco Universal', 'Banco Caroní'),
  b('0134', 'Banesco Banco Universal, C.A.', 'Banesco'),
  b('0137', 'Banco Sofitasa Banco Universal, C.A.', 'Sofitasa'),
  b('0138', 'Banco Plaza, Banco Universal', 'Banco Plaza'),
  b('0146', 'Banco de la Gente Emprendedora, C.A.', 'Bangente'),
  b('0151', 'Banco Fondo Común, C.A. Banco Universal', 'BFC'),
  b('0156', '100% Banco, Banco Universal, C.A.', '100% Banco'),
  b('0157', 'DelSur, Banco Universal, C.A.', 'DelSur'),
  b('0163', 'Banco del Tesoro, C.A. Banco Universal', 'Banco del Tesoro'),
  b('0166', 'Banco Agrícola de Venezuela, C.A. Banco Universal', 'Banco Agrícola'),
  b('0168', 'Bancrecer, S.A. Banco Microfinanciero', 'Bancrecer'),
  b('0169', 'R4, Banco Microfinanciero, C.A.', 'R4'),
  b('0171', 'Banco Activo, C.A. Banco Universal', 'Banco Activo'),
  b('0172', 'Bancamiga Banco Universal, C.A.', 'Bancamiga'),
  b('0173', 'Banco Internacional de Desarrollo, C.A. Banco Universal', 'BID'),
  b('0174', 'Banplus Banco Universal, C.A.', 'Banplus'),
  b('0175', 'Banco Digital de los Trabajadores, Banco Universal, C.A.', 'BDT'),
  b('0176', 'Novo Banco, S.A. Sucursal Venezuela', 'Novo Banco', false),
  b('0177', 'Banco de la Fuerza Armada Nacional Bolivariana, B.U.', 'BANFANB'),
  b('0178', 'N58 Banco Digital, Banco Microfinanciero', 'N58 Banco Digital'),
  b('0190', 'Citibank N.A. Sucursal Venezuela', 'Citibank', false),
  b('0191', 'Banco Nacional de Crédito, C.A. Banco Universal', 'BNC'),
  b('0601', 'Instituto Municipal de Crédito Popular', 'IMCP'),
];
