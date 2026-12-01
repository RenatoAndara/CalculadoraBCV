#!/usr/bin/env bash
# Ejecutar desde la raíz de tu clon de CalculadoraBCV, con este paquete en ./paquete-prs
set -euo pipefail
P="$(cd "$(dirname "$0")" && pwd)"
git checkout main && git pull

############ PR 1: CI en PRs + limpieza ############
git checkout -b fix/ci-en-prs-y-limpieza
sed -i '/branches: \[ "main", "master" \]/a\  pull_request:\n    branches: [ "main" ]' .github/workflows/build-apk.yml
git rm -r --cached -q --ignore-unmatch node_modules dist scripts/__pycache__
printf '\n# Python y salidas\n__pycache__/\n*.pyc\nsalida/\n' >> .gitignore
git add -A
git commit -m "fix(ci): correr pruebas y build en PRs; dejar de versionar dist, node_modules y .pyc"
git push -u origin HEAD
gh pr create --base main --title "CI en pull requests y limpieza de archivos versionados por error" --body "- build-apk.yml ahora corre también en PRs (el PR #6 llegó roto a main porque nada lo probó).
- Se dejan de versionar node_modules/.bin, dist/ y scripts/__pycache__/*.pyc; se amplía .gitignore."

############ PR 2: documentación ############
git checkout main && git checkout -b docs/readme-y-memoria-1.6
cp "$P/README.nuevo.md" README.md
python3 - <<'PY'
import re,pathlib
p=pathlib.Path("MEMORIA.md"); t=p.read_text(encoding="utf-8")
def rep(a,b):
    global t
    assert a in t, a[:50]
    t=t.replace(a,b)
rep("4. El archivo JSON resultante se distribuye a nivel global a través de la red de entrega de contenidos (**jsDelivr CDN**), la cual provee encabezados CORS automáticos, compresión Brotli y latencias inferiores a 50 ms.",
    "4. La app descarga el JSON desde `raw.githubusercontent.com` (copia renovada cada ~5 min, con parámetro anti-caché) y usa **jsDelivr CDN** solo como respaldo, porque jsDelivr puede conservar copias de una rama hasta ~12 h (ver VERSION.md, 1.5.0).")
rep("1. **Fuente 0 (BCV Directo Oficial):** JSON estático servido vía CDN desde el repositorio propio.",
    "1. **Fuente 0 (BCV Directo Oficial):** JSON estático del repositorio propio, vía `raw.githubusercontent.com` y, de respaldo, jsDelivr. Se descarta cualquier copia con datos más viejos que los guardados en el teléfono.")
rep("  lastChecked: number;\n}",
    "  lastChecked: number;\n  rates?: unknown;   // { current, next }: tasa vigente y del próximo día hábil\n  history?: unknown; // últimos 30 registros publicados\n}")
p.write_text(t,encoding="utf-8")
PY
git add -A && git commit -m "docs: README y MEMORIA al día con la v1.6 (fuentes, próximo día, historial, USDT, perfiles, APK)"
git push -u origin HEAD
gh pr create --base main --title "Documentación: README y MEMORIA al día" --body "Quita el botón Reset (eliminado en 1.4.0), pone el BCV directo como primera fuente, corrige dónde queda la APK (artefacto de Actions, no Releases) y documenta las funciones de 1.4–1.6."

############ PR 3: release 1.6.1 (fusionar DESPUÉS de los otros dos) ############
git checkout main && git checkout -b release/1.6.1
npm version 1.6.1 --no-git-tag-version
python3 - <<'PY'
import pathlib
p=pathlib.Path("VERSION.md"); t=p.read_text(encoding="utf-8")
entrada="""## [1.6.1] - 2026-12-01

### 🔧 Mantenimiento
- El build de la APK vuelve a compilar (la prueba de bancos ya no usa `node:fs`).
- El CI (pruebas + build) también corre en cada pull request.
- Se dejan de versionar `dist/`, `node_modules/` y archivos `.pyc`.
- README y MEMORIA actualizados.
- El actualizador de bancos muestra qué recibió cuando no encuentra el PDF del BCV.

---

"""
marca="## [1.6.0]"
assert marca in t
p.write_text(t.replace(marca,entrada+marca,1),encoding="utf-8")
PY
git add -A && git commit -m "release: v1.6.1"
git push -u origin HEAD
gh pr create --base main --title "Versión 1.6.1" --body "Sube la versión a 1.6.1. Al fusionar (después de los PRs de CI y docs), el push a main compila CalculadoraBCV-v1.6.1.apk en Actions."
echo "Listo: 3 PRs creados. Fusiona en orden: CI -> docs -> release."
