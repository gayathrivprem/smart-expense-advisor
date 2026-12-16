"""
Generate VAPID ECDSA P-256 keys for Web Push Notifications.
Usage:
    python generate_vapid.py          # Print keys to console
    python generate_vapid.py --write  # Write/update keys in backend/.env
"""
import argparse
import base64
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization


def generate_vapid_keys():
    """Generate URL-safe base64 VAPID public (65-byte uncompressed) and private (32-byte) keys."""
    private_key = ec.generate_private_key(ec.SECP256R1())
    priv_num = private_key.private_numbers().private_value
    priv_bytes = priv_num.to_bytes(32, "big")
    pub_bytes = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    )
    priv_b64 = base64.urlsafe_b64encode(priv_bytes).rstrip(b"=").decode("ascii")
    pub_b64 = base64.urlsafe_b64encode(pub_bytes).rstrip(b"=").decode("ascii")
    return pub_b64, priv_b64


def write_env_keys(env_path: Path, pub_key: str, priv_key: str):
    lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    updated = {}
    new_lines = []
    for line in lines:
        if line.startswith("VAPID_PUBLIC_KEY="):
            new_lines.append(f"VAPID_PUBLIC_KEY={pub_key}")
            updated["pub"] = True
        elif line.startswith("VAPID_PRIVATE_KEY="):
            new_lines.append(f"VAPID_PRIVATE_KEY={priv_key}")
            updated["priv"] = True
        else:
            new_lines.append(line)

    if not updated.get("pub"):
        new_lines.append(f"VAPID_PUBLIC_KEY={pub_key}")
    if not updated.get("priv"):
        new_lines.append(f"VAPID_PRIVATE_KEY={priv_key}")
    if not any(l.startswith("VAPID_SUBJECT=") for l in new_lines):
        new_lines.append("VAPID_SUBJECT=mailto:admin@expensetracker.com")
    if not any(l.startswith("ENABLE_SCHEDULER=") for l in new_lines):
        new_lines.append("ENABLE_SCHEDULER=true")

    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate Web Push VAPID keys.")
    parser.add_argument("--write", action="store_true", help="Write keys to backend/.env")
    args = parser.parse_args()

    pub, priv = generate_vapid_keys()
    print(f"VAPID_PUBLIC_KEY={pub}")
    print(f"VAPID_PRIVATE_KEY={priv}")

    if args.write:
        env_file = Path(__file__).resolve().parent / ".env"
        write_env_keys(env_file, pub, priv)
        print(f"Updated {env_file}")
