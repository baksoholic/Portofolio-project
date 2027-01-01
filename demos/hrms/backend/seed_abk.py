import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

from abk_module import ensure_abk_indexes_and_seed


async def main():
    env_path = Path(__file__).parent / ".env"
    if env_path.exists():
        load_dotenv(env_path)

    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    db_name = os.environ.get("DB_NAME", "hrms_db")

    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]
    try:
        result = await ensure_abk_indexes_and_seed(db)
        print(
            f"[ABK Seeder] Selesai pada database '{db_name}': "
            f"{result['seeded_templates']} template baru, {result['seeded_tasks']} tugas template ditambahkan."
        )
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())
