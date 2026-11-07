import argparse
from getpass import getpass

from models import User, db

ADMIN_EMAIL = "admin@iimsambalpur.ac.in"
DEFAULT_ADMIN_PASSWORD = "Admin@HealthMate2026"


def ensure_admin_account() -> bool:
    """Create the initial admin account, or ensure an existing account has admin role."""
    admin = User.query.filter_by(email=ADMIN_EMAIL).first()
    if admin:
        changed = False
        if admin.role != "ADMIN":
            admin.role = "ADMIN"
            changed = True
        if not admin.password_hash:
            admin.set_password(DEFAULT_ADMIN_PASSWORD)
            changed = True
        if changed:
            db.session.commit()
        return False

    admin = User(
        email=ADMIN_EMAIL,
        name="HealthMate Administrator",
        role="ADMIN",
        is_active=True,
    )
    admin.set_password(DEFAULT_ADMIN_PASSWORD)
    db.session.add(admin)
    db.session.commit()
    return True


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
            print("Admin account created." if created else "Admin account already exists.")
            return

        password = getpass("New admin password (minimum 8 characters): ")
        if len(password) < 8:
            parser.error("Admin password must be at least 8 characters.")
        admin = User.query.filter_by(email=ADMIN_EMAIL).first()
        if not admin:
            parser.error("Admin account does not exist.")
        admin.set_password(password)
        db.session.commit()
        print("Admin password updated.")


if __name__ == "__main__":
    main()
