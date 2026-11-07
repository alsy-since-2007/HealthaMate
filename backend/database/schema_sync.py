import os
import logging
from typing import Dict, List, Any, Tuple
from sqlalchemy import inspect, text
from flask import Flask

from models import db
from database.seed_data import seed_database

logger = logging.getLogger("healthmate.database")
if not logger.handlers:
    handler = logging.StreamHandler()
    formatter = logging.Formatter("[%(asctime)s] [%(levelname)s] [HealthMate-DB] %(message)s")
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)


def inspect_schema(engine, metadata) -> Dict[str, Any]:
    """Inspect physical database schema against SQLAlchemy model metadata.
    
    Returns:
        Dict containing:
            - is_synced: bool
            - total_models: int
            - existing_tables: list[str]
            - missing_tables: list[str]
            - missing_columns: dict[str, list[dict]]
            - synced_tables: list[str]
    """
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    model_tables = metadata.tables
    
    missing_tables = []
    missing_columns = {}
    synced_tables = []
    
    for table_name, table in model_tables.items():
        if table_name not in existing_tables:
            missing_tables.append(table_name)
            continue
            
        existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
        col_mismatches = []
        
        for col in table.columns:
            if col.name not in existing_cols:
                compiled_type = col.type.compile(engine.dialect)
                
                # Format default SQL value if specified
                default_sql = None
                if col.default is not None and not callable(col.default.arg):
                    if isinstance(col.default.arg, bool):
                        if engine.dialect.name == "postgresql":
                            default_sql = "TRUE" if col.default.arg else "FALSE"
                        else:
                            default_sql = "1" if col.default.arg else "0"
                    elif isinstance(col.default.arg, (int, float)):
                        default_sql = str(col.default.arg)
                    elif isinstance(col.default.arg, str):
                        default_sql = f"'{col.default.arg}'"
                        
                col_mismatches.append({
                    "name": col.name,
                    "type": str(compiled_type),
                    "nullable": col.nullable,
                    "default_sql": default_sql,
                })
                
        if col_mismatches:
            missing_columns[table_name] = col_mismatches
        else:
            synced_tables.append(table_name)
            
    is_synced = len(missing_tables) == 0 and len(missing_columns) == 0
    
    return {
        "is_synced": is_synced,
        "total_models": len(model_tables),
        "existing_tables": list(existing_tables),
        "missing_tables": missing_tables,
        "missing_columns": missing_columns,
        "synced_tables": synced_tables,
    }


def migrate_profile_nullable_fields(engine) -> List[str]:
    """Allow profiles to remain empty until their owner completes onboarding."""
    if engine.dialect.name != "postgresql":
        return []

    profile_fields = (
        "age",
        "gender",
        "height",
        "weight",
        "activity_level",
        "water_intake_target",
        "sleep_duration",
        "goal_type",
        "diet_preference",
        "religious_preference",
        "bmi",
        "bmi_category",
        "bmr",
        "tdee",
        "target_calories",
        "target_protein",
        "target_carbs",
        "target_fat",
        "target_fiber",
        "health_score",
        "nutrition_score",
    )
    existing_columns = {
        column["name"] for column in inspect(engine).get_columns("profiles")
    }
    migrated = []

    with engine.begin() as conn:
        for column_name in profile_fields:
            if column_name not in existing_columns:
                continue
            conn.execute(text(
                f"ALTER TABLE profiles ALTER COLUMN {column_name} DROP NOT NULL, "
                f"ALTER COLUMN {column_name} DROP DEFAULT"
            ))
            migrated.append(column_name)

    return migrated


def migrate_remove_analytics_defaults(engine) -> List[str]:
    """Prevent tracking tables from fabricating measurements or scores."""
    if engine.dialect.name != "postgresql":
        return []

    fields = {
        "health_score_logs": (
            "overall_score",
            "calorie_score",
            "protein_score",
            "fiber_score",
            "diversity_score",
            "timing_score",
            "hydration_score",
            "goal_alignment_score",
        ),
        "hydration_logs": ("amount_ml", "target_ml", "score"),
        "sleep_logs": ("duration_hours", "quality", "recovery_score"),
    }
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    migrated = []

    with engine.begin() as conn:
        for table_name, column_names in fields.items():
            if table_name not in existing_tables:
                continue
            existing_columns = {
                column["name"] for column in inspector.get_columns(table_name)
            }
            for column_name in column_names:
                if column_name not in existing_columns:
                    continue
                conn.execute(text(
                    f"ALTER TABLE {table_name} ALTER COLUMN {column_name} DROP DEFAULT"
                ))
                migrated.append(f"{table_name}.{column_name}")

    return migrated


