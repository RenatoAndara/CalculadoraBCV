/**
 * Listado de bancos de Venezuela (código + nombre) para los perfiles de Pago Móvil.
 * Autor: Renato Andara (RA 2026)
 *
 * Fuente de verdad: Banco Central de Venezuela (Cámara de Compensación Electrónica).
 * Un GitHub Action semanal (scripts/update_bancos.py) mantiene public/bancos.json.
 * La app lo descarga como mucho una vez por semana, solo cuando se abre la pantalla de
 * perfiles, lo guarda en el teléfono y, sin conexión, usa la copia guardada o el
 * listado de respaldo incluido en la app.
 */
import type { Banco } from '../types/payment';
import { BANCOS_SEMILLA } from '../data/bancosSemilla';

const CLAVE = 'bcv_bancos_v1';
export const MAX_EDAD_MS = 7 * 24 * 60 * 60 * 1000;
/** Un listado con menos instituciones que esto se considera dañado y se descarta. */
const MIN_BANCOS = 20;

interface BancosGuardados {
  /** Momento (ms) de la última descarga exitosa */
  consultado: number;
  bancos: Banco[];
}

/** Valida y normaliza el JSON publicado ({ bancos: [...] }). Devuelve null si no es confiable. */
export function normalizarBancos(data: unknown): Banco[] | null {
  const lista = (data as { bancos?: unknown } | null)?.bancos;
  if (!Array.isArray(lista)) return null;
  const porCodigo = new Map<string, Banco>();
  for (const item of lista) {
    const x = item as Partial<Banco> | null;
    if (!x || typeof x.codigo !== 'string' || !/^\d{4}$/.test(x.codigo)) continue;
    if (typeof x.nombre !== 'string' || !x.nombre.trim()) continue;
    porCodigo.set(x.codigo, {
      codigo: x.codigo,
      nombre: x.nombre.trim(),
      corto: typeof x.corto === 'string' && x.corto.trim() ? x.corto.trim() : x.nombre.trim(),
      activo: x.activo !== false,
      pagoMovil: typeof x.pagoMovil === 'boolean' ? x.pagoMovil : x.codigo !== '0001',
    });
  }
  return porCodigo.size >= MIN_BANCOS ? [...porCodigo.values()] : null;
}

function leerGuardados(): BancosGuardados | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    const bancos = normalizarBancos(d);
    if (bancos && typeof d.consultado === 'number') return { consultado: d.consultado, bancos };
  } catch {
    /* sin datos guardados */
  }
  return null;
}

/** Bancos disponibles ahora: copia descargada si existe; si no, el listado de respaldo. */
export function leerBancos(): Banco[] {
  return leerGuardados()?.bancos ?? BANCOS_SEMILLA;
}

export function bancosVencidos(ahora = Date.now()): boolean {
  const g = leerGuardados();
  return !g || ahora - g.consultado > MAX_EDAD_MS;
}

/** Descarga el listado (raw de GitHub y, de respaldo, jsDelivr). Devuelve null si no pudo. */
export async function refrescarBancos(): Promise<Banco[] | null> {
  const t = Date.now();
  const endpoints = [
    `https://raw.githubusercontent.com/RenatoAndara/CalculadoraBCV/main/public/bancos.json?t=${t}`,
    'https://cdn.jsdelivr.net/gh/RenatoAndara/CalculadoraBCV@main/public/bancos.json',
  ];
  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
      clearTimeout(timer);
      if (!res.ok) continue;
      const bancos = normalizarBancos(await res.json());
      if (!bancos) continue;
      try {
        localStorage.setItem(CLAVE, JSON.stringify({ consultado: Date.now(), bancos }));
      } catch {
        /* sin almacenamiento disponible */
      }
      return bancos;
    } catch {
      /* se prueba el siguiente origen */
    }
  }
  return null;
}

/** Descarga solo si la copia guardada tiene más de una semana (o no existe). */
export async function refrescarBancosSiVencido(): Promise<Banco[] | null> {
  if (!bancosVencidos() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  return refrescarBancos();
}

/** Bancos que se ofrecen al crear un perfil de Pago Móvil, ordenados por código. */
export function bancosParaPagoMovil(bancos: Banco[]): Banco[] {
  return bancos.filter((b) => b.activo && b.pagoMovil).sort((a, b) => a.codigo.localeCompare(b.codigo));
}

export function buscarBanco(bancos: Banco[], codigo: string): Banco | undefined {
  return bancos.find((b) => b.codigo === codigo);
}

/** '0134 - Banesco' (o el código solo, si ya no figura en el listado). */
export function etiquetaBanco(bancos: Banco[], codigo: string): string {
  const banco = buscarBanco(bancos, codigo);
  return banco ? `${banco.codigo} - ${banco.corto}` : `${codigo} - (banco no listado)`;
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filtra por código o por nombre (sin distinguir mayúsculas ni tildes). */
export function filtrarBancos(bancos: Banco[], texto: string): Banco[] {
  const q = sinTildes(texto.trim());
  if (!q) return bancos;
  return bancos.filter((b) => b.codigo.includes(q) || sinTildes(b.corto).includes(q) || sinTildes(b.nombre).includes(q));
}
