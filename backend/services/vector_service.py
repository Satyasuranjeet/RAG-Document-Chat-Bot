import uuid
from typing import Any, Dict, List, Optional

import chromadb
from langchain_text_splitters import RecursiveCharacterTextSplitter
from loguru import logger
from sentence_transformers import SentenceTransformer

from utils.config import settings


class VectorService:
    """
    Manages the full vector-store lifecycle:
      - Text chunking  (LangChain RecursiveCharacterTextSplitter)
      - Embedding generation  (sentence-transformers all-MiniLM-L6-v2)
      - Persistent vector storage / retrieval  (ChromaDB)
    """

    def __init__(self) -> None:
        # ── ChromaDB persistent client ────────────────────────────────────────
        self.client = chromadb.PersistentClient(path=settings.CHROMA_DB_DIR)
        logger.info(f"ChromaDB initialised at '{settings.CHROMA_DB_DIR}'")

        # ── Sentence-Transformers embedding model ─────────────────────────────
        logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
        self.model = SentenceTransformer(settings.EMBEDDING_MODEL)
        logger.info("Embedding model ready")

        # ── LangChain text splitter ───────────────────────────────────────────
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
            length_function=len,
            separators=["\n\n", "\n", ". ", " ", ""],
        )

        # ── Default ChromaDB collection (created / re-opened on startup) ──────
        self.collection = self._get_or_create_collection(settings.COLLECTION_NAME)

    # ── Internal helpers ───────────────────────────────────────────────────────

    def _get_or_create_collection(self, name: str):
        """Return an existing collection or create a new one with cosine space."""
        col = self.client.get_or_create_collection(
            name=name,
            metadata={"hnsw:space": "cosine"},
        )
        logger.debug(f"Collection '{name}' ready ({col.count()} docs)")
        return col

    def _resolve_collection(self, collection_name: Optional[str]):
        """Map an optional name to the correct Collection object."""
        if collection_name is None or collection_name == settings.COLLECTION_NAME:
            return self.collection
        return self._get_or_create_collection(collection_name)

    def _embed(self, texts: List[str]) -> List[List[float]]:
        """Batch-encode texts and return L2-normalised float embeddings."""
        vectors = self.model.encode(
            texts,
            batch_size=32,
            show_progress_bar=False,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )
        return vectors.tolist()

    # ── Public API ─────────────────────────────────────────────────────────────

    def chunk_text(
        self,
        text: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Split *text* into overlapping chunks using LangChain's
        RecursiveCharacterTextSplitter.  Each chunk carries the supplied
        *metadata* plus positional info (chunk_index, total_chunks).
        """
        raw_chunks = self.splitter.split_text(text)
        total = len(raw_chunks)
        logger.info(f"Text split into {total} chunks (size={settings.CHUNK_SIZE}, overlap={settings.CHUNK_OVERLAP})")
        return [
            {
                "text": chunk,
                "metadata": {
                    **(metadata or {}),
                    "chunk_index": i,
                    "total_chunks": total,
                },
            }
            for i, chunk in enumerate(raw_chunks)
        ]

    def store_vectors(
        self,
        chunks: List[Dict[str, Any]],
        collection_name: Optional[str] = None,
    ) -> int:
        """
        Generate embeddings for *chunks* and persist them in ChromaDB.
        Inserts are batched (100 per write) to stay within ChromaDB limits.
        Returns the number of chunks stored.
        """
        collection = self._resolve_collection(collection_name)
        texts = [c["text"] for c in chunks]
        metadatas = [c["metadata"] for c in chunks]
        embeddings = self._embed(texts)
        ids = [str(uuid.uuid4()) for _ in chunks]

        batch_size = 100
        for start in range(0, len(chunks), batch_size):
            sl = slice(start, start + batch_size)
            collection.add(
                ids=ids[sl],
                embeddings=embeddings[sl],
                documents=texts[sl],
                metadatas=metadatas[sl],
            )

        logger.info(f"Stored {len(chunks)} vectors in collection '{collection.name}'")
        return len(chunks)

    def semantic_search(
        self,
        query: str,
        top_k: Optional[int] = None,
        collection_name: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Embed *query* and return the *top_k* most similar document chunks.
        Similarity is reported as a float in [0, 1] (1 = identical).
        Returns an empty list if the collection has no documents.
        """
        collection = self._resolve_collection(collection_name)
        doc_count = collection.count()
        if doc_count == 0:
            logger.warning("Semantic search called on an empty collection")
            return []

        k = min(top_k or settings.TOP_K_RESULTS, doc_count)
        query_vec = self._embed([query])

        results = collection.query(
            query_embeddings=query_vec,
            n_results=k,
            include=["documents", "metadatas", "distances"],
        )

        hits = [
            {
                "text": doc,
                "metadata": meta,
                # ChromaDB cosine distance is in [0, 2]; convert to similarity [0, 1]
                "similarity": round(1.0 - (dist / 2.0), 4),
            }
            for doc, meta, dist in zip(
                results["documents"][0],
                results["metadatas"][0],
                results["distances"][0],
            )
        ]
        logger.info(f"Semantic search returned {len(hits)} chunks for query '{query[:60]}…'")
        return hits

    def delete_collection(self, collection_name: Optional[str] = None) -> None:
        """
        Delete a collection and immediately recreate it as an empty collection
        (so the reference stays valid for subsequent inserts).
        """
        name = collection_name or settings.COLLECTION_NAME
        try:
            self.client.delete_collection(name)
            logger.info(f"Deleted collection '{name}'")
        except Exception as exc:
            logger.warning(f"Could not delete collection '{name}': {exc}")

        fresh = self._get_or_create_collection(name)
        # Keep self.collection in sync if the default collection was wiped
        if name == settings.COLLECTION_NAME:
            self.collection = fresh

    def get_collection_stats(
        self, collection_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """Return {name, count} for a collection without creating it."""
        if collection_name is None or collection_name == settings.COLLECTION_NAME:
            return {"name": self.collection.name, "count": self.collection.count()}
        try:
            col = self.client.get_collection(collection_name)
            return {"name": col.name, "count": col.count()}
        except Exception:
            return {"name": collection_name, "count": 0}

    def list_collections(self) -> List[str]:
        """Return the names of all collections currently in the database."""
        return [col.name for col in self.client.list_collections()]


# Singleton
vector_service = VectorService()
