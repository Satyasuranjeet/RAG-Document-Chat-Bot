from typing import Dict


class StatusService:
    """
    Tracks the current processing state of the application.

    Three mutually-exclusive phases:
        uploading   – file is being received / extracted / chunked
        vectorizing – embeddings are being generated and stored
        ready       – at least one document is indexed and the system can answer questions
    """

    def __init__(self) -> None:
        self._uploading: bool = False
        self._vectorizing: bool = False
        self._ready: bool = False

    # ── Read ───────────────────────────────────────────────────────────────────

    def get_status(self) -> Dict[str, bool]:
        return {
            "uploading": self._uploading,
            "vectorizing": self._vectorizing,
            "ready": self._ready,
        }

    # ── Write ──────────────────────────────────────────────────────────────────

    def set_uploading(self, value: bool) -> None:
        self._uploading = value

    def set_vectorizing(self, value: bool) -> None:
        self._vectorizing = value

    def set_ready(self, value: bool) -> None:
        self._ready = value


# Singleton shared across the whole application
status_service = StatusService()
