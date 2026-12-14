"""Write the .env Atlas runs with: random passwords, the first admin and the model keys.

docker compose -f docker-compose.setup.yml run --rm setup

Every answer can come from the environment instead, for an install without questions:
ATLAS_MODE (local or server), ATLAS_DOMAIN, ATLAS_ADMIN_EMAIL, ATLAS_ADMIN_PASSWORD,
OPENAI_API_KEY, GROQ_API_KEY, e.g. docker compose -f docker-compose.setup.yml run --rm
-e ATLAS_MODE=server -e ATLAS_DOMAIN=atlas.example.com ... setup
"""

import getpass
import os
import re
import secrets
import sys
from pathlib import Path

from cryptography.fernet import Fernet
from pydantic import TypeAdapter, ValidationError

from schemas.auth import PASSWORD_MIN_LENGTH, Email
from services.auth.passwords import hash_password

LOCAL_PORT = os.environ.get("ATLAS_PORT", "5173")


def ask(name: str, question: str, default: str = "", secret: bool = False) -> str:
    if name in os.environ:
        return os.environ[name].strip()
    if not sys.stdin.isatty():
        sys.exit(f"{name} is not set and there is no terminal to ask in")
    hint = f" [{default}]" if default else ""
    answer = (getpass.getpass if secret else input)(f"{question}{hint}: ").strip()
    return answer or default


def retry(name: str, message: str) -> None:
    """A wrong answer asks again; a wrong value from the environment would only repeat."""
    if name in os.environ:
        sys.exit(f"{name}: {message}")
    print(message)


def ask_mode() -> str:
    while True:
        mode = ask(
            "ATLAS_MODE", "Run Atlas on this computer or on a server? (local/server)", "local"
        )
        if mode in ("local", "server"):
            return mode
        retry("ATLAS_MODE", "Answer local or server.")


def ask_domain() -> str:
    while True:
        domain = ask("ATLAS_DOMAIN", "Domain pointing at this server, e.g. atlas.example.com")
        domain = re.sub(r"^https?://", "", domain).strip("/")
        if re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", domain.lower()):
            return domain.lower()
        retry("ATLAS_DOMAIN", "Give a domain name only, such as atlas.example.com.")


def ask_email() -> str:
    while True:
        try:
            return TypeAdapter(Email).validate_python(ask("ATLAS_ADMIN_EMAIL", "Admin e-mail"))
        except ValidationError:
            retry("ATLAS_ADMIN_EMAIL", "That is not an e-mail address.")


def ask_password() -> tuple[str, bool]:
    """The admin's password and whether it was drawn here (and so has to be shown)."""
    given = ask(
        "ATLAS_ADMIN_PASSWORD",
        f"Admin password, at least {PASSWORD_MIN_LENGTH} characters (Enter draws one)",
        secret=True,
    )
    if not given:
        return secrets.token_urlsafe(12), True
    if len(given) < PASSWORD_MIN_LENGTH:
        sys.exit(f"The password needs at least {PASSWORD_MIN_LENGTH} characters")
    return given, False


def fill(template: str, values: dict[str, str]) -> str:
    """Set each key in the template, uncommenting it, so every description stays in .env."""
    for key, value in values.items():
        line = f"{key}='{value}'" if "$" in value else f"{key}={value}"
        template, found = re.subn(
            rf"^#?\s*{key}=.*$", lambda _, line=line: line, template, flags=re.M
        )
        if not found:
            template += f"\n{line}\n"
    return template


def main(target: Path) -> None:
    if target.exists():
        sys.exit(
            f"{target.name} already exists. Its passwords are the ones the databases were made "
            "with: edit it by hand, or remove it only together with the data "
            "(docker compose down -v)."
        )
    template = (target.parent / ".env.example").read_text()

    mode = ask_mode()
    values = {
        "NEO4J_PASSWORD": secrets.token_hex(24),
        "RABBITMQ_PASSWORD": secrets.token_hex(24),
        "REDIS_PASSWORD": secrets.token_hex(24),
        "SECRETS_KEY": Fernet.generate_key().decode(),
    }
    if mode == "server":
        domain = ask_domain()
        values |= {
            "ATLAS_DOMAIN": domain,
            "CORS_ORIGINS": f"https://{domain}",
            "COOKIE_SECURE": "true",
            "REGISTRATION_OPEN": "false",
        }
        address = f"https://{domain}"
    else:
        origins = f"http://localhost:{LOCAL_PORT},http://127.0.0.1:{LOCAL_PORT}"
        values |= {"ATLAS_PORT": LOCAL_PORT, "CORS_ORIGINS": origins, "COOKIE_SECURE": "false"}
        address = f"http://localhost:{LOCAL_PORT}"

    email = ask_email()
    password, drawn = ask_password()
    values |= {"ADMIN_EMAIL": email, "ADMIN_PASSWORD_HASH": hash_password(password)}

    print("The app needs an OpenAI key for embeddings; Groq is optional and free.")
    values["OPENAI_API_KEY"] = ask("OPENAI_API_KEY", "OpenAI API key", secret=True)
    groq = ask("GROQ_API_KEY", "Groq API key (Enter skips)", secret=True)
    if groq:
        values["GROQ_API_KEY"] = groq

    target.write_text(fill(template, values))
    target.chmod(0o600)
    owner = target.parent.stat()
    # Written by root in the container: hand it to whoever owns the project folder.
    os.chown(target, owner.st_uid, owner.st_gid)

    start = "docker compose --profile https up -d" if mode == "server" else "docker compose up -d"
    print(f"\nWrote {target.name}. Start Atlas with:\n\n  {start}\n")
    print(f"Then open {address} and sign in as {email}", end="")
    print(f" with the password {password}" if drawn else ".")
    if drawn:
        print("Change it after signing in: Settings (Ustawienia), section Konto.")
    if mode == "server":
        print("Sign-up is closed: invite people by opening it in the admin panel (Administracja).")
    if not values["OPENAI_API_KEY"]:
        print("No OpenAI key yet: add OPENAI_API_KEY to .env before uploading articles.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
