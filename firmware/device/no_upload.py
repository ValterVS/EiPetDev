"""Proteção dos dois alvos S3. Não há opção de desbloqueio em runtime."""


def check_targets(targets):
    for target in targets:
        if any(word in target.lower() for word in
               ("upload", "program", "erase", "burn", "flash", "debug")):
            raise RuntimeError("Gravação bloqueada. Perfil exclusivo de compilação.")


from SCons.Script import COMMAND_LINE_TARGETS

check_targets(COMMAND_LINE_TARGETS)
