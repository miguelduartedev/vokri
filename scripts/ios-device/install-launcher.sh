#!/bin/bash
# Install the weekly command independently of this checkout's lifetime.
set -euo pipefail
umask 077
source_dir="$(cd "$(dirname "$0")" && pwd)"
tools_dir="$HOME/Library/Application Support/Vokri Cards/Personal Device/tooling"
launcher="$HOME/Desktop/renew-vokri.sh"
if [[ -e "$launcher" ]] && ! cmp -s "$source_dir/renew-vokri.sh" "$launcher"; then
  echo "The Desktop already has a different renew-vokri.sh. Move or rename it before installing this launcher." >&2
  exit 1
fi
mkdir -p "$tools_dir/DeviceRelease.xcodeproj"
for file in device_release.py stage-release.sh DeviceRelease.xcodeproj/project.pbxproj; do
  tmp="$(mktemp "$tools_dir/.tool.XXXXXXXX")"
  cp "$source_dir/$file" "$tmp"
  mv -f "$tmp" "$tools_dir/$file"
done
install -m 700 "$source_dir/renew-vokri.sh" "$launcher"
echo "Weekly renewal command: ~/Desktop/renew-vokri.sh"
