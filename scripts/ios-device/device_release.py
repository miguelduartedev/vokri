#!/usr/bin/env python3
"""Install a verified Vokri IPA with Xcode, or renew the last installed payload."""
import argparse
import contextlib
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
import zipfile

HERE = Path(__file__).resolve().parent
CACHE = Path.home() / "Library/Application Support/Vokri Cards/Personal Device"
BUNDLE = "com.miguelduartedev.vokri.cards"
PRODUCT = "VokriCards.app"


class DeviceError(Exception):
    pass


class NoExtension(DeviceError):
    pass


def require(ok, message):
    if not ok:
        raise DeviceError(message)


def digest(path):
    with path.open("rb") as stream:
        h = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
        return h.hexdigest()


def save_json(path, value):
    temp = path.with_suffix(".tmp")
    with temp.open("w") as stream:
        json.dump(value, stream, indent=2)
        stream.flush()
        os.fsync(stream.fileno())
    temp.replace(path)


def device_call(args, output=None):
    cmd = ["xcrun", "devicectl", "--timeout", "90", "--json-output", str(output or "-"), *args]
    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode:
        reason = proc.stderr.decode(errors="replace").strip() or proc.stdout.decode(errors="replace").strip()
        raise DeviceError(f"{reason}\nUnlock the paired phone and check Xcode Device Hub. Try USB if Wi-Fi is unavailable.")
    data = json.loads(output.read_text() if output else proc.stdout)
    require(data["info"]["outcome"] == "success", "Device operation did not complete.")
    return data["result"]


def select_phone(devices, pinned):
    phones = [d for d in devices if d["hardwareProperties"].get("deviceType") == "iPhone"
              and d["hardwareProperties"].get("reality") == "physical"
              and d["connectionProperties"].get("pairingState") == "paired"
              and d["connectionProperties"].get("transportType") in ("wired", "localNetwork", "wireless")
              and (not pinned or d["hardwareProperties"].get("udid") == pinned)]
    require(len(phones) == 1, "Connect and unlock the registered iPhone, or specify --device on initial install.")
    phone = phones[0]
    print("iPhone connection:", phone["connectionProperties"]["transportType"])
    return phone["hardwareProperties"]["udid"]


def installed(phone):
    apps = device_call(["device", "info", "apps", "--device", phone, "--bundle-id", BUNDLE])["apps"]
    require(len(apps) <= 1, "Unexpected number of matching installations.")
    return apps[0] if apps else None


def matches(app, receipt):
    return bool(app and app.get("bundleIdentifier") == BUNDLE and app.get("builtByDeveloper")
                and app.get("version") == receipt["version"] and app.get("bundleVersion") == receipt["build"]
                and app.get("url") == receipt["url"])


def cache_ipa(source, expected):
    require(re.fullmatch(r"[a-f0-9]{64}", expected), "Supply the SHA-256 printed by the verified Release build.")
    target = CACHE / (expected + ".ipa")
    if not target.exists():
        tmp = CACHE / "incoming.ipa"
        shutil.copyfile(source, tmp)
        require(digest(tmp) == expected, "IPA differs from the verified build digest.")
        tmp.replace(target)
    require(digest(target) == expected, "Cached Release differs from its recorded SHA-256.")
    return target


def release(ipa, work):
    with zipfile.ZipFile(ipa) as archive:
        names = archive.infolist()
        root = "Payload/" + PRODUCT
        for member in names:
            name = member.filename.rstrip("/")
            require((name in ("Payload", root) or name.startswith(root + "/"))
                    and all(p not in (".", "..", "") for p in name.split("/"))
                    and (member.external_attr >> 28) != 10, "Unexpected IPA layout or symlink.")
        require(len({m.filename for m in names}) == len(names), "Duplicate IPA member.")
    subprocess.run(["ditto", "-x", "-k", ipa, work], check=True)
    app = work / "Payload" / PRODUCT
    info = plistlib.loads((app / "Info.plist").read_bytes())
    require(info.get("CFBundleIdentifier") == BUNDLE and info.get("CFBundleDisplayName") in ("Vokri", "Vokri Cards")
            and info.get("CFBundleExecutable") == "VokriCards" and info.get("CFBundleSupportedPlatforms") == ["iPhoneOS"]
            and info.get("DTPlatformName") == "iphoneos", "Unexpected Vokri device Release identity.")
    with (app / "main.jsbundle").open("rb") as stream:
        require(stream.read(8) == bytes.fromhex("c61fbc03c103191f"), "Missing standalone Hermes bytecode.")
    require(not list(app.rglob("*.appex")) and not list(app.rglob("*.mobileprovision")),
            "Expected the verified unsigned Vokri Release.")
    return info


