# Xcode owns the outer app signature, Info.plist and provisioning profile.
set -euo pipefail
target="$TARGET_BUILD_DIR/$WRAPPER_NAME"
rsync -a --exclude '/Info.plist' --exclude '/embedded.mobileprovision' --exclude '_CodeSignature' "$SRCROOT/Payload/VokriCards.app/" "$target/"
for binary in "$target"/Frameworks/*; do
  /usr/bin/codesign --force --sign "$EXPANDED_CODE_SIGN_IDENTITY" --timestamp=none "$binary"
done
