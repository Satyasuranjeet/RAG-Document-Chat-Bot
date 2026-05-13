"""
RAG Chatbot Backend — FastAPI entry point.

Run locally:
    uvicorn app:app --reload --host 0.0.0.0 --port 8000

Interactive API docs:
    http://localhost:8000/docs
"""

import asyncio
import functools
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger
from pydantic import BaseModel

from services.file_service import file_service
from services.llm_service import llm_service
from services.status_service import status_service
from services.vector_service import vector_service
from utils.config import settings


# ── Lifespan (startup / shutdown) ─────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ARG001
    logger.info("RAG Chatbot API starting …")

    # Ensure storage directories exist
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    Path(settings.CHROMA_DB_DIR).mkdir(parents=True, exist_ok=True)

    # If persistent DB already has documents, mark system as ready immediately
    doc_count = vector_service.get_collection_stats()["count"]
    status_service.set_ready(doc_count > 0)
    logger.info(
        f"Startup complete — {doc_count} document(s) already in vector store"
    )

    yield

    logger.info("RAG Chatbot API shutting down")


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="RAG Chatbot API",
    description=(
        "Production-ready Retrieval Augmented Generation chatbot backend.\n\n"
        "**Workflow**: Upload a document → wait for `/status` to show `ready: true` "
        "→ ask questions via `/chat`."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # Restrict to specific origins in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ───────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    question: str
    top_k: Optional[int] = 5
    collection_name: Optional[str] = None

    model_config = {
        "json_schema_extra": {
            "examples": [{"question": "What is the main topic of the document?"}]
        }
    }


class SourceChunk(BaseModel):
    text: str
    metadata: Dict[str, Any]
    similarity: float


class ChatResponse(BaseModel):
    question: str
    answer: str
    sources: List[SourceChunk]


class UploadResponse(BaseModel):
    message: str
    filename: str
    chunks_created: int
    collection: str


class StatusResponse(BaseModel):
    uploading: bool
    vectorizing: bool
    ready: bool


# ── Background vectorisation helper ───────────────────────────────────────────

async def _vectorize_background(
    chunks: list,
    collection_name: Optional[str],
) -> None:
    """
    Store embeddings in a thread-pool worker so the async event loop stays free.
    Updates status flags on completion or failure.
    """
    try:
        status_service.set_vectorizing(True)
        loop = asyncio.get_running_loop()
        # store_vectors is CPU-bound; run it off the event loop
        await loop.run_in_executor(
            None,
            functools.partial(vector_service.store_vectors, chunks, collection_name),
        )
        status_service.set_vectorizing(False)
        status_service.set_uploading(False)
        status_service.set_ready(True)
        logger.info(f"Vectorisation complete: {len(chunks)} chunks stored")
    except Exception as exc:
        status_service.set_vectorizing(False)
        status_service.set_uploading(False)
        logger.error(f"Vectorisation failed: {exc}")


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.get("/", tags=["Root"])
async def root() -> Dict[str, str]:
    """API root — navigation links."""
    return {
        "service": "RAG Chatbot API",
        "docs": "/docs",
        "health": "/health",
        "status": "/status",
    }


@app.get("/health", tags=["Health"])
async def health_check() -> Dict[str, Any]:
    """Liveness and readiness probe."""
    stats = vector_service.get_collection_stats()
    return {
        "status": "healthy",
        "collection": stats["name"],
        "documents_in_db": stats["count"],
        "ready": status_service.get_status()["ready"],
    }


@app.get("/status", response_model=StatusResponse, tags=["Status"])
async def get_status() -> Dict[str, bool]:
    """
    Return the current processing state.

    - **uploading**: a file is being received and parsed
    - **vectorizing**: embeddings are being generated and stored
    - **ready**: at least one document is indexed; the `/chat` endpoint is usable
    """
    return status_service.get_status()


@app.post("/upload", response_model=UploadResponse, tags=["Documents"])
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    collection_name: Optional[str] = None,
) -> UploadResponse:
    """
    Upload a **PDF**, **TXT**, or **DOCX** file.

    Text is extracted and chunked synchronously (so the response contains the
    chunk count); embedding storage runs as a background task.  Poll `/status`
    to know when indexing is complete.
    """
    current = status_service.get_status()
    if current["uploading"] or current["vectorizing"]:
        raise HTTPException(
            status_code=409, detail="Another upload is already in progress"
        )

    target = collection_name or settings.COLLECTION_NAME
    status_service.set_uploading(True)
    status_service.set_ready(False)

    try:
        file_path, ext = await file_service.save_file(file)
        text = file_service.extract_text(file_path, ext)
    except HTTPException:
        status_service.set_uploading(False)
        raise

    if not text.strip():
        status_service.set_uploading(False)
        raise HTTPException(
            status_code=422,
            detail="No text could be extracted from the uploaded file.",
        )

    metadata = {
        "filename": file.filename,
        "file_type": ext,
        "upload_timestamp": str(int(time.time())),
    }
    chunks = vector_service.chunk_text(text, metadata)

    # Resolve collection_name for the background task
    bg_collection = None if target == settings.COLLECTION_NAME else target
    background_tasks.add_task(_vectorize_background, chunks, bg_collection)

    return UploadResponse(
        message="File uploaded successfully. Vectorisation is running in the background.",
        filename=file.filename,
        chunks_created=len(chunks),
        collection=target,
    )


