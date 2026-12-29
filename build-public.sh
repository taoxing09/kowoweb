#!/usr/bin/env bash
set -euo pipefail

source_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
output_dir="${1:-$source_dir/_site}"
mkdir -p -- "$output_dir"
output_dir="$(cd -- "$output_dir" && pwd -P)"

if [[ -n "$(find "$output_dir" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
  printf 'Le dossier de publication doit être vide : %s\n' "$output_dir" >&2
  exit 1
fi

cd "$source_dir"
mkdir -p "$output_dir/.well-known"
cp .well-known/apple-app-site-association .well-known/assetlinks.json "$output_dir/.well-known/"
cp CNAME apple-app-site-association favicon.ico robots.txt sitemap.xml "$output_dir/"
touch "$output_dir/.nojekyll"
find . -maxdepth 1 -type f -name '*.html' -exec cp -t "$output_dir/" {} +
find assets design-system docs en invite legal partners pitch platform resources trust trust-center \
  -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.jpg' \
             -o -name '*.jpeg' -o -name '*.png' -o -name '*.webp' -o -name '*.woff2' -o -name '*.woff' -o -name 'Jost-OFL.txt' \) \
  -exec cp --parents -t "$output_dir/" {} +

if [[ -n "${KOWO_NDA_ENDPOINT:-}" ]]; then
  if [[ ! "$KOWO_NDA_ENDPOINT" =~ ^https://[a-z0-9-]+\.supabase\.co/functions/v1/kowo-nda$ ]]; then
    printf 'URL de fonction NDA invalide.\n' >&2
    exit 1
  fi
  printf 'window.KOWO_NDA_ENDPOINT = "%s";\n' "$KOWO_NDA_ENDPOINT" > "$output_dir/assets/nda-config.js"
fi
python3 "$source_dir/scripts/compact_public.py" "$output_dir"

# Independent fallback for devices that already cached the old /invite/* association.
mkdir -p "$output_dir/join"
cp "$output_dir/invite/index.html" "$output_dir/join/index.html"
