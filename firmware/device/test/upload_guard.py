"""Exercita o script real com argumentos simulados, sem iniciar o PlatformIO."""
import configparser
import pathlib
import runpy
import sys
import unittest
from unittest.mock import patch, Mock

root = pathlib.Path(__file__).resolve().parents[1]


class Guard(unittest.TestCase):
    def test_target(self):
        for target in ("upload", "uploadfs", "uploadfsota", "program", "erase",
                       "erase_flash", "bootloader-upload", "debug"):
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


if __name__ == "__main__":
    unittest.main()
