import argparse
import subprocess
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]


def run_command(cmd: list[str]) -> None:
    print(f"Running: {' '.join(cmd)}")
    try:
        subprocess.run(cmd, cwd=BACKEND_DIR, check=True)
    except subprocess.CalledProcessError as e:
        print(f"Command failed with exit code {e.returncode}")
        sys.exit(e.returncode)


def main() -> None:
    parser = argparse.ArgumentParser(description="Database Migration Tool (Alembic Wrapper)")
    parser.add_argument(
        "--message",
        "-m",
        type=str,
        default="auto_migration",
        help="Migration message for autogenerate",
    )
    parser.add_argument(
        "--upgrade-only",
        action="store_true",
        help="Only run upgrade head, do not generate new revision",
    )
    parser.add_argument(
        "--revision-only",
        action="store_true",
        help="Only generate new revision, do not run upgrade",
    )

    args = parser.parse_args()

    if args.upgrade_only:
        print(">>> Applying migrations (upgrading to head)...")
        run_command([sys.executable, "-m", "alembic", "upgrade", "head"])
        print(">>> Database migration completed successfully!")
        return

    if args.revision_only:
        print(">>> Generating new Alembic migration revision...")
        run_command(
            [sys.executable, "-m", "alembic", "revision", "--autogenerate", "-m", args.message]
        )
        print(">>> Database migration completed successfully!")
        return

    print(">>> Syncing current migrations first...")
    run_command([sys.executable, "-m", "alembic", "upgrade", "head"])

    print(">>> Generating new Alembic migration revision...")
    run_command(
        [sys.executable, "-m", "alembic", "revision", "--autogenerate", "-m", args.message]
    )

    print(">>> Applying migrations (upgrading to head)...")
    run_command([sys.executable, "-m", "alembic", "upgrade", "head"])

    print(">>> Database migration completed successfully!")


if __name__ == "__main__":
    main()
