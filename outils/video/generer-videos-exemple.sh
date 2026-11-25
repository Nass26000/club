#!/bin/sh
# Refabrique les vidéos d'exemple de tests/fixtures/ (macOS, outils Xcode en ligne de commande).
set -e
cd "$(dirname "$0")/../.."
BINAIRE="$(mktemp -t generer-videos)"
clang -fobjc-arc -O2 \
  -framework AVFoundation -framework CoreMedia -framework CoreVideo -framework Foundation \
  -o "$BINAIRE" outils/video/generer-videos-exemple.m
"$BINAIRE"
rm -f "$BINAIRE"
