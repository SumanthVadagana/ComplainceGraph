# ComplianceGraphRAG

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-38B2AC.svg)](https://tailwindcss.com/)
[![Shadcn/UI](https://img.shields.io/badge/UI-Shadcn%2FUI-000000.svg)](https://ui.shadcn.com/)

**ComplianceGraphRAG** is a production-grade full-stack architecture combining a Knowledge Graph RAG engine with automated compliance auditing and retrieval. It pairs a **FastAPI** backend with a high-performance **Next.js 14 (App Router)** frontend styled with **Tailwind CSS** and **Shadcn/UI**.

---

## 📁 Project Structure

```text
ComplianceGraphRAG/
├── frontend/                 # Next.js 14 App Router Frontend
│   ├── src/
│   │   ├── app/              # Next.js App Router pages & API clients
│   │   ├── components/       # UI components & Shadcn/UI primitives
│   │   │   └── ui/           # Button, Card, Badge, Input, etc.
│   │   └── lib/              # Utility functions (clsx, tailwind-merge)
│   ├── public/               # Static assets
│   ├── components.json       # Shadcn/UI configuration
│   ├── tailwind.config.ts    # Tailwind CSS configuration
│   ├── tsconfig.json         # TypeScript configuration
│   └── .env.example          # Frontend environment variables template
│
├── backend/                  # FastAPI Backend
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── endpoints/# Health, Compliance, and GraphRAG endpoints
│   │   │       └── router.py # API v1 router definition
│   │   ├── core/             # Configuration & security settings
│   │   ├── models/           # Pydantic schemas & data models
│   │   ├── services/         # GraphRAG & Compliance business logic
│   │   └── main.py           # FastAPI main application entrypoint
│   ├── requirements.txt      # Python backend dependencies
│   └── .env.example          # Backend environment variables template
│
└── README.md                 # Project documentation
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.x or higher
- **Python**: v3.10 or higher
- **npm** / **yarn** / **pnpm**

---

### 1. Setting Up the Backend (FastAPI)

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Create and activate a virtual environment**:
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv venv
     .\venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux**:
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

5. **Run the FastAPI Development Server**:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   - API Server: `http://localhost:8000`
   - Interactive OpenAPI Specs: `http://localhost:8000/docs`
   - ReDoc Docs: `http://localhost:8000/redoc`

---

### 2. Setting Up the Frontend (Next.js 14 + Shadcn/UI)

1. **Navigate to the frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up Environment Variables**:
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

4. **Run the Next.js Development Server**:
   ```bash
   npm run dev
   ```
   - Web App URL: `http://localhost:3000`

---

## 🛰️ API Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Backend system status & DB connection status |
| `GET` | `/api/v1/compliance/status` | Active compliance checks and audit findings |
| `POST` | `/api/v1/graph/query` | GraphRAG retrieval query over compliance knowledge graph |

---

## 🎨 Tech Stack & Tools

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, Shadcn/UI, Lucide Icons
- **Backend**: FastAPI, Uvicorn, Pydantic v2, Pydantic-Settings
- **Graph & RAG (Engine)**: Neo4j, NetworkX, LangChain / LlamaIndex integration ready
