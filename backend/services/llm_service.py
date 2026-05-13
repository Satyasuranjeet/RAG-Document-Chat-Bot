import asyncio
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List

import requests
from loguru import logger

from utils.config import settings

# Thread pool for blocking HTTP calls so they don't block the async event loop
_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="llm-worker")


def _build_prompt(question: str, context_chunks: List[Dict[str, Any]]) -> str:
    """Assemble a RAG prompt from retrieved context chunks and the user question."""
    if not context_chunks:
        return (
            "You are a helpful assistant. "
            "Answer the following question as accurately as possible.\n\n"
            f"Question: {question}\n\nAnswer:"
        )

    context_blocks = "\n\n".join(
        f"[Context {i}]:\n{chunk['text']}"
        for i, chunk in enumerate(context_chunks, start=1)
    )
    return (
        "You are a helpful AI assistant. "
        "Use the context provided below to answer the question accurately. "
        "If the answer is not contained in the context, say so honestly.\n\n"
        f"Context:\n{context_blocks}\n\n"
        f"Question: {question}\n\nAnswer:"
    )


def _call_llm_sync(prompt: str) -> str:
    """
    Synchronous HTTP call to the custom LLM endpoint.
    Runs inside a thread-pool worker to avoid blocking the event loop.

    No API key or special headers are needed.
    """
    try:
        response = requests.post(
            settings.LLM_ENDPOINT,
            json={"message": prompt},
            timeout=60,
        )
        response.raise_for_status()
        data = response.json()

        # Accept a variety of response-key names the custom API might use
        if isinstance(data, dict):
            return (
                data.get("response")
                or data.get("answer")
                or data.get("message")
                or data.get("text")
                or data.get("output")
                or data.get("reply")
                or str(data)
            )
        return str(data)

    except requests.exceptions.Timeout:
        logger.error("LLM API request timed out after 60 s")
        raise RuntimeError("LLM API timed out after 60 seconds")
    except requests.exceptions.RequestException as exc:
        logger.error(f"LLM API request failed: {exc}")
        raise RuntimeError(f"LLM API error: {exc}") from exc


class LLMService:
    """Async façade around the custom LLM HTTP endpoint."""

    async def generate_answer(
        self,
        question: str,
        context_chunks: List[Dict[str, Any]],
    ) -> str:
        """
        Build a RAG prompt from *context_chunks* and *question*, call the
        custom LLM endpoint, and return the text answer.
        """
        prompt = _build_prompt(question, context_chunks)
        logger.info(
            f"Sending prompt to LLM "
            f"({len(prompt)} chars, {len(context_chunks)} context chunks)"
        )
        loop = asyncio.get_running_loop()
        answer: str = await loop.run_in_executor(_executor, _call_llm_sync, prompt)
        logger.info("LLM response received")
        return answer


# Singleton
llm_service = LLMService()