def selected_team():
    project = HERE.parents[1] / "ios/VokriCards.xcodeproj/project.pbxproj"
    teams = set(re.findall(r"DEVELOPMENT_TEAM = ([A-Z0-9]{10});", project.read_text())) if project.exists() else set()
    require(len(teams) == 1, "Select the Personal Team in Xcode or supply its team ID with --team on initial install.")
    return teams.pop()


def sign(work, team, phone):
    project = "DeviceRelease.xcodeproj"
    (work / project).mkdir()
    shutil.copyfile(HERE / project / "project.pbxproj", work / project / "project.pbxproj")
    shutil.copyfile(HERE / "stage-release.sh", work / "stage-release.sh")
    cmd = ["xcodebuild", "-project", project, "-scheme", "VokriCards", "-configuration", "Release",
           "-sdk", "iphoneos", "-destination", "id=" + phone, "-destination-timeout", "45",
           "-derivedDataPath", "Products", "-allowProvisioningUpdates", "-allowProvisioningDeviceRegistration",
           "DEVELOPMENT_TEAM=" + team, "build"]
    log = CACHE / "last-sign.log"
    print("Requesting Apple Development signing through Xcode…", flush=True)
    with log.open("w") as out:
        status = subprocess.run(cmd, cwd=work, stdout=out, stderr=subprocess.STDOUT).returncode
    require(not status, f"Xcode signing failed. Check Xcode → Settings → Accounts and Keychain prompts. See {log}.")
    return work / "Products/Build/Products/Release-iphoneos" / PRODUCT


def signed_receipt(app, info, team, phone, sha):
    subprocess.run(["codesign", "--verify", "--deep", "--strict", app], check=True)
    require(plistlib.loads((app / "Info.plist").read_bytes()) == info, "Signing changed the Release Info.plist.")
    signature = subprocess.run(["codesign", "-dvv", app], capture_output=True, check=True)
    require(any(line.startswith(b"Authority=Apple Development:") for line in signature.stderr.splitlines()), "Expected an Apple Development signing certificate.")
    profile_file = app / "embedded.mobileprovision"
    profile = plistlib.loads(subprocess.check_output(["security", "cms", "-D", "-i", profile_file]))
    ent = plistlib.loads(subprocess.check_output(["codesign", "-d", "--xml", "--entitlements", "-", app],
                                                 stderr=subprocess.DEVNULL))
    identity = ent["application-identifier"]
    require(team in profile["TeamIdentifier"] and ent["com.apple.developer.team-identifier"] == team
            and ent.get("get-task-allow") is True and profile["Entitlements"].get("get-task-allow") is True
            and any(identity == prefix + "." + BUNDLE for prefix in profile["ApplicationIdentifierPrefix"])
            and profile["Entitlements"]["application-identifier"] == identity,
            "Unexpected team, app identifier or development profile.")
    require(phone.lower() in {u.lower() for u in profile["ProvisionedDevices"]}, "Profile excludes the selected phone.")
    require(set(ent) <= {"application-identifier", "com.apple.developer.team-identifier", "get-task-allow",
                         "keychain-access-groups"}, "Unexpected signing capabilities.")
    expires = profile["ExpirationDate"].replace(tzinfo=timezone.utc)
    require(expires > datetime.now(timezone.utc), "Xcode supplied an expired profile. Reconnect Xcode to Apple.")
    return dict(team=team, phone=phone, identity=identity, sha256=sha, version=info["CFBundleShortVersionString"],
                build=info["CFBundleVersion"], expiry=expires.isoformat(), profileID=str(uuid.UUID(profile["UUID"])),
                profileSHA=digest(profile_file))


