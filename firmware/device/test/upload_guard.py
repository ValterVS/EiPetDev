"""Exercita o script real com argumentos simulados, sem iniciar o PlatformIO."""
import configparser
import os
import pathlib
import runpy
import sys
import unittest
from unittest.mock import patch, Mock

root = pathlib.Path(__file__).resolve().parents[1]


class Guard(unittest.TestCase):
    def test_target(self):
        for target in ("upload", "uploadfs", "uploadfsota", "program", "erase",
                       "erase_flash", "erase-all", "bootloader-upload", "debug"):
            with self.subTest(target=target), self.assertRaisesRegex(RuntimeError, "bloqueada"):
                self.run_script(["buildprog", target])
        self.run_script([])
        self.run_script(["buildprog", "size"])

    def run_script(self, targets):
        script = Mock(COMMAND_LINE_TARGETS=targets)
        with patch.dict(sys.modules, {"SCons": Mock(), "SCons.Script": script}):
            runpy.run_path(str(root / "no_upload.py"))

    def test_profiles(self):
        config = configparser.ConfigParser()
        config.read(root / "platformio.ini")
        self.assertEqual(config["platformio"]["default_envs"], "native")
        for profile in ("env:s3_compile", "env:es3c28p_lab"):
            self.assertEqual(config[profile]["extra_scripts"], "pre:no_upload.py")
        self.assertEqual(config["env:es3c28p_lab"]["build_src_filter"], "+<es3c28p.cpp>")
        self.assertEqual(config["env:es3c28p_physical"]["extends"], "env:es3c28p_lab")
        self.assertEqual(config["env:es3c28p_speaker"]["extends"], "env:es3c28p_physical")
        # O código que liga o amplificador sem ficha só existe no perfil de ensaio.
        self.assertNotIn("EIPET_SPEAKER_TEST", config["env:es3c28p_physical"]["build_flags"])

    def test_physical_requires_explicit_matching_usb_port(self):
        port = "/dev/cu.usbmodem11301"
        board = {
            "build.mcu": "esp32s3", "build.flash_mode": "qio",
            "upload.flash_size": "16MB", "build.partitions": "default_16MB.csv",
            "build.arduino.memory_type": "qio_opi",
        }
        settings = {
            "PIOENV": "es3c28p_physical", "PIOPLATFORM": "espressif32",
            "PIOFRAMEWORK": ["arduino"], "BOARD": "esp32-s3-devkitc-1",
            "SRC_FILTER": ["+<es3c28p.cpp>"], "UPLOAD_PROTOCOL": "esptool",
            "UPLOAD_PORT": port,
        }
        env = Mock(BoardConfig=Mock(return_value=board), get=Mock(side_effect=settings.get))
        script = Mock(COMMAND_LINE_TARGETS=["upload"], ARGUMENTS={"UPLOAD_PORT": port},
                      DefaultEnvironment=Mock(return_value=env))
        ports = Mock(comports=Mock(return_value=[Mock(device=port, vid=0x303A, pid=0x1001)]))
        with patch.dict(sys.modules, {"SCons": Mock(), "SCons.Script": script,
                                      "serial.tools.list_ports": ports}), patch.dict(
                                          os.environ, {"EIPET_PHYSICAL_UPLOAD_PORT": port}):
            runpy.run_path(str(root / "no_upload.py"))
            settings["PIOENV"] = "es3c28p_speaker"
            runpy.run_path(str(root / "no_upload.py"))
            for changes in ({"arguments": {}}, {"profile": "s3_compile"},
                            {"port": "/dev/cu.usbmodem101"}):
                script.ARGUMENTS = changes.get("arguments", {"UPLOAD_PORT": port})
                settings["PIOENV"] = changes.get("profile", "es3c28p_physical")
                settings["UPLOAD_PORT"] = changes.get("port", port)
                with self.assertRaisesRegex(RuntimeError, "bloqueada"):
                    runpy.run_path(str(root / "no_upload.py"))


if __name__ == "__main__":
    unittest.main()
