import argparse
import os
from getpass import getpass

from sqlalchemy import func

from models import User, db

ADMIN_EMAIL = "HMadmin@iimsambalpur.ac.in"
LEGACY_ADMIN_EMAIL = "admin@iimsambalpur.ac.in"
DEFAULT_ADMIN_PASSWORD = "Admin@HealthMate2026"


def ensure_admin_account(password: str | None = None) -> bool | None:
    """Create or update the seeded admin using a deployment-provided password or default."""
    password = password or os.getenv("HEALTHMATE_ADMIN_PASSWORD") or DEFAULT_ADMIN_PASSWORD

    admin = User.query.filter(func.lower(User.email) == ADMIN_EMAIL.lower()).first()
    if not admin:
        admin = User.query.filter(func.lower(User.email) == LEGACY_ADMIN_EMAIL).first()

    created = admin is None
    if admin is None:
        admin = User(name="HealthMate Administrator", role="ADMIN", is_active=True)
        db.session.add(admin)

    admin.email = ADMIN_EMAIL
    admin.role = "ADMIN"
    admin.is_active = True
    if not admin.password_hash or not admin.check_password(password):
        admin.set_password(password)
    db.session.commit()
    return created


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or change the HealthMate administrator account.")
    parser.add_argument(
        "--change-password",
        action="store_true",
        help="Set a new admin password interactively instead of creating the default account.",
    )
    args = parser.parse_args()

    from app import create_app

    app = create_app()
    with app.app_context():
        if not args.change_password:
            created = ensure_admin_account()
            if created is None:
                print("Admin seeding skipped; set HEALTHMATE_ADMIN_PASSWORD to configure the administrator.")
                return
            print("Admin account created." if created else "Admin account already exists.")
            return

        password = getpass("New admin password (minimum 8 characters): ")
        if len(password) < 8:
            parser.error("Admin password must be at least 8 characters.")
        admin = User.query.filter(func.lower(User.email) == ADMIN_EMAIL.lower()).first()
        if not admin:
            parser.error("Admin account does not exist.")
        admin.set_password(password)
        db.session.commit()
        print("Admin password updated.")


if __name__ == "__main__":
    main()
