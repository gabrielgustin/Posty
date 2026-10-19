#!/usr/bin/env bash
# Verificación completa con salida corta: lint, tipos, pruebas y build. Solo muestra lo que falla.
# Uso: pnpm verificar            (todo)
#      pnpm verificar rapido     (sin build)
cd "$(dirname "$0")/.." || exit 1
fallo=0
paso() { # nombre, comando...
  local nombre="$1"; shift
  local salida; salida=$("$@" 2>&1); local codigo=$?
  if [ $codigo -eq 0 ]; then echo "OK   $nombre"; else echo "FALLA $nombre"; echo "$salida" | grep -vE '^\s*$' | head -25; fallo=1; fi
}
paso "lint" npx eslint --quiet
paso "tipos" npx tsc --noEmit
salida=$(npx vitest run --reporter=dot 2>&1); codigo=$?
resumen=$(echo "$salida" | grep -E "Test Files|Tests " | tr -s ' ' | tr '\n' ' ')
if [ $codigo -eq 0 ]; then echo "OK   pruebas  $resumen"; else echo "FALLA pruebas  $resumen"; echo "$salida" | grep -E "FAIL|Error|expected" | head -15; fallo=1; fi
if [ "$1" != "rapido" ]; then
  salida=$(npx next build 2>&1); codigo=$?
  if [ $codigo -eq 0 ]; then echo "OK   build"; else echo "FALLA build"; echo "$salida" | grep -iE "error|failed|Type error" | head -15; fallo=1; fi
fi
exit $fallo
