#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROJ="$ROOT/sump-7"
DIST="$PROJ/dist"
VERSION="1.0.0"
SRC_WORLD="$ROOT/bds/worlds/Sump 7"
STAGE="$PROJ/.stage"
WORLD_NAME="第七排水槽 — SUMP 7"

rm -rf "$STAGE" "$DIST"
mkdir -p "$STAGE/world/behavior_packs" "$STAGE/world/resource_packs" "$DIST"

# Build shared kits.
for kit in horror-kit escape-kit; do
  if [ -d "$ROOT/$kit/node_modules" ]; then
    (cd "$ROOT/$kit" && npm run build >/dev/null)
  fi
done

# Copy world database and files.
cp -a "$SRC_WORLD/." "$STAGE/world/"
rm -rf "$STAGE/world/behavior_packs" "$STAGE/world/resource_packs"
mkdir -p "$STAGE/world/behavior_packs" "$STAGE/world/resource_packs"

cp -a "$ROOT/horror-kit/build/BP" "$STAGE/world/behavior_packs/horror-kit_bp"
cp -a "$ROOT/horror-kit/build/RP" "$STAGE/world/resource_packs/horror-kit_rp"
cp -a "$ROOT/escape-kit/build/BP" "$STAGE/world/behavior_packs/escape-kit_bp"
cp -a "$ROOT/escape-kit/build/RP" "$STAGE/world/resource_packs/escape-kit_rp"
cp -a "$PROJ/packs/BP" "$STAGE/world/behavior_packs/sump7_map_bp"
cp -a "$PROJ/packs/RP" "$STAGE/world/resource_packs/sump7_rp"

# Ensure only release packs are enabled.
python3 - "$STAGE/world" <<'PY'
import json, sys
from pathlib import Path
w = Path(sys.argv[1])
bps = [
    ['6083fd03-8198-4cee-b7b8-b43106591db4', [0, 1, 0]],
    ['bdb7250e-ac3d-42f2-b904-8f136e766d42', [0, 1, 0]],
    ['011b0cdd-30cf-49f9-b1e8-24f4c21a001c', [1, 0, 0]],
]
# Stamp the release version into the packaged pack manifests and world pack lists
# so returning clients refresh their cached resources.
rps = [
    ['8ab63ba7-c88e-446f-a794-1ab3f1c9d41e', [0, 1, 0]],
    ['be9561fa-0aee-4a37-b444-ca6dc7a60f13', [0, 1, 0]],
    ['6e7eaf91-f633-4b6c-a03f-364aff0bd5df', [1, 0, 0]],
]
rp_versions = {u: v for u, v in rps}
for rp_dir in (w / 'resource_packs').iterdir():
    mf = rp_dir / 'manifest.json'
    if not mf.exists():
        continue
    m = json.loads(mf.read_text())
    ver = rp_versions.get(m.get('header', {}).get('uuid'))
    if not ver:
        continue
    m['header']['version'] = ver
    for mod in m.get('modules', []):
        mod['version'] = ver
    mf.write_text(json.dumps(m, indent=2, ensure_ascii=False) + '\n')
for bp_dir in (w / 'behavior_packs').iterdir():
    mf = bp_dir / 'manifest.json'
    if not mf.exists():
        continue
    m = json.loads(mf.read_text())
    changed = False
    for dep in m.get('dependencies', []):
        ver = rp_versions.get(dep.get('uuid'))
        if ver:
            dep['version'] = ver
            changed = True
    if changed:
        mf.write_text(json.dumps(m, indent=2, ensure_ascii=False) + '\n')
(w / 'world_behavior_packs.json').write_text(
    json.dumps([{'pack_id': u, 'version': v} for u, v in bps], indent=2) + '\n'
)
(w / 'world_resource_packs.json').write_text(
    json.dumps([{'pack_id': u, 'version': v} for u, v in rps], indent=2) + '\n'
)

# Rewrite the internal world name (Bedrock level.dat stores a 2-byte length + UTF-8).
name = '第七排水槽 — SUMP 7'
levelname_file = w / 'levelname.txt'
old_text = levelname_file.read_text(encoding='utf-8').strip() if levelname_file.exists() else 'Sump 7'
old = old_text.encode('utf-8')
new = name.encode('utf-8')
needle = len(old).to_bytes(2, 'little') + old
replacement = len(new).to_bytes(2, 'little') + new
if old != new:
    for fn in ('level.dat', 'level.dat_old'):
        p = w / fn
        if p.exists():
            data = p.read_bytes()
            changed = False
            if needle in data:
                data = data.replace(needle, replacement)
                changed = True
            elif old in data:
                # Fallback: try updating any length-prefixed occurrence.
                idx = data.find(old)
                ln_off = idx - 2
                data = data[:ln_off] + replacement + data[ln_off + 2 + len(old):]
                changed = True
            if changed:
                # Bedrock level.dat has an 8-byte header: magic/version + NBT length.
                # Keep the NBT length in sync when the level name changes size.
                data = data[:4] + (len(data) - 8).to_bytes(4, 'little') + data[8:]
                p.write_bytes(data)
(w / 'levelname.txt').write_text(name + '\n', encoding='utf-8')
PY

cp -a "$PROJ/art/world_icon.jpeg" "$STAGE/world/world_icon.jpeg"

rm -f "$DIST/SUMP7_v${VERSION}.mcworld"
(cd "$STAGE/world" && zip -qr "$DIST/SUMP7_v${VERSION}.mcworld" .)
rm -rf "$STAGE"
ls -lh "$DIST"
