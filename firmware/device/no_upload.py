"""Proteção dos alvos S3, com uma exceção para a bancada ES3C28P."""

import os
import re

from SCons.Script import ARGUMENTS, COMMAND_LINE_TARGETS, DefaultEnvironment


LAB_PORT = "/dev/cu.usbmodem101"


def allows_lab_upload(env):
    profile = env.get("PIOENV")
    port = LAB_PORT
    if profile in ("es3c28p_physical", "es3c28p_speaker"):
        port = os.environ.get("EIPET_PHYSICAL_UPLOAD_PORT", "")
        if not re.fullmatch(r"/dev/cu\.usbmodem[0-9A-Za-z]+|COM[1-9][0-9]*", port):
            return False
    # O PlatformIO só inclui UPLOAD_PORT nos argumentos SCons quando veio da CLI.
    if (profile not in ("es3c28p_lab", "es3c28p_physical", "es3c28p_speaker")
            or "UPLOAD_PORT" not in ARGUMENTS or env.get("UPLOAD_PORT") != port
            or env.get("PIOPLATFORM") != "espressif32" or env.get("PIOFRAMEWORK") != ["arduino"]
            or env.get("BOARD") != "esp32-s3-devkitc-1"
            or env.get("SRC_FILTER") != ["+<es3c28p.cpp>"]
            or env.get("UPLOAD_PROTOCOL") != "esptool"
            or env.get("UPLOAD_FLAGS") or env.get("UPLOADCMD")):
        return False

    board = env.BoardConfig()
    if (board.get("build.mcu") != "esp32s3"
            or board.get("build.flash_mode") != "qio"
            or board.get("upload.flash_size") != "16MB"
            or board.get("build.partitions") != "default_16MB.csv"
            or board.get("build.memory_type", board.get("build.arduino.memory_type", "")) != "qio_opi"
            or board.get("upload.use_1200bps_touch", False)
            or board.get("upload.wait_for_upload_port", False)):
        return False

    from serial.tools.list_ports import comports

    return any(item.device == port and (item.vid, item.pid) == (0x303A, 0x1001)
               for item in comports())


def check_targets(targets):
    if targets == ["upload"] and allows_lab_upload(DefaultEnvironment()):
        return
    for target in targets:
        if any(word in target.lower() for word in
               ("upload", "program", "erase", "burn", "flash", "debug", "wipe", "format")):
            raise RuntimeError("Gravação bloqueada. Use somente o perfil e a porta USB da bancada.")

check_targets(COMMAND_LINE_TARGETS)