def profile_cache_paths(receipt):
    profile_id = str(uuid.UUID(receipt["profileID"]))
    for directory in ["Library/Developer/Xcode/UserData/Provisioning Profiles", "Library/MobileDevice/Provisioning Profiles"]:
        yield Path.home() / directory / (profile_id + ".mobileprovision")


def retire_cached_profile(previous):
    # Keep one fallback copy privately. Leaving older satisfying profiles in
    # Xcode's cache can make a later build select an earlier expiry.
    for path in profile_cache_paths(previous):
        if path.is_file() and digest(path) == previous["profileSHA"]:
            path.replace(CACHE / "previous.mobileprovision")


def recover_profile_cache(receipt):
    for path in profile_cache_paths(receipt):
        held = path.with_suffix(".vokri-held")
        if held.exists():
            require(digest(held) == receipt["profileSHA"], "Unexpected saved profile. Inspect the local profile cache.")
            if path.exists():
                held.unlink()  # Xcode has repopulated this UUID.
            else:
                held.rename(path)


@contextlib.contextmanager
def request_fresh_profile(receipt):
    # Apple advises removing an already-satisfying cached profile to request a new one.
    # Only move the exact Vokri-specific file used for the acknowledged installation.
    recover_profile_cache(receipt)
    try:
        for path in profile_cache_paths(receipt):
            if path.is_file() and digest(path) == receipt["profileSHA"]:
                path.rename(path.with_suffix(".vokri-held"))
        yield
    finally:
        recover_profile_cache(receipt)


def compare_candidate(mode, previous, candidate):
    if not previous:
        return
    for key in ("team", "phone", "identity"):
        require(previous[key] == candidate[key], "Installed app identity or device changed.")
    if mode == "renew":
        require(candidate["sha256"] == previous["sha256"], "Renewal requires the installed Release payload.")
        if candidate["expiry"] <= previous["expiry"]:
            raise NoExtension(f"Apple supplied {candidate['expiry']}. Existing expiry is {previous['expiry']}. "
                              "Nothing installed. Retry closer to expiry or after expiration; leave Vokri installed.")
    if mode == "update":
        require(candidate["build"].isdigit() and previous["build"].isdigit()
                and int(candidate["build"]) > int(previous["build"]), "Increase expo.ios.buildNumber for a new Release.")


def settle_install(phone):
    # The native success result lets the next invocation finish an interrupted host-side receipt write.
    pending = CACHE / "installing.json"
    if not pending.exists():
        return False
    native = CACHE / "install-result.json"
    receipt = json.loads(pending.read_text())
    require(receipt["phone"] == phone, "Reconnect the iPhone used for the pending installation.")
    try:
        result = json.loads(native.read_text())
        apps = result["result"]["installedApplications"] if result["info"]["outcome"] == "success" else []
    except (FileNotFoundError, ValueError, KeyError):
        apps = []
    if apps:
        require(len(apps) == 1 and apps[0]["bundleID"] == BUNDLE, "Unexpected device installation result.")
        receipt["url"] = apps[0]["installationURL"]
        require(matches(installed(phone), receipt), "Device readback differs from the installation receipt.")
        previous_file = CACHE / "installed.json"
        previous = json.loads(previous_file.read_text()) if previous_file.exists() else None
        save_json(previous_file, receipt)
        if previous and previous["profileID"] != receipt["profileID"]:
            try:
                retire_cached_profile(previous)
            except OSError:
                print("Older Vokri profile remains cached. Installation was verified.", file=sys.stderr)
    else:
        previous_file = CACHE / "installed.json"
        old = json.loads(previous_file.read_text()) if previous_file.exists() else None
        actual = installed(phone)
        require(matches(actual, old) if old else actual is None, "Uncertain installation. Keep the app installed, "
                "retain the local receipts and make an external Vokri backup before resolving the mismatch.")
    # Native acknowledgement and installed-app readback are both required to publish a receipt.
    pending.unlink()
    native.unlink(missing_ok=True)
    return bool(apps)


