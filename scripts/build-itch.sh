#!/bin/sh
# Gera cilada-game-itch.zip, pronto para subir no itch.io como projeto HTML.
#
#   npm run build:itch
#
# O itch.io exige index.html na RAIZ do zip, caminhos relativos e nomes em
# minusculas coerentes com o disco. O build usa --mode itch (base "./") e
# sai em dist-itch/. O zip e refeito do zero: `zip` sobre um arquivo
# existente apenas atualiza, e deixaria para tras assets de builds antigos.

set -eu

cd "$(dirname "$0")/.."

npx tsc --noEmit
npx vite build --mode itch

rm -f cilada-game-itch.zip
(cd dist-itch && zip -r -X ../cilada-game-itch.zip . > /dev/null)

echo "cilada-game-itch.zip: $(du -h cilada-game-itch.zip | cut -f1), $(unzip -Z1 cilada-game-itch.zip | wc -l) arquivos"
