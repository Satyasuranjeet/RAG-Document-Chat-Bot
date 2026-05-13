from pathlib import Path
from typing import Tuple

import aiofiles
from fastapi import HTTPException, UploadFile
from loguru import logger

from utils.config import settings

# ── Optional heavy imports (graceful degradation) ──────────────────────────────
try:
    import pypdf
except ImportError:
    pypdf = None  # type: ignore[assignment]

try:
    from docx import Document as DocxDocument  # python-docx
except ImportError:
    DocxDocument = None  # type: ignore[assignment,misc]


class FileService:
    """Handles file persistence and plain-text extraction for supported formats."""

    ALLOWED_EXTENSIONS: frozenset = frozenset({".pdf", ".txt", ".docx"})

    def __init__(self) -> None:
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        self._max_bytes: int = settings.MAX_FILE_SIZE_MB * 1024 * 1024

    # ── Public API ─────────────────────────────────────────────────────────────

    def validate_extension(self, filename: str) -> str:
        """Return the lowercased extension or raise HTTP 400."""
        ext = Path(filename).suffix.lower()
        if ext not in self.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Unsupported file type '{ext}'. "
                    f"Allowed: {sorted(self.ALLOWED_EXTENSIONS)}"
                ),
            )
        return ext

    async def save_file(self, file: UploadFile) -> Tuple[Path, str]:
        """
        Read the upload, validate size/extension, write to disk.
        Returns (absolute_path, extension).
        """
        ext = self.validate_extension(file.filename)

        content = await file.read()
        if len(content) > self._max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds the {settings.MAX_FILE_SIZE_MB} MB limit.",
            )

        dest = self.upload_dir / file.filename
        async with aiofiles.open(dest, "wb") as fp:
            await fp.write(content)

        logger.info(f"Saved '{file.filename}' → {dest} ({len(content):,} bytes)")
        return dest, ext

    def extract_text(self, file_path: Path, ext: str) -> str:
        """Dispatch to the correct extractor based on *ext*."""
        extractors = {
            ".txt": self._extract_txt,
            ".pdf": self._extract_pdf,
            ".docx": self._extract_docx,
        }
        fn = extractors.get(ext)
        if fn is None:
            raise HTTPException(status_code=400, detail=f"No extractor for '{ext}'")
        logger.info(f"Extracting text from '{file_path.name}' ({ext})")
        return fn(file_path)

    # ── Private extractors ─────────────────────────────────────────────────────

    @staticmethod
    def _extract_txt(path: Path) -> str:
        with open(path, "r", encoding="utf-8", errors="ignore") as fp:
            return fp.read()

    @staticmethod
    def _extract_pdf(path: Path) -> str:
        if pypdf is None:
            raise HTTPException(
                status_code=500,
                detail="pypdf is not installed. Run: pip install pypdf",
            )
        pages: list = []
        with open(path, "rb") as fp:
            reader = pypdf.PdfReader(fp)
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    pages.append(text)
        logger.debug(f"Extracted {len(pages)} pages from PDF")
        return "\n".join(pages)

    @staticmethod
    def _extract_docx(path: Path) -> str:
        if DocxDocument is None:
            raise HTTPException(
                status_code=500,
                detail="python-docx is not installed. Run: pip install python-docx",
            )
        doc = DocxDocument(path)
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        logger.debug(f"Extracted {len(paragraphs)} paragraphs from DOCX")
        return "\n".join(paragraphs)


# Singleton
file_service = FileService()