def migrate_missing_columns(engine, metadata, missing_columns: Dict[str, List[Dict[str, Any]]]) -> List[str]:
    """Execute ALTER TABLE statements for all detected missing columns."""
    applied_migrations = []
    
    with engine.begin() as conn:
        for table_name, cols in missing_columns.items():
            for col in cols:
                col_name = col["name"]
                col_type = col["type"]
                default_sql = col["default_sql"]
                
                if default_sql is not None:
                    sql = f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type} DEFAULT {default_sql};"
                else:
                    sql = f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type};"
                    
                logger.info(f"Applying schema migration: {sql}")
                conn.execute(text(sql))
                applied_migrations.append(f"{table_name}.{col_name} ({col_type})")
                
    return applied_migrations


def sync_database_schema(app: Flask, force_recreate: bool = False) -> Dict[str, Any]:
    """Startup schema consistency validator and synchronization engine.
    
    1. Checks if development auto-recreation is enabled or requested.
    2. Runs db.create_all() for any uncreated tables.
    3. Analyzes existing tables for missing columns against SQLAlchemy models.
    4. Applies in-place ALTER TABLE statements to synchronize SQLite schema.
    5. Validates 100% schema integrity and logs detailed status.
    6. Ensures initial cafeteria seed data is populated.
    """
    with app.app_context():
        engine = db.engine
        metadata = db.metadata

        with engine.begin() as conn:
            conn.execute(text("DROP TABLE IF EXISTS otp_requests"))
            conn.execute(text("DROP TABLE IF EXISTS otp_codes"))
        
        # Check dev recreation flag
        auto_recreate = force_recreate or app.config.get("AUTO_RECREATE_DB_DEV", False)
        if os.getenv("AUTO_RECREATE_DB_DEV", "false").lower() in ("true", "1", "yes"):
            auto_recreate = True
            
        if auto_recreate:
            logger.warning("[DEV MODE] AUTO_RECREATE_DB_DEV is enabled. Dropping and rebuilding database...")
            db.drop_all()
            db.create_all()
            seed_database(app)
            logger.info("Database schema cleanly recreated and seeded from baseline datasets.")
            return {
                "status": "RECREATED",
                "message": "Database was cleanly recreated and re-seeded.",
                "tables_created": len(metadata.tables),
            }
            
        # 1. Create any missing tables first
        db.create_all()
        if engine.dialect.name == "postgresql":
            migrate_profile_nullable_fields(engine)
            migrate_remove_analytics_defaults(engine)
        
        # 2. Inspect for schema mismatches
        inspection = inspect_schema(engine, metadata)
        
        if inspection["is_synced"]:
            logger.info(f"Schema integrity verified: All {inspection['total_models']} tables are fully synchronized.")
            seed_database(app)
            return {
                "status": "SYNCHRONIZED",
                "message": f"All {inspection['total_models']} models are synchronized with database.",
                "tables_verified": inspection["synced_tables"],
            }
            
        # 3. Log detected mismatches
        logger.warning(
            f"Schema mismatch detected! Missing tables: {inspection['missing_tables']}, "
            f"Mismatched tables: {list(inspection['missing_columns'].keys())}"
        )
        for tbl, cols in inspection["missing_columns"].items():
            missing_names = [c["name"] for c in cols]
            logger.warning(f"Table '{tbl}' is missing columns: {missing_names}")
            
        # 4. Migrate missing columns
        applied = migrate_missing_columns(engine, metadata, inspection["missing_columns"])
        logger.info(f"Applied {len(applied)} column migrations successfully: {applied}")
        
        # 5. Post-migration verification pass
        post_inspection = inspect_schema(engine, metadata)
        if not post_inspection["is_synced"]:
            err_msg = f"Post-migration schema mismatch remaining: {post_inspection['missing_columns']}"
            logger.error(err_msg)
            raise RuntimeError(err_msg)
            
        logger.info(f"Post-migration check passed: All {post_inspection['total_models']} tables are now 100% synchronized.")
        
        # 6. Ensure baseline seeds are present
        seed_database(app)
        
        return {
            "status": "MIGRATED",
            "message": f"Successfully synchronized database schema. Added {len(applied)} columns.",
            "applied_columns": applied,
            "total_tables": post_inspection["total_models"],
        }
