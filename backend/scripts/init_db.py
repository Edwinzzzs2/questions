import sys
from pathlib import Path

# Add backend directory to sys.path so we can import app modules
BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.append(str(BACKEND_DIR))

from app.db.base import engine
from app.db.models import Base

def init_db():
    print("Connecting to database...")
    try:
        connection = engine.connect()
        print("Database connection successful!")
        connection.close()
    except Exception as e:
        print(f"Database connection failed: {e}")
        return

    print("Creating tables...")
    try:
        # This will create all tables defined in models that inherit from Base
        Base.metadata.create_all(bind=engine)
        print("Tables created successfully!")
    except Exception as e:
        print(f"Failed to create tables: {e}")

if __name__ == "__main__":
    init_db()
