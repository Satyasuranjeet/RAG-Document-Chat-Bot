# RAG Document Chat Bot

A **production-ready Retrieval Augmented Generation (RAG) chatbot** that lets you upload documents and ask questions about their content. Built with a FastAPI backend and a React + Material UI frontend.

---

## Features

- Upload **PDF**, **TXT**, and **DOCX** documents
- Automatic text extraction, chunking, and vectorization
- Semantic search using **sentence-transformers** (`all-MiniLM-L6-v2`)
- Persistent vector storage with **ChromaDB**
- Answers powered by a **custom LLM endpoint** (no API key required)
- Real-time status tracking (uploading → vectorizing → ready)
- Multiple document collection support
- Animated React frontend with dark theme

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI · Python 3.10+ |
| Embeddings | sentence-transformers (`all-MiniLM-L6-v2`) |
| Vector DB | ChromaDB (persistent SQLite) |
| Text Splitting | LangChain `RecursiveCharacterTextSplitter` |
| LLM | Custom endpoint (no auth required) |
| Frontend | React 18 · TypeScript · Vite |
| UI | Material UI v6 · Framer Motion |

---

## Project Structure

```
RAG/
├── backend/
│   ├── app.py                  ← FastAPI entry point + all routes
│   ├── requirements.txt
│   ├── .env.example            ← copy to .env and configure
│   ├── uploads/                ← uploaded files (gitignored)
│   ├── chroma_db/              ← vector DB storage (gitignored)
│   ├── services/
│   │   ├── llm_service.py      ← LLM API integration
│   │   ├── vector_service.py   ← ChromaDB + embeddings
│   │   ├── file_service.py     ← PDF/TXT/DOCX extraction
│   │   └── status_service.py   ← upload/vectorize/ready state
│   └── utils/
│       └── config.py           ← pydantic-settings config
│
└── frontend/
    ├── src/
    │   ├── App.tsx
    │   ├── theme.ts
    │   ├── api/client.ts       ← axios API calls
    │   ├── hooks/
    │   │   ├── useChat.ts
    │   │   └── useStatus.ts    ← polls only after upload
    │   └── components/
    │       ├── Sidebar.tsx
    │       ├── ChatWindow.tsx
    │       ├── MessageBubble.tsx
    │       ├── UploadZone.tsx
    │       └── StatusBar.tsx
    ├── package.json
    └── vite.config.ts
```

---

## Setup & Run

### Backend

```bash
cd backend

# 1. Create virtual environment
python -m venv venv

# 2. Activate it
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment
cp .env.example .env
# Edit .env if needed (defaults work out of the box)

# 5. Start the server
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

Swagger UI → [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Frontend

```bash
cd frontend

# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev
```

App → [http://localhost:3000](http://localhost:3000)

> The Vite dev server proxies `/api/*` to `http://localhost:8000` automatically.

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/upload` | Upload PDF/TXT/DOCX → extract → vectorize |
| `POST` | `/reupload` | Wipe old vectors and upload new document |
| `POST` | `/chat` | Ask a question, get an AI answer with sources |
| `GET` | `/status` | `{ uploading, vectorizing, ready }` |
| `GET` | `/health` | Liveness probe + document count |
| `GET` | `/collections` | List all vector collections |
| `DELETE` | `/collections/{name}` | Delete a collection |

### Chat Request

```json
POST /chat
{
  "question": "What is this document about?",
  "top_k": 5
}
```

### Chat Response

```json
{
  "question": "What is this document about?",
  "answer": "The document covers ...",
  "sources": [
    {
      "text": "...relevant excerpt...",
      "similarity": 0.91,
      "metadata": { "filename": "report.pdf" }
    }
  ]
}
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `UPLOAD_DIR` | `uploads` | Directory for saved files |
| `CHROMA_DB_DIR` | `chroma_db` | ChromaDB storage path |
| `COLLECTION_NAME` | `documents` | Default vector collection |
| `CHUNK_SIZE` | `1000` | Characters per text chunk |
| `CHUNK_OVERLAP` | `200` | Overlap between chunks |
| `TOP_K_RESULTS` | `5` | Chunks returned per query |
| `LLM_ENDPOINT` | `https://custom-llm-five.vercel.app/chat` | LLM API URL |
| `EMBEDDING_MODEL` | `all-MiniLM-L6-v2` | Sentence-transformer model |
| `MAX_FILE_SIZE_MB` | `50` | Upload size limit |

---

## LLM Integration

This project uses a **custom LLM endpoint** with no authentication:

```
POST https://custom-llm-five.vercel.app/chat
Body: { "message": "<prompt>" }
```

No API keys, no OpenAI SDK — just a plain HTTP call.

---

## License

MIT
