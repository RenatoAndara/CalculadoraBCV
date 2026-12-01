/**
 * Perfiles de pago (v1.6.0). Autor: Renato Andara (RA 2026)
 *
 * Los perfiles viven solo en el teléfono (localStorage). El modelo es una unión
 * discriminada por `tipo`: hoy solo existe Pago Móvil, pero Binance y
 * transferencia bancaria se agregan sumando una interfaz a `PaymentProfile`
 * y un caso en `TIPOS_PERFIL`, sin tocar los perfiles ya guardados.
 */

/** Tipos de perfil existentes o previstos. */
export type PaymentProfileType = 'pago_movil' | 'binance' | 'transferencia';

/** Letra del documento de identidad (cédula, pasaporte, RIF). */
export type DocumentoTipo = 'V' | 'E' | 'P' | 'J' | 'G';

interface PerfilBase {
  id: string;
  tipo: PaymentProfileType;
  /** Marcas de tiempo (ms) */
  creado: number;
  actualizado: number;
}

export interface PagoMovilProfile extends PerfilBase {
  tipo: 'pago_movil';
  /** Titular de la cuenta */
  nombre: string;
  /** Prefijo móvil, p. ej. '0414' */
  telefonoPrefijo: string;
  /** 7 dígitos, sin prefijo ni guion */
  telefonoNumero: string;
  documentoTipo: DocumentoTipo;
  /** Solo dígitos (alfanumérico si es pasaporte) */
  documentoNumero: string;
  /** Código de 4 dígitos como texto: '0134', nunca número (conserva el cero) */
  bancoCodigo: string;
}

/** Cuando existan Binance o transferencia se suman aquí: `PagoMovilProfile | BinanceProfile | …` */
export type PaymentProfile = PagoMovilProfile;

/** Datos que captura el formulario de Pago Móvil (sin id ni marcas de tiempo). */
export type PagoMovilDatos = Omit<PagoMovilProfile, 'id' | 'creado' | 'actualizado'>;

/** Institución bancaria del listado oficial del BCV (Cámara de Compensación Electrónica). */
export interface Banco {
  /** '0102', siempre texto */
  codigo: string;
  /** Nombre oficial según el BCV */
  nombre: string;
  /** Nombre habitual, para mostrar en listas */
  corto: string;
  /** false = liquidado o fuera de compensación; se conserva para perfiles antiguos */
  activo: boolean;
  /** false = no se ofrece en Pago Móvil (p. ej. el propio BCV) */
  pagoMovil: boolean;
}
