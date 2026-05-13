from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """
    Application configuration.
    Values are loaded from environment variables or the .env file.
    """

    # ── Storage ────────────────────────────────────────────────────────────────
    UPLOAD_DIR: str = "uploads"
    CHROMA_DB_DIR: str = "chroma_db"

    # ── ChromaDB ───────────────────────────────────────────────────────────────
    COLLECTION_NAME: str = "documents"

    # ── Text chunking ──────────────────────────────────────────────────────────
    CHUNK_SIZE: int = 1000
    CHUNK_OVERLAP: int = 200

    # ── Retrieval ──────────────────────────────────────────────────────────────
    TOP_K_RESULTS: int = 5

    # ── LLM ───────────────────────────────────────────────────────────────────
    LLM_ENDPOINT: str = "https://custom-llm-five.vercel.app/chat"

    # ── Embeddings ─────────────────────────────────────────────────────────────
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"

    # ── Limits ─────────────────────────────────────────────────────────────────
    MAX_FILE_SIZE_MB: int = 50

    model_config = {"env_file": ".env", "extra": "ignore"}


# Module-level singleton used throughout the application
settings = Settings()
