import json
from pathlib import Path
import plistlib
import zipfile
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import device_release as dev


class DeviceReleaseTests(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.cache = patch.object(dev, "CACHE", self.root)
        self.cache.start()
        self.addCleanup(self.cache.stop)
        self.receipt = dict(team="team", phone="phone", identity="team." + dev.BUNDLE, sha256="a" * 64,
                            version="1.0", build="2", expiry="2030-01-01T00:00:00+00:00", url="old",
                            profileID="00000000-0000-0000-0000-000000000001", profileSHA="x")

    def test_renew_requires_strictly_later_expiry_and_pinned_payload(self):
        for expiry in (self.receipt["expiry"], "2029-12-31T23:59:59+00:00"):
            with self.assertRaises(dev.NoExtension):
                dev.compare_candidate("renew", self.receipt, dict(self.receipt, expiry=expiry))
        candidate = dict(self.receipt, expiry="2030-01-01T00:00:01+00:00")
        dev.compare_candidate("renew", self.receipt, candidate)
        with self.assertRaises(dev.DeviceError):
            dev.compare_candidate("renew", self.receipt, dict(candidate, sha256="b" * 64))

    def test_update_requires_same_identity_and_higher_build(self):
        candidate = dict(self.receipt, build="3")
        dev.compare_candidate("update", self.receipt, candidate)
        for field in ("phone", "team", "identity"):
            with self.assertRaises(dev.DeviceError):
                dev.compare_candidate("update", self.receipt, dict(candidate, **{field: "other"}))
        with self.assertRaises(dev.DeviceError):
            dev.compare_candidate("update", self.receipt, self.receipt)

    def test_cached_artifact_is_rechecked(self):
        ipa = self.root / "sample.ipa"
        ipa.write_bytes(b"verified")
        expected = dev.digest(ipa)
        cached = dev.cache_ipa(ipa, expected)
        ipa.write_bytes(b"catch reading latest artifact")
        self.assertEqual(cached.read_bytes(), b"verified")
        cached.write_bytes(b"corrupt")
        with self.assertRaises(dev.DeviceError):
            dev.cache_ipa(ipa, expected)

    def test_profile_recovery_restores_only_held_exact_file(self):
        profile = self.root / "device.mobileprovision"
        profile.write_bytes(b"installed profile")
        receipt = dict(self.receipt, profileSHA=dev.digest(profile))
        other = self.root / "other.mobileprovision"
        other.write_bytes(b"unrelated profile")
        with patch.object(dev, "profile_cache_paths", return_value=[profile, other]):
            with self.assertRaises(OSError):
                with dev.request_fresh_profile(receipt):
                    self.assertFalse(profile.exists())
                    self.assertTrue(other.exists())
                    raise OSError("signing failed")
            profile.rename(profile.with_suffix(".vokri-held"))
            dev.recover_profile_cache(receipt)
            self.assertEqual(profile.read_bytes(), b"installed profile")
            dev.retire_cached_profile(receipt)
            self.assertFalse(profile.exists())
            self.assertEqual((self.root / "previous.mobileprovision").read_bytes(), b"installed profile")
            self.assertEqual(other.read_bytes(), b"unrelated profile")

    def test_interrupted_acknowledged_install_requires_device_readback(self):
        pending = self.root / "installing.json"
        dev.save_json(pending, self.receipt)
        dev.save_json(self.root / "install-result.json", {"info": {"outcome": "success"}, "result": {
            "installedApplications": [{"bundleID": dev.BUNDLE, "installationURL": "new"}]}})
        app = dict(bundleIdentifier=dev.BUNDLE, builtByDeveloper=True, version="1.0", bundleVersion="2", url="new")
        with patch.object(dev, "installed", return_value=dict(app, url="other")):
            with self.assertRaises(dev.DeviceError):
                dev.settle_install("phone")
        self.assertTrue(pending.exists())
        self.assertFalse((self.root / "installed.json").exists())
        with patch.object(dev, "installed", return_value=app):
            self.assertTrue(dev.settle_install("phone"))
        self.assertEqual(json.loads((self.root / "installed.json").read_text())["url"], "new")
        self.assertFalse(pending.exists())

    def test_missing_acknowledgement_preserves_uncertain_installation_record(self):
        dev.save_json(self.root / "installing.json", self.receipt)
        with patch.object(dev, "installed", return_value={"url": "unexpected installation"}):
            with self.assertRaises(dev.DeviceError):
                dev.settle_install("phone")
        self.assertTrue((self.root / "installing.json").exists())
        with patch.object(dev, "installed", return_value=None):
            self.assertFalse(dev.settle_install("phone"))
        self.assertFalse((self.root / "installed.json").exists())

    def test_release_allows_both_vokri_display_names_with_the_same_product(self):
        ipa = self.root / "sample.ipa"
        product = "Payload/" + dev.PRODUCT
        for name in ("Vokri", "Vokri Cards", "Another App"):
            info = {"CFBundleIdentifier": dev.BUNDLE, "CFBundleDisplayName": name,
                    "CFBundleExecutable": "VokriCards", "CFBundleSupportedPlatforms": ["iPhoneOS"],
                    "DTPlatformName": "iphoneos"}
            with zipfile.ZipFile(ipa, "w") as archive:
                archive.writestr(product + "/Info.plist", plistlib.dumps(info))
                archive.writestr(product + "/main.jsbundle", bytes.fromhex("c61fbc03c103191f"))
            with patch.object(dev.subprocess, "run",
                              side_effect=lambda *a, **k: zipfile.ZipFile(ipa).extractall(self.root)):
                if name == "Another App":
                    with self.assertRaises(dev.DeviceError):
                        dev.release(ipa, self.root)
                else:
                    self.assertEqual(dev.release(ipa, self.root), info)

    def test_device_selection_pins_physical_phone_across_transports(self):
        def phone(udid, transport, reality="physical"):
            return {"hardwareProperties": {"deviceType": "iPhone", "udid": udid, "reality": reality},
                    "connectionProperties": {"pairingState": "paired", "transportType": transport}}
        for transport in ("localNetwork", "wired"):
            phones = [phone("mine", transport), phone("other", transport), phone("sim", transport, "simulated")]
            self.assertEqual(dev.select_phone(phones, "mine"), "mine")
            with self.assertRaises(dev.DeviceError):
                dev.select_phone(phones, None)
        with self.assertRaises(dev.DeviceError):
            dev.select_phone([phone("other", "wired")], "mine")


if __name__ == "__main__":
    unittest.main()
