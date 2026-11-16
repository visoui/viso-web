#!/usr/bin/env bash
# Builds the live demos: each demo's web bundle (WASM + WebGPU) goes to
# docs/public/demos/<id>/, and docs/public/demos/manifest.json lists the ids
# that built, which is what turns on the "Run live" buttons on the site.
#
#   scripts/build-demos.sh                 every app demo in demos.ts (not libraries)
#   scripts/build-demos.sh counter gallery only these ids
#
# VISO_DIR points at the Viso checkout (default: ../viso next to this repo).
# Needs the wasm32-unknown-unknown target and wasm-bindgen: `viso doctor web-gpu`.
set -euo pipefail

site="$(cd "$(dirname "$0")/.." && pwd)"
viso="$(cd "${VISO_DIR:-$site/../viso}" && pwd)"
out="$site/docs/public/demos"
data="$site/docs/.vitepress/theme/data/demos.ts"

# Respect a global CARGO_TARGET_DIR: ask cargo where the bundles land.
target_dir="$(cd "$viso" && cargo metadata --format-version 1 --no-deps |
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).target_directory))')"

# "<id> <package>" per demo, read from the site's own demo list.
list="$(node --input-type=module -e "
  const { demos } = await import(process.argv[1]);
  for (const d of demos) if (!d.docs) console.log(d.id + ' ' + d.package);
" "$data")"

want=" $* "
built=()
failed=()

while read -r id package; do
  [[ -z "$id" ]] && continue
  if [[ $# -gt 0 && "$want" != *" $id "* ]]; then continue; fi
  printf '\n\033[1;35m▸ %s\033[0m (%s)\n' "$id" "$package"
  if (cd "$viso" && cargo xtask bundle --target web -p "$package" --release); then
    rm -rf "${out:?}/$id"
    mkdir -p "$out/$id"
    cp -R "$target_dir/bundle/web/$package/." "$out/$id/"
    built+=("$id")
  else
    failed+=("$id")
  fi
done <<<"$list"

# Keep ids built earlier that this run did not touch.
node -e '
  const fs = require("fs");
  const [file, dir, ...ids] = process.argv.slice(1);
  let prev = [];
  try { prev = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const all = new Set([...prev, ...ids].filter((id) => fs.existsSync(`${dir}/${id}/index.html`)));
  fs.writeFileSync(file, JSON.stringify([...all].sort(), null, 2) + "\n");
' "$out/manifest.json" "$out" "${built[@]+"${built[@]}"}"

echo
echo "built:  ${built[*]:-none}"
[[ ${#failed[@]} -eq 0 ]] || { echo "failed: ${failed[*]}"; exit 1; }
