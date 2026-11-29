#!/bin/bash
# Build the working tree, including local edits, without rewriting its native projects.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
fail() { echo "Vokri IPA: $*" >&2; exit 1; }

if [[ -z "${DEVELOPER_DIR:-}" ]] && [[ -x /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
if ! xcode_version="$(xcodebuild -version)" || ! sdk="$(xcrun --sdk iphoneos --show-sdk-path)" || [[ ! -d "$sdk" ]]; then
  fail "Install full Xcode with the iPhoneOS SDK, open it to finish setup, or set DEVELOPER_DIR to its Contents/Developer directory."
fi
echo "$xcode_version"
version="$(awk '/^Xcode /{print $2}' <<< "$xcode_version")"
awk -v v="$version" 'BEGIN {split(v,p,"."); exit !(p[1]+0>26 || (p[1]+0==26 && p[2]+0>=4))}' || fail "SDK 58 requires Xcode 26.4 or newer."
node_version="$(cat .nvmrc)"
nvm_bin="${NVM_DIR:-$HOME/.nvm}/versions/node/v$node_version/bin"
if [[ -x "$nvm_bin/node" ]]; then export PATH="$nvm_bin:$PATH"; fi
[[ "$(node -v)" == "v$node_version" ]] || fail "Use Node $node_version (see .nvmrc)."
[[ "npm@$(npm -v)" == "$(node -p "require('./package.json').packageManager")" ]] || fail "Use the npm version in package.json."
command -v pod >/dev/null || fail "Install CocoaPods with brew install cocoapods."
destination="$HOME/Desktop/Vokri.ipa"
[[ -d "$HOME/Desktop" ]] || fail "The Desktop destination is unavailable."

stage="$(mktemp -d "${TMPDIR:-/tmp}/vokri-ipa.XXXXXXXX")"
publish=''
cleanup() {
  rm -rf "$stage"
  if [[ -n "$publish" ]]; then rm -f "$publish"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir -p "$stage/project"
# Copy Git-visible sources. Exclude ignored local settings, signing material and build outputs.
git ls-files -co --exclude-standard -z |
  while IFS= read -r -d '' file; do
    if [[ -e "$file" || -L "$file" ]]; then printf '%s\0' "$file"; fi
  done | rsync -a --from0 --files-from=- ./ "$stage/project/"
cd "$stage/project"
export CI=1
npm ci --include=dev --prefer-offline --no-audit --no-fund
npm run vocabulary:check
npx --no-install expo prebuild --platform ios --no-install
pod install --project-directory=ios
export NODE_ENV=production RCT_NO_LAUNCH_PACKAGER=1
unset SKIP_BUNDLING
xcodebuild -workspace ios/VokriCards.xcworkspace -scheme VokriCards \
  -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath "$stage/DerivedData" -archivePath "$stage/Vokri.xcarchive" \
  ARCHS=arm64 ONLY_ACTIVE_ARCH=NO CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO archive

app="$stage/Vokri.xcarchive/Products/Applications/VokriCards.app"
[[ -d "$app" ]] || fail "The archive contains no VokriCards.app."
mkdir -p "$stage/Payload"
ditto "$app" "$stage/Payload/VokriCards.app"
ditto -c -k --norsrc --keepParent "$stage/Payload" "$stage/Vokri.ipa"
unzip -tq "$stage/Vokri.ipa"
mkdir "$stage/unpacked"
ditto -x -k "$stage/Vokri.ipa" "$stage/unpacked"
python3 scripts/verify-ios-release.py "$stage/unpacked" "$stage/project"
# Publish on the destination filesystem only after all archive checks pass.
publish="$(mktemp "$HOME/Desktop/.Vokri.ipa.XXXXXXXX")"
cp "$stage/Vokri.ipa" "$publish"
cmp "$stage/Vokri.ipa" "$publish"
mv -f "$publish" "$destination"
publish=''
shasum -a 256 "$destination"
