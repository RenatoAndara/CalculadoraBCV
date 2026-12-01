#!/usr/bin/env python3
"""
Actualiza public/bancos.json con las instituciones bancarias participantes en la
Cámara de Compensación Electrónica, según el listado oficial (PDF) del BCV.
Autor: Renato Andara (RA 2026)

Fuente principal: PDF oficial del BCV. Respaldo: gist de arodu (CSV mantenido a mano), que solo
AGREGA bancos nuevos: como puede estar incompleto, nunca desactiva nada.

Uso en GitHub Actions (semanal):  python scripts/update_bancos.py
Pruebas manuales sin red:         python scripts/update_bancos.py --pdf listado.pdf --dry-run
                                  python scripts/update_bancos.py --texto listado.txt --dry-run

Reglas de seguridad (para no dañar la app con un PDF que cambió de formato):
  - Un banco NUNCA se borra: si ya no figura en el BCV pasa a activo=false (los perfiles
    guardados por los usuarios siguen mostrando su nombre).
  - Se conservan el nombre corto y la marca pagoMovil que ya tenía cada banco.
  - Si el resultado se ve raro (muy pocos bancos, faltan bancos clave o se desactivarían
    muchos de golpe) el script falla SIN escribir nada, y el archivo anterior queda intacto.
Requiere `pdftotext` (paquete poppler-utils) solo para leer el PDF; sin otras dependencias.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import ssl
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlparse

PAGINA_BCV = (
    "https://bcv.org.ve/instituciones-bancarias-participantes-en-la-camara-de-compensacion-electronica"
)
RUTA_JSON = Path(__file__).resolve().parent.parent / "public" / "bancos.json"

MIN_BANCOS = 20
BANCOS_CLAVE = {"0102", "0105", "0134"}  # Venezuela, Mercantil, Banesco: siempre deben aparecer
MAX_DESACTIVADOS = 5  # más bajas que esto de una sola vez = el PDF se leyó mal


class ErrorBancos(Exception):
    """El listado no es confiable; no se escribe nada."""


def descargar(url: str, timeout: int = 30) -> bytes:
    # El sitio del BCV suele traer una cadena de certificados incompleta (igual que en update_bcv_rates.py)
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/pdf,*/*;q=0.8",
        },
    )
    with urllib.request.urlopen(req, context=ctx, timeout=timeout) as r:
        return r.read()


def encontrar_pdfs(html: str, base: str = PAGINA_BCV) -> list[str]:
    """URLs candidatas al PDF del listado (href, src o data), las que más lo describen primero."""
    enlaces = re.findall(
        r'(?:href|src|data)\s*=\s*["\']([^"\']*?(?:\.pdf|/system/files/)[^"\']*)["\']', html, re.IGNORECASE
    )
    if not enlaces:
        resumen = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))[:300]
        raise ErrorBancos(
            f"No se encontró ningún enlace a PDF en la página del BCV ({len(html)} caracteres recibidos). "
            f"Inicio del texto: {resumen!r}"
        )
    clave = re.compile(r"camara|compensa|institucion|bancari|banco|cce", re.IGNORECASE)
    urls = []
    for e in enlaces:
        u = urljoin(base, e.replace("&amp;", "&"))
        # El BCV muestra el PDF dentro del visor pdf.js: viewer.html?file=<url del PDF>
        objetivo = parse_qs(urlparse(u).query).get("file")
        if objetivo:
            urls.append(urljoin(base, objetivo[0]))
        urls.append(u)
    unicas = list(dict.fromkeys(urls))
    return sorted(unicas, key=lambda u: 0 if clave.search(u) else 1)


def encontrar_pdf(html: str, base: str = PAGINA_BCV) -> str:
    return encontrar_pdfs(html, base)[0]


def descargar_pdf_con_listado(html: str) -> str:
    """Prueba cada enlace candidato hasta hallar un PDF real que contenga códigos de banco."""
    motivos = []
    for url in encontrar_pdfs(html)[:10]:
        try:
            datos = descargar(url)
        except Exception as e:
            motivos.append(f"{url}: no se pudo descargar ({e})")
            continue
        if not datos.startswith(b"%PDF"):
            motivos.append(f"{url}: no es un PDF (empieza con {datos[:40]!r})")
            continue
        try:
            texto = pdf_a_texto(datos)
        except ErrorBancos as e:
            motivos.append(f"{url}: {e}")
            continue
        if len(parsear_bancos(texto)) >= MIN_BANCOS:
            print(f"PDF oficial: {url}")
            return texto
        motivos.append(f"{url}: es un PDF pero no trae la tabla de bancos")
    raise ErrorBancos("Ningún enlace dio el listado de bancos:\n  " + "\n  ".join(motivos))


# ---------- Respaldo: gist de arodu ----------
GIST_RESPALDO = "https://api.github.com/gists/af242b5e3d7fc4e4fb2710c76ec41fae"


def parsear_csv_respaldo(texto: str) -> dict[str, str]:
    """{codigo: nombre} desde un CSV 'código,nombre'; ignora encabezados y filas raras."""
    bancos: dict[str, str] = {}
    for fila in csv.reader(io.StringIO(texto)):
        celdas = [c.strip() for c in fila]
        if len(celdas) >= 2 and re.fullmatch(r"0\d{3}", celdas[0]) and celdas[1]:
            nombre = celdas[1].title() if celdas[1].isupper() else celdas[1]
            bancos.setdefault(celdas[0], re.sub(r"\s+", " ", nombre))
    return bancos


def leer_respaldo() -> dict[str, str]:
    datos = json.loads(descargar(GIST_RESPALDO).decode("utf-8"))
    for nombre, f in datos.get("files", {}).items():
        if nombre.lower().endswith(".csv"):
            return parsear_csv_respaldo(f.get("content", ""))
    raise ErrorBancos("El gist de respaldo no trae ningún archivo .csv.")


def pdf_a_texto(pdf: bytes) -> str:
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        f.write(pdf)
        ruta = f.name
    try:
        r = subprocess.run(
            ["pdftotext", "-layout", ruta, "-"], capture_output=True, check=True, timeout=60
        )
        return r.stdout.decode("utf-8", errors="ignore")
    except FileNotFoundError as e:
        raise ErrorBancos("Falta pdftotext (instala poppler-utils).") from e
    except subprocess.CalledProcessError as e:
        raise ErrorBancos(f"pdftotext falló: {e.stderr.decode(errors='ignore')[:200]}") from e
    finally:
        os.unlink(ruta)


# Línea tipo "0134   Banesco Banco Universal, C.A." (opcionalmente con un número de orden delante)
_LINEA = re.compile(r"^\s*(?:\d{1,2}[.)]?\s+)?(0\d{3})\s+(\S.*?)\s*$")


def parsear_bancos(texto: str) -> dict[str, str]:
    """{codigo: nombre oficial}. Si hay columnas extra a la derecha, se descartan (3+ espacios)."""
    bancos: dict[str, str] = {}
    for linea in texto.splitlines():
        m = _LINEA.match(linea)
        if not m:
            continue
        nombre = re.split(r"\s{3,}", m.group(2))[0].strip(" ;:-,\t")  # sin quitar el punto de "C.A."
        nombre = re.sub(r"\s+", " ", nombre)
        if len(nombre) >= 3 and re.search(r"[A-Za-zÁÉÍÓÚáéíóúÑñ]", nombre):
            bancos.setdefault(m.group(1), nombre)
    return bancos


_SUFIJOS = re.compile(
    r"(,?\s*(C\.A\.|S\.A\.|B\.U\.|S\.A\.C\.A\.)|,?\s*Banco Universal|,?\s*Banco Microfinanciero|,?\s*Sucursal Venezuela)",
    re.IGNORECASE,
)


def nombre_corto(nombre: str) -> str:
    """Nombre habitual aproximado para bancos nuevos (se puede afinar a mano en el JSON)."""
    corto = _SUFIJOS.sub("", nombre)
    corto = re.sub(r"\s+", " ", corto).strip(" ,.")
    return corto or nombre


def fusionar(existentes: list[dict], oficial: dict[str, str], desactivar: bool = True) -> list[dict]:
    """Aplica el listado sobre el existente sin borrar nada. Con desactivar=False (respaldo) solo agrega."""
    por_codigo = {b["codigo"]: dict(b) for b in existentes}
    for codigo, nombre in oficial.items():
        if codigo in por_codigo:
            if desactivar:  # el respaldo no pisa nombres oficiales ni reactiva bancos
                b = por_codigo[codigo]
                b["nombre"] = nombre
                b["activo"] = True
        else:
            por_codigo[codigo] = {
                "codigo": codigo,
                "nombre": nombre,
                "corto": nombre_corto(nombre),
                "activo": True,
                "pagoMovil": codigo != "0001",
            }
    if desactivar:
        for codigo, b in por_codigo.items():
            if codigo not in oficial:
                b["activo"] = False
    return [
        {k: b[k] for k in ("codigo", "nombre", "corto", "activo", "pagoMovil")}
        for _, b in sorted(por_codigo.items())
    ]


def validar(existentes: list[dict], oficial: dict[str, str], resultado: list[dict]) -> None:
    if len(oficial) < MIN_BANCOS:
        raise ErrorBancos(f"Solo se leyeron {len(oficial)} bancos (mínimo {MIN_BANCOS}): ¿cambió el formato del PDF?")
    faltan = BANCOS_CLAVE - set(oficial)
    if faltan:
        raise ErrorBancos(f"Faltan bancos que siempre deben estar: {sorted(faltan)}.")
    antes = {b["codigo"] for b in existentes if b.get("activo")}
    ahora = {b["codigo"] for b in resultado if b["activo"]}
    bajas = antes - ahora
    if len(bajas) > MAX_DESACTIVADOS:
        raise ErrorBancos(f"Se desactivarían {len(bajas)} bancos de golpe ({sorted(bajas)}): se descarta por seguridad.")


def hoy_caracas() -> str:
    return (datetime.now(timezone.utc) - timedelta(hours=4)).strftime("%Y-%m-%d")


def actualizar(texto: str, ruta_json: Path = RUTA_JSON, dry_run: bool = False, respaldo: dict[str, str] | None = None) -> bool:
    """Devuelve True si el listado cambió (y se escribió, salvo dry_run)."""
    actual = json.loads(ruta_json.read_text(encoding="utf-8"))
    existentes = actual["bancos"]
    oficial = respaldo if respaldo is not None else parsear_bancos(texto)
    resultado = fusionar(existentes, oficial, desactivar=respaldo is None)
    validar(existentes, oficial, resultado)

    if resultado == existentes:
        print(f"Sin cambios ({len(oficial)} bancos leídos del BCV).")
        return False

    codigos_a = {b["codigo"] for b in existentes}
    for b in resultado:
        if b["codigo"] not in codigos_a:
            print(f"  + nuevo: {b['codigo']} {b['nombre']}")
    previos = {b["codigo"]: b for b in existentes}
    for b in resultado:
        p = previos.get(b["codigo"])
        if p and p["activo"] != b["activo"]:
            print(f"  ~ {b['codigo']} {b['corto']}: activo {p['activo']} -> {b['activo']}")
        elif p and p["nombre"] != b["nombre"]:
            print(f"  ~ {b['codigo']} nombre oficial: {p['nombre']!r} -> {b['nombre']!r}")

    if not dry_run:
        actual["bancos"] = resultado
        actual["actualizado"] = hoy_caracas()
        ruta_json.write_text(json.dumps(actual, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pdf", help="usar este PDF local en vez de descargarlo")
    ap.add_argument("--texto", help="usar este texto ya extraído (pruebas)")
    ap.add_argument("--dry-run", action="store_true", help="mostrar los cambios sin escribir el archivo")
    args = ap.parse_args()

    try:
        if args.texto:
            cambio = actualizar(Path(args.texto).read_text(encoding="utf-8"), dry_run=args.dry_run)
        else:
            try:
                if args.pdf:
                    texto = pdf_a_texto(Path(args.pdf).read_bytes())
                else:
                    texto = descargar_pdf_con_listado(descargar(PAGINA_BCV).decode("utf-8", errors="ignore"))
                cambio = actualizar(texto, dry_run=args.dry_run)
            except Exception as e_bcv:
                print(f"::warning::No se pudo leer el listado del BCV ({e_bcv}). Se usa el respaldo (gist de arodu): solo agrega bancos nuevos.")
                cambio = actualizar("", dry_run=args.dry_run, respaldo=leer_respaldo())
    except ErrorBancos as e:
        print(f"::error::{e}", file=sys.stderr)
        print(f"No se modificó public/bancos.json. Motivo: {e}", file=sys.stderr)
        return 1
    except Exception as e:  # red caída, certificado, etc.
        print(f"::error::No se pudo actualizar el listado de bancos: {e}", file=sys.stderr)
        return 1

    salida = os.environ.get("GITHUB_OUTPUT")
    if salida:
        with open(salida, "a", encoding="utf-8") as f:
            f.write(f"cambio={'true' if cambio else 'false'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
