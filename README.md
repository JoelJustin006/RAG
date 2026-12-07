# Personal RAG Assistant

A full-stack local Retrieval-Augmented Generation (RAG) workspace built with **React + Vite**, **Flask**, **PostgreSQL + pgvector**, and **Ollama**.

## Features

- **AI Workspace Dashboard (`/dashboard`)**: Live system health (Backend, PostgreSQL, `pgvector`, Ollama, active LLM & embedding models), document/chat analytics with Recharts, quick upload, and recent activity.
- **AI Chat (`/chat`)**: Streaming responses from local Ollama (`llama3.2:3b` default), persistent PostgreSQL chat history, conversation rename/delete, document & collection scoping, copy/regenerate/stop controls, and Markdown rendering.
- **Documents & Split-Screen PDF Viewer (`/documents`, `/documents/:id/viewer`)**: Grid/list views, search, type/status filters, sorting, extracted text preview, chunk inspection, reprocess/retry, and a side-by-side PDF viewer (zoom, page jump, in-PDF search, citation highlighting) paired with document-scoped chat.
- **Collections (`/collections`)**: Organize documents into separate knowledge spaces without duplicating embeddings, search within collections, view stats, and chat with a collection.
- **Semantic & Keyword Search (`/search`)**: Natural language search via Ollama embeddings + `pgvector` HNSW index, plus PostgreSQL full-text keyword mode, filters, pagination, and direct page navigation.
- **AI Tools (`/tools`)**: Document Summarizer, Quiz Generator, Flashcards, Interactive Study Mode (Ask Me, Explain, Revision Notes, quiz score tracking), and Document Comparison.
- **Settings (`/settings`)**: Account info & password hashing, Light/Dark/System theme persistence, Ollama URL & model configuration, RAG tuning, and storage/health info.

---

## Screenshots

Explore the Personal RAG Assistant interface and its key features.

### 1. Homepage

![Homepage](screenshots/Home.png)

### 2. Dashboard

![Homepage](screenshots/Dashboard.png)

### 3. Sign In

![Homepage](screenshots/Sign_In.png)

### 4. AI Workspace Dashboard

![AI Workspace Dashboard](screenshots/Dashboard.png)

### 5. AI Chat

![AI Chat](screenshots/Chat.png)

### 6. Documents & PDF Viewer

![Documents and PDF Viewer](screenshots/Documents.png)

### 7. Collections

![Collections](screenshots/Collections.png)

### 8. Semantic & Keyword Search

![Semantic and Keyword Search](screenshots/Search.png)

### 9. AI Tools

![AI Tools](screenshots/AI_Tools.png)

### 10. Settings

![Settings](screenshots/Settings.png)

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Python, Flask |
| Database | PostgreSQL 16 |
| Vector Search | pgvector, HNSW |
| LLM Runtime | Ollama |
| Generation Model | llama3.2:3b |
| Embedding Model | nomic-embed-text |
| Data Visualization | Recharts |

---

## Prerequisites (Windows 11)

1. **Python 3.11+**
2. **Node.js 20+** and `npm`
3. **PostgreSQL 16** with the **`pgvector`** extension installed
4. **Ollama** installed and running locally

---

## Windows Installation Instructions

### 1. Clone / Open the Project

```powershell
cd C:\Users\Joel3\OneDrive\Desktop\Project\RAG
```

### 2. Configure PostgreSQL & `pgvector`

1. Ensure the `postgresql-x64-16` Windows service is running.
2. Ensure `pgvector` is installed in your PostgreSQL 16 installation.
3. Open `psql` (or pgAdmin) as `postgres` and create the database user, database, and extension:

```sql
CREATE USER rag_user WITH PASSWORD 'ragpass';
CREATE DATABASE personal_rag OWNER rag_user;
\c personal_rag
CREATE EXTENSION IF NOT EXISTS vector;
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root and adjust values if needed:

```powershell
Copy-Item .env.example .env
```

Default `.env` values:

```env
SECRET_KEY=change-me-to-a-long-random-string
FRONTEND_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql+psycopg://rag_user:ragpass@localhost:5432/personal_rag
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_GEN_MODEL=llama3.2:3b
OLLAMA_EMBED_MODEL=nomic-embed-text
EMBEDDING_DIM=768
UPLOAD_FOLDER=uploads
MAX_CONTENT_LENGTH=26214400
```

**Security note:** Replace the default secret key and database credentials with your own secure values. Never commit your `.env` file to GitHub.

### 4. Pull Required Ollama Models

```powershell
ollama serve
ollama pull llama3.2:3b
ollama pull nomic-embed-text
```

### 5. Backend Setup

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Initialize all PostgreSQL tables and `pgvector` HNSW index:

```powershell
$env:PYTHONPATH="."
.\venv\Scripts\python.exe -c "from sqlalchemy import text; from app import create_app; from app.extensions import db; app = create_app(); app.app_context().push(); db.create_all(); db.session.execute(text('CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops)')); db.session.commit(); print('DB ready')"
```

### 6. Frontend Setup

```powershell
cd ..\frontend
npm install
```

---

## Starting the Application

Open two PowerShell terminals in the project root.

**Terminal 1 — Start Flask Backend (`http://127.0.0.1:5000`):**

```powershell
cd backend
.\venv\Scripts\python.exe run.py
```

**Terminal 2 — Start Vite Frontend (`http://localhost:5173`):**

```powershell
cd frontend
npm run dev
```

Then open **http://localhost:5173** in your browser.

---

## Project Structure

```text
RAG/
├── backend/
│   ├── app/
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── screenshots/
│   ├── homepage.png
│   ├── dashboard.png
│   ├── ai-chat.png
│   ├── documents.png
│   ├── collections.png
│   ├── semantic-search.png
│   ├── ai-tools.png
│   ├── quiz-generator.png
│   ├── flashcards.png
│   ├── study-mode.png
│   └── settings.png
├── .env.example
└── README.md
```

---

## License

Add your preferred open-source license here if you intend to distribute the project publicly.
