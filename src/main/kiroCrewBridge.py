"""Use Crew's local sign-in APIs without exporting credentials."""

import hashlib
import hmac
import json
import logging
import sys
from datetime import datetime, timezone
from importlib.util import find_spec

logging.disable(logging.CRITICAL)


def sync(data):
    action = data.get("action")
    if find_spec("kiro_crew.auth") is None or find_spec("kiro_crew.auth.store") is None:
        from importlib.metadata import version

        major, minor = map(int, version("kirocrew").split(".")[:2])
        return {"status": "legacy" if (major, minor) < (0, 10) else "unavailable"}

    from kiro_crew.auth.bridge import default_token_store
    from kiro_crew.auth.store import KNOWN_IDENTITIES, KasToken

    store = default_token_store()
    locked = hasattr(store, "with_signout_lock")

    def credential_file():
        from kiro_crew.config.paths import data_home

        return data_home() / "kas" / ".vault" / "secrets.enc"

    def empty_store():
        if hasattr(store, "holds_no_identity"):
            return store.holds_no_identity()
        return store.resolve() is None

    if locked:
        from kiro_crew.auth.whoami import resolve_signed_in

        def active():
            return resolve_signed_in(store)

        revision = store.write_stamp
    else:
        if empty_store():
            if action == "logout":
                return {"status": "changed"}
            if not hasattr(store, "holds_no_identity"):
                return {"status": "legacy"}
            from kiro_crew.config.loader import KiroCrewConfig

            if not getattr(KiroCrewConfig.load().agent, "kas_bundle", False):
                return {"status": "legacy"}

        def active():
            current = store.resolve()
            if current and current.is_usable() and not store.refresh_rejected(current.identity):
                return current
            return None

        def revision():
            info = credential_file().stat()
            return f"{info.st_dev}:{info.st_ino}:{info.st_size}:{info.st_mtime_ns}"

    def session(stamp):
        generation = store.signin_generation() if hasattr(store, "signin_generation") else ""
        return hashlib.sha256((generation or stamp).encode()).hexdigest()

    if action == "status":
        if empty_store():
            # Older Crew can follow a CLI sign-in as soon as that account becomes available.
            uses_cli = False
            if locked:
                from kiro_crew.acp.kas_route import resolve_kas_route

                route = resolve_kas_route()
                uses_cli = not route.bundle or getattr(route, "reason", "") == "kiro_cli_signed_out"
            return {"status": "empty", "usesCli": uses_cli}
        stamp = revision()
        # Match the Crew dashboard, including rejected or unusable identities.
        held = active()
        if not stamp or stamp == "absent" or not held:
            return {"status": "failed"}
        marker = session(stamp)
        proof = hmac.new(data["nonce"].encode(), (held.refresh_token or "").encode(), "sha256")
        if stamp != revision() or marker != session(stamp):
            return {"status": "changed"}
        return {"status": "active", "session": marker, "revision": stamp, "proof": proof.hexdigest()}

    if action == "logout":
        result = {"status": "changed"}

        def sign_out():
            current = store.resolve()
            if not current:
                return
            stamp = revision()
            if not stamp or stamp == "absent" or data.get("revision") != stamp or data.get("session") != session(stamp):
                return
            # Crew's dashboard signs out all Crew slots and invalidates in-flight logins.
            store.delete(current.identity)
            for identity in KNOWN_IDENTITIES:
                if identity != current.identity:
                    store.delete(identity)
            if hasattr(store, "bump_signout_generation"):
                store.bump_signout_generation()
            result["status"] = "signedOut" if empty_store() else "failed"

        if locked:
            store.with_signout_lock(sign_out)
        else:
            sign_out()
        return result

    if action != "login":
        return {"status": "failed"}

    token = KasToken(
        expires_at=datetime.fromtimestamp(data["expiresAt"] / 1000, timezone.utc),
        **data["token"],
    )
    if not (token.is_storable() and token.is_usable()) or token.refresh_blocker() or token.is_expired():
        return {"status": "invalid"}

    def matches(held):
        return held is not None and all(
            getattr(held, key) == getattr(token, key)
            for key in ("identity", "provider", "access_token", "refresh_token", "profile_arn",
                        "client_id", "client_secret", "region")
        ) and not held.is_expired()

    result = {"status": "failed"}

    def apply():
        empty = empty_store()
        if not empty:
            stamp = revision()
            if not stamp or stamp == "absent" or not store.resolve():
                return
            current = active()
            if revision() != stamp:
                result.update(status="changed")
                return
            if matches(current):
                result.update(status="synced", session=session(stamp))
                return

        # Follow Crew's sign-in order. Never remove a different identity before readback.
        if locked:
            store.bump_signin_generation()
        store.save(token)
        if not matches(store.load(token.identity)):
            return
        if not empty:
            for identity in KNOWN_IDENTITIES:
                if identity != token.identity:
                    store.delete(identity)
        if matches(active()):
            result.update(status="synced", session=session(revision()))

    if locked:
        store.with_signout_lock(apply)
    else:
        apply()
    if result["status"] == "synced":
        try:
            result["credentialPath"] = str(credential_file())
        except (ImportError, OSError, AttributeError):
            pass
    return result


try:
    reply = sync(json.loads(sys.stdin.buffer.read()))
except (ImportError, AttributeError):
    reply = {"status": "unavailable"}
except Exception:
    reply = {"status": "failed"}
print(json.dumps(reply))