def run(args):
    current_file = CACHE / "installed.json"
    previous = json.loads(current_file.read_text()) if current_file.exists() else None
    pending_file = CACHE / "installing.json"
    pinned = json.loads(pending_file.read_text())["phone"] if pending_file.exists() else None
    phone = select_phone(device_call(["list", "devices"])["devices"],
                         pinned or (previous["phone"] if previous else getattr(args, "device", None)))
    settle_install(phone)
    previous = json.loads(current_file.read_text()) if current_file.exists() else None
    actual = installed(phone)
    if previous:
        recover_profile_cache(previous)
        require(matches(actual, previous), "Installed app differs from the last acknowledged installation. "
                "Keep the app installed and back up its data before resolving the mismatch.")
        print("Installed Release {} ({}), profile expires {}.".format(previous["version"], previous["build"], previous["expiry"]))
    if args.mode == "install":
        require(not previous and not actual, "Initial installation requires a phone without an existing Vokri installation.")
        team = args.team or selected_team()
    else:
        require(previous, "No verified local installation receipt. Start with the documented initial installation.")
        team = previous["team"]
    require(re.fullmatch("[A-Z0-9]{10}", team), "Invalid Apple team identifier.")
    if args.mode == "renew":
        sha = previous["sha256"]
        ipa = CACHE / (sha + ".ipa")
        require(ipa.is_file() and digest(ipa) == sha, "Restore the exact recorded IPA to the local cache before renewing.")
    else:
        sha = args.sha256.lower()
        ipa = cache_ipa(Path(args.ipa).expanduser(), sha)
    with tempfile.TemporaryDirectory(prefix="vokri-device-") as folder:
        work = Path(folder)
        info = release(ipa, work)
        context = request_fresh_profile(previous) if args.mode == "renew" else contextlib.nullcontext()
        with context:
            app = sign(work, team, phone)
        receipt = signed_receipt(app, info, team, phone, sha)
        compare_candidate(args.mode, previous, receipt)
        # Recheck just before installation in case another tool changed the phone during signing.
        actual = installed(phone)
        require(matches(actual, previous) if previous else actual is None, "Device installation changed during signing.")
        result = CACHE / "install-result.json"
        result.unlink(missing_ok=True)
        save_json(pending_file, receipt)
        device_call(["device", "install", "app", "--device", phone, str(app)], result)
        require(settle_install(phone), "No verified device installation acknowledgement.")
        print(f"Verified on iPhone: {receipt['version']} ({receipt['build']}). Profile expires {receipt['expiry']}.")
        if args.mode == "renew":
            expires = datetime.fromisoformat(receipt["expiry"])
            extension = expires - datetime.fromisoformat(previous["expiry"])
            remaining = expires - datetime.now(timezone.utc).replace(microsecond=0)
            print(f"Provisioning extended by {extension}. Time remaining: {remaining}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    for mode in ("install", "update"):
        part = modes.add_parser(mode)
        part.add_argument("ipa")
        part.add_argument("sha256", help="SHA-256 printed by the Release verifier")
        if mode == "install":
            part.add_argument("--team", help="Personal Team ID if absent from the generated Xcode project")
            part.add_argument("--device", help="intended iPhone UDID if more than one is paired")
    modes.add_parser("renew")
    args = parser.parse_args()
    os.umask(0o077)
    os.environ.setdefault("DEVELOPER_DIR", "/Applications/Xcode.app/Contents/Developer")
    CACHE.mkdir(parents=True, exist_ok=True, mode=0o700)
    with (CACHE / "operation.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise DeviceError("Another Vokri installation is running.")
        run(args)


if __name__ == "__main__":
    try:
        main()
    except NoExtension as error:
        print(str(error), file=sys.stderr)
        sys.exit(3)
    except (DeviceError, OSError, KeyError, ValueError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        sys.exit(str(error))
