"""Check the extracted product of the local Release archive before publishing the IPA."""
import hashlib
import json
import plistlib
import re
import subprocess
import sys
from pathlib import Path


def require(condition, message):
    if not condition:
        raise SystemExit("Release verification failed: " + message)


def plist(path):
    return plistlib.loads(path.read_bytes())


def embedded_assets(app, root):
    bundle = (app / "main.jsbundle").read_bytes()
    require(bundle.startswith(bytes.fromhex("c61fbc03c103191f")), "missing compiled Hermes bytecode")
    generated = root / "src/content/vocabulary/generated"
    for lang in json.loads((generated / "manifest.json").read_text())["languages"]:
        rows = json.loads((generated / (lang["languageId"] + ".json")).read_text())
        require(lang["contentSha256"].encode() in bundle, "missing catalogue manifest digest")
        for row in rows:
            key = row["wordId"]
            require(any(key.encode(enc) in bundle for enc in ("utf-8", "utf-16le")),
                    "missing vocabulary ID " + key)
        print(f'{lang["languageId"]}: checked {len(rows)} embedded vocabulary IDs')

    curriculum = root / "src/content/course"
    for language, expected_count in (("fi", 86), ("sv", 124)):
        lesson_ids = []
        for source in sorted(curriculum.glob(language + "-*.json")):
            package = json.loads(source.read_text())
            lessons = package["lessons"] if "lessons" in package else [package["lesson"]]
            lesson_ids.extend(lesson["id"] for lesson in lessons)
        require(len(lesson_ids) == len(set(lesson_ids)) == expected_count, "unexpected " + language + " lesson inventory")
        for key in lesson_ids:
            require(any(key.encode(enc) in bundle for enc in ("utf-8", "utf-16le")),
                    "missing authored lesson " + key)
        print(f"{language}: checked {len(lesson_ids)} embedded lesson IDs")

    reports = root / "src/i18n/course/finnish"
    foundations = json.loads((reports / "report.json").read_text())
    extension = json.loads((reports / "extension/report.json").read_text())
    require(len(foundations) == 8 and len(extension["samples"]) == 11, "unexpected Finnish report inventory")
    for labels in [*foundations.values(), extension["heading"], *(row["task"] for row in extension["samples"])]:
        for label in labels.values():
            require(any(label.encode(enc) in bundle for enc in ("utf-8", "utf-16le")),
                    "missing localised Finnish report label " + label)
    print("Checked Finnish Foundations and Extension report resources")

    sources = list((root / "assets/icons").glob("*.svg"))
    sounds = root / "assets/sounds"
    sources.extend(sounds / (name + ".wav") for name in ("knew-it", "almost", "again", "complete"))
    for family, weight in [("inter", "400Regular"), ("inter", "600SemiBold"), ("newsreader", "400Regular")]:
        font, = (root / "node_modules/@expo-google-fonts" / family / weight).glob("*.ttf")
        sources.append(font)
    sizes = {p.stat().st_size for p in sources}
    hashes = {hashlib.sha256(p.read_bytes()).digest() for p in app.rglob("*")
              if p.is_file() and p.stat().st_size in sizes}
    for p in sources:
        require(hashlib.sha256(p.read_bytes()).digest() in hashes, "missing bundled asset " + p.name)
    print(f"Checked {len(sources)} font, icon and sound files by SHA-256")


def device_binary(binary):
    archs = subprocess.check_output(["xcrun", "lipo", "-archs", str(binary)], text=True).split()
    require(archs == ["arm64"], f"{binary.name} architectures: {archs}")
    commands = subprocess.check_output(["xcrun", "otool", "-l", str(binary)], text=True)
    # otool prints the platform either symbolically or numerically (iOS = 2, simulator = 7).
    platform = re.search(r"^\s*platform\s+(\S+)", commands, re.MULTILINE)
    is_device = (platform.group(1).upper() in {"IOS", "2"}) if platform else "LC_VERSION_MIN_IPHONEOS" in commands
    require(is_device, f"{binary.name} is not an iOS device binary")


def verify(unpacked, root):
    require({p.name for p in unpacked.iterdir()} == {"Payload"}, "unexpected archive root")
    app, = (unpacked / "Payload").iterdir()
    require(app.name == "VokriCards.app", "unexpected Payload product")
    cfg = json.loads((root / "app.json").read_text())["expo"]
    info = plist(app / "Info.plist")
    display_name = cfg["ios"].get("infoPlist", {}).get("CFBundleDisplayName", cfg["name"])
    expected = {"CFBundleIdentifier": cfg["ios"]["bundleIdentifier"], "CFBundleDisplayName": display_name,
                "CFBundleShortVersionString": cfg["version"], "CFBundleVersion": cfg["ios"]["buildNumber"],
                "CFBundleSupportedPlatforms": ["iPhoneOS"], "DTPlatformName": "iphoneos"}
    for key, value in expected.items():
        require(info.get(key) == value, f"{key}: expected {value}, got {info.get(key)}")
    icon = info.get("CFBundleIcons", {}).get("CFBundlePrimaryIcon", {})
    require(icon.get("CFBundleIconName") == "AppIcon" and (app / "Assets.car").is_file(), "missing compiled app icon")
    require("remote-notification" not in info.get("UIBackgroundModes", []), "unexpected remote notification capability")
    require("NSMicrophoneUsageDescription" not in info and "audio" not in info.get("UIBackgroundModes", []),
            "unexpected microphone or background audio capability")
    binary = app / info["CFBundleExecutable"]
    device_binary(binary)
    header = subprocess.check_output(["xcrun", "otool", "-hv", str(binary)], text=True)
    require(re.search(r"\bEXECUTE\b", header), "main Mach-O is not an executable")
    # Apple's linker may attach an ad-hoc signature even with Xcode signing disabled.
    signed = subprocess.run(["codesign", "-d", "--entitlements", "-", str(binary)],
                            capture_output=True)
    if signed.returncode:
        require(b"not signed at all" in signed.stderr, "could not inspect executable signature")
    elif signed.stdout:
        require(not plistlib.loads(signed.stdout), "unexpected embedded signing entitlements")
    for fw in app.rglob("*.framework"):
        device_binary(fw / plist(fw / "Info.plist")["CFBundleExecutable"])
    for dylib in app.rglob("*.dylib"):
        device_binary(dylib)
    require(not list(app.rglob("*.appex")) and not list(app.rglob("*.mobileprovision")),
            "unexpected app extension or embedded profile")
    native = root / "ios/VokriCards"
    require(not plist(native / "VokriCards.entitlements"), "app requests additional signing capabilities")
    require(not plist(app / "Expo.plist").get("EXUpdatesEnabled"), "remote updates enabled")
    pods = (root / "ios/Podfile.lock").read_text()
    for pod in ("ExpoNotifications", "RNDateTimePicker", "ExpoAudio", "ExpoHaptics", "ExpoAsset", "ExpoFont", "ExpoSQLite", "ExpoFileSystem", "ExpoDocumentPicker", "ExpoSharing", "RNCAsyncStorage"):
        require(re.search(r"^  - " + pod + r"(?:/| \()", pods, re.MULTILINE), "missing native dependency " + pod)
    embedded_assets(app, root)
    print(f'{display_name} {cfg["version"]} ({info["CFBundleVersion"]}), {info["CFBundleIdentifier"]}, arm64/iphoneos')


if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
