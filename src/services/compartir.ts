/**
 * Compartir texto: hoja nativa de Android (WhatsApp, SMS, Telegram, correo, "Copiar"…),
 * Web Share en navegadores que lo tengan y, como último recurso, el portapapeles.
 * Autor: Renato Andara (RA 2026)
 *
 * En Android usa el plugin propio "Compartir" (android/.../CompartirPlugin.java), que abre
 * el selector de aplicaciones del sistema. No requiere paquetes npm adicionales.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface CompartirPlugin {
  compartir(opciones: { texto: string; titulo?: string }): Promise<void>;
}

const CompartirNativo = registerPlugin<CompartirPlugin>('Compartir');

/**
 * compartido: se abrió la hoja de compartir · copiado: quedó en el portapapeles
 * cancelado: el usuario cerró la hoja del navegador · error: no se pudo hacer nada
 */
export type ResultadoCompartir = 'compartido' | 'copiado' | 'cancelado' | 'error';

/** Copia al portapapeles (con respaldo para WebViews sin la API moderna). */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* se prueba el método antiguo */
  }
  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export async function compartirTexto(texto: string, titulo = 'Compartir'): Promise<ResultadoCompartir> {
  if (Capacitor.isNativePlatform()) {
    try {
      await CompartirNativo.compartir({ texto, titulo });
      return 'compartido';
    } catch {
      /* si el plugin falla se prueba Web Share y luego el portapapeles */
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: titulo, text: texto });
      return 'compartido';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelado';
    }
  }

  return (await copiarTexto(texto)) ? 'copiado' : 'error';
}
