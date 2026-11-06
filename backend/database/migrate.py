import sys
import argparse
from pathlib import Path

# Add project root to sys.path
backend_dir = Path(__file__).resolve().parent.parent
root_dir = backend_dir.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from backend.app import create_app
from backend.models import db
from backend.database.schema_sync import inspect_schema, sync_database_schema


def main():
    parser = argparse.ArgumentParser(description="HealthMate Database Schema Inspector & Migration Tool")
    parser.add_argument("--status", action="store_true", help="Check schema consistency without altering database")
    parser.add_argument("--migrate", action="store_true", help="Run automatic schema migration (adds missing columns)")
    parser.add_argument("--recreate", action="store_true", help="Force drop all tables and cleanly recreate & reseed (DEV ONLY)")
    args = parser.parse_args()

    app = create_app()

    with app.app_context():
        engine = db.engine
        metadata = db.metadata

        if args.status:
            print("\n=======================================================")
            print("  HealthMate Database Schema Inspection Report")
            print("=======================================================")
            report = inspect_schema(engine, metadata)
            print(f"Total Mapped Models: {report['total_models']}")
            print(f"Existing DB Tables:  {len(report['existing_tables'])}")
            print(f"Is Schema Synced:    {report['is_synced']}")

            if report["missing_tables"]:
                print(f"\n[!] Missing Tables ({len(report['missing_tables'])}):")
                for tbl in report["missing_tables"]:
                    print(f"    - {tbl}")

            if report["missing_columns"]:
                print(f"\n[!] Missing Columns in Existing Tables:")
                for tbl, cols in report["missing_columns"].items():
                    print(f"    Table '{tbl}':")
                    for c in cols:
                        default_info = f" (DEFAULT {c['default_sql']})" if c['default_sql'] else ""
                        print(f"      + {c['name']}: {c['type']}{default_info}")
            else:
                print("\n[OK] No missing columns in existing tables.")

            if report["is_synced"]:
                print("\n[SUCCESS] Physical database is 100% synchronized with SQLAlchemy models.")
            else:
                print("\n[ACTION REQUIRED] Run 'python -m backend.database.migrate --migrate' to synchronize.")
            print("=======================================================\n")
            return

        if args.recreate:
            print("\n[!] CAUTION: Dropping and recreating all tables...")
            result = sync_database_schema(app, force_recreate=True)
            print(f"[SUCCESS] {result['message']}\n")
            return

        # Default action: run migration
        print("\nExecuting HealthMate Schema Synchronization...")
        result = sync_database_schema(app, force_recreate=False)
        print(f"Status:  {result['status']}")
        print(f"Message: {result['message']}")
        if "applied_columns" in result:
            print(f"Columns Migrated ({len(result['applied_columns'])}):")
            for col in result['applied_columns']:
                print(f"  + {col}")
        print("\nSynchronization complete!\n")


if __name__ == "__main__":
    main()
