from SCons.Script import COMMAND_LINE_TARGETS

if any("upload" in target or "program" in target for target in COMMAND_LINE_TARGETS):
    raise RuntimeError("Perfil somente para compilação. Placa não identificada.")