@app.post("/reupload", response_model=UploadResponse, tags=["Documents"])
async def reupload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    collection_name: Optional[str] = None,
) -> UploadResponse:
    """
    **Wipe** the existing vector collection and re-index a new document.

    All previously stored context is permanently removed before the new file
    is processed.
    """
    current = status_service.get_status()
    if current["uploading"] or current["vectorizing"]:
        raise HTTPException(
            status_code=409, detail="Another upload is already in progress"
        )

    target = collection_name or settings.COLLECTION_NAME
    status_service.set_uploading(True)
    status_service.set_ready(False)

    # Delete old vectors (fast — just drops the SQLite rows)
    bg_collection = None if target == settings.COLLECTION_NAME else target
    vector_service.delete_collection(bg_collection)

    try:
        file_path, ext = await file_service.save_file(file)
        text = file_service.extract_text(file_path, ext)
    except HTTPException:
        status_service.set_uploading(False)
        raise

    if not text.strip():
        status_service.set_uploading(False)
        raise HTTPException(
            status_code=422,
            detail="No text could be extracted from the uploaded file.",
        )

    metadata = {
        "filename": file.filename,
        "file_type": ext,
        "upload_timestamp": str(int(time.time())),
        "reuploaded": "true",
    }
    chunks = vector_service.chunk_text(text, metadata)
    background_tasks.add_task(_vectorize_background, chunks, bg_collection)

    return UploadResponse(
        message="Old vectors cleared. New file uploaded. Vectorisation running in background.",
        filename=file.filename,
        chunks_created=len(chunks),
        collection=target,
    )


@app.post("/chat", response_model=ChatResponse, tags=["Chat"])
async def chat(request: ChatRequest) -> ChatResponse:
    """
    Ask a question about the uploaded documents.

    **Flow**:
    1. Embed the question with `all-MiniLM-L6-v2`
    2. Retrieve the most relevant chunks from ChromaDB (semantic search)
    3. Build a RAG prompt (context + question)
    4. POST the prompt to the custom LLM endpoint
    5. Return the answer together with source excerpts and similarity scores
    """
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question must not be empty")

    # 1 & 2 — semantic search
    relevant_chunks = vector_service.semantic_search(
        query=request.question,
        top_k=request.top_k,
        collection_name=request.collection_name,
    )

    # 3 & 4 — LLM call
    try:
        answer = await llm_service.generate_answer(request.question, relevant_chunks)
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    # 5 — build trimmed source references
    sources = [
        SourceChunk(
            text=chunk["text"][:300] + ("…" if len(chunk["text"]) > 300 else ""),
            metadata=chunk["metadata"],
            similarity=chunk["similarity"],
        )
        for chunk in relevant_chunks
    ]

    return ChatResponse(
        question=request.question,
        answer=answer,
        sources=sources,
    )


@app.get("/collections", tags=["Collections"])
async def list_collections() -> Dict[str, list]:
    """List all vector collections with their document counts."""
    names = vector_service.list_collections()
    return {
        "collections": [
            vector_service.get_collection_stats(name) for name in names
        ]
    }


@app.delete("/collections/{collection_name}", tags=["Collections"])
async def delete_collection(collection_name: str) -> Dict[str, str]:
    """Delete a collection by name (irreversible — all vectors are lost)."""
    vector_service.delete_collection(collection_name)
    return {
        "message": f"Collection '{collection_name}' deleted and recreated as empty"
    }
