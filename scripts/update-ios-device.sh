#!/bin/bash
# Deliberate update: build and verify the selected checkout before installing.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
log="$(mktemp "${TMPDIR:-/tmp}/vokri-update.XXXXXXXX")"
trap 'rm -f "$log"' EXIT
"$root/scripts/build-ios-ipa.sh" | tee "$log"
sha="$(tail -1 "$log" | awk '{print $1}')"
/usr/bin/python3 "$root/scripts/ios-device/device_release.py" update "$HOME/Desktop/Vokri.ipa" "$sha"
