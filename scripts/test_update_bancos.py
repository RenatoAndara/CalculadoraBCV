"""Pruebas de scripts/update_bancos.py (sin red). Ejecutar: python -m unittest scripts/test_update_bancos.py"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import update_bancos as u  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
ACTUAL = json.loads((RAIZ / "public" / "bancos.json").read_text(encoding="utf-8"))["bancos"]


def texto_oficial(extra="", omitir=()):
    """Simula el PDF del BCV con los bancos vigentes, en formato de columnas de pdftotext -layout."""
    lineas = ["INSTITUCIONES BANCARIAS PARTICIPANTES EN LA CÁMARA DE COMPENSACIÓN ELECTRÓNICA", "Código   Institución", ""]
    n = 0
    for b in ACTUAL:
        if b["activo"] and b["codigo"] not in omitir:
            n += 1
            lineas.append(f"{n:>3}   {b['codigo']}    {b['nombre']}          Banca")
    lineas += [extra, "", "Página 1 de 1"]
    return "\n".join(lineas)


class PruebasParseo(unittest.TestCase):
    def test_lee_codigo_como_texto_y_nombre_sin_columnas_extra(self):
        b = u.parsear_bancos(texto_oficial())
        self.assertEqual(b["0134"], "Banesco Banco Universal, C.A.")
        self.assertTrue(all(len(c) == 4 and c.startswith("0") for c in b))
        self.assertFalse(any(v.endswith(" Banca") for v in b.values()))  # la columna extra se descarta

    def test_ignora_encabezados_y_pies(self):
        b = u.parsear_bancos(texto_oficial())
        self.assertEqual(len(b), sum(1 for x in ACTUAL if x["activo"]))

    def test_nombre_corto_de_banco_nuevo(self):
        self.assertEqual(u.nombre_corto("Banco Nuevo Ejemplo, C.A. Banco Universal"), "Banco Nuevo Ejemplo")


class PruebasActualizar(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp()) / "bancos.json"
        self.tmp.write_text((RAIZ / "public" / "bancos.json").read_text(encoding="utf-8"), encoding="utf-8")

    def leer(self):
        return json.loads(self.tmp.read_text(encoding="utf-8"))["bancos"]

    def test_sin_cambios_no_toca_el_archivo(self):
        antes = self.tmp.read_text(encoding="utf-8")
        self.assertFalse(u.actualizar(texto_oficial(), self.tmp))
        self.assertEqual(self.tmp.read_text(encoding="utf-8"), antes)

    def test_banco_nuevo_se_agrega_activo_y_con_pago_movil(self):
        self.assertTrue(u.actualizar(texto_oficial("  99   0199    Banco Prueba Nuevo, C.A. Banco Universal"), self.tmp))
        nuevo = next(b for b in self.leer() if b["codigo"] == "0199")
        self.assertEqual((nuevo["corto"], nuevo["activo"], nuevo["pagoMovil"]), ("Banco Prueba Nuevo", True, True))

    def test_banco_que_sale_del_listado_se_desactiva_no_se_borra(self):
        self.assertTrue(u.actualizar(texto_oficial(omitir={"0138"}), self.tmp))
        plaza = next(b for b in self.leer() if b["codigo"] == "0138")
        self.assertFalse(plaza["activo"])
        self.assertEqual(plaza["corto"], "Banco Plaza")

    def test_conserva_nombre_corto_y_marca_pago_movil(self):
        u.actualizar(texto_oficial("  99   0199    Banco Prueba Nuevo, C.A."), self.tmp)
        b = {x["codigo"]: x for x in self.leer()}
        self.assertEqual(b["0134"]["corto"], "Banesco")
        self.assertFalse(b["0001"]["pagoMovil"])

    def test_pdf_ilegible_no_escribe_nada(self):
        antes = self.tmp.read_text(encoding="utf-8")
        with self.assertRaises(u.ErrorBancos):
            u.actualizar("texto cualquiera sin tabla", self.tmp)
        self.assertEqual(self.tmp.read_text(encoding="utf-8"), antes)

    def test_bajas_masivas_se_rechazan(self):
        omitidos = {"0104", "0105x", "0108", "0114", "0115", "0128", "0137"}
        with self.assertRaises(u.ErrorBancos):
            u.actualizar(texto_oficial(omitir=omitidos), self.tmp)

    def test_faltan_bancos_clave(self):
        with self.assertRaises(u.ErrorBancos):
            u.actualizar(texto_oficial(omitir={"0134"}), self.tmp)

    def test_encuentra_el_pdf_en_la_pagina(self):
        html = '<a href="/sites/default/files/Instituciones_Camara_Compensacion.pdf">PDF</a><a href="/otro.pdf">x</a>'
        self.assertEqual(
            u.encontrar_pdf(html),
            "https://bcv.org.ve/sites/default/files/Instituciones_Camara_Compensacion.pdf",
        )


if __name__ == "__main__":
    unittest.main()
