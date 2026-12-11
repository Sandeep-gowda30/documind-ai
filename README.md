# DocuMind AI – Chat With Your Documents

**An AI-powered document assistant that lets users upload PDFs, ask questions in natural language, and receive context-aware answers with source citations.**

DocuMind AI is a full-stack application built using Next.js, Express, TypeScript, PostgreSQL and Google Gemini. It uses Retrieval-Augmented Generation (RAG) to retrieve relevant document content before generating answers, helping users understand their documents without manually searching through lengthy files.

---

## Application Overview

DocuMind AI allows users to maintain their own document collections and interact with their content through an AI-powered conversational interface.

### Screenshots

#### 1. Application Overview
![Application Overview](screenshots/Overview.png)

#### 2. Dashboard
![Dashboard](screenshots/dashboard.png)

#### 3. Document Upload
![Document Upload](screenshots/document-upload.png)

#### 4. AI Chat and Generated Answers
![AI Chat](screenshots/chat-answer.png)

#### 5. Source Citations
![Source Citations](screenshots/source-citations.png)

---

## Key Features

- **User Authentication:** User registration, login and authenticated access to documents.
- **PDF Upload:** Upload PDF documents for text extraction and processing.
- **Document Management:** Manage uploaded documents, including replacement and deletion.
- **AI-Powered Conversations:** Ask natural-language questions about uploaded documents.
- **Retrieval-Augmented Generation:** Retrieve relevant document chunks and provide them as context to the language model.
- **Source Citations:** Display supporting document references and excerpts alongside generated answers.
- **Document Isolation:** Associate documents and their extracted content with the respective authenticated user.
- **Conversation Experience:** Interact with document content through a conversational interface.
- **Docker Support:** Run the frontend, backend and PostgreSQL database using Docker Compose.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, React 19 |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Language | TypeScript |
| Database | PostgreSQL |
| AI Model | Google Gemini |
| Embeddings | Gemini Embedding |
| Document Processing | PDF text extraction |
| Retrieval | Hybrid lexical and vector similarity retrieval |
| Authentication | JWT and password hashing |
| Containerization | Docker and Docker Compose |

### AI Configuration

- Chat model: `gemini-2.5-flash`
- Embedding model: `gemini-embedding-001`

The embedding model converts document chunks into vector representations that support semantic retrieval.

---

## System Architecture

The application follows a frontend-backend architecture with PostgreSQL as its persistent database.

```text
                  USER
                    |
                    v
          NEXT.JS FRONTEND
          (React + Tailwind)
                    |
                    v
             EXPRESS API
              (TypeScript)
                    |
          +---------+---------+
          |         |         |
          v         v         v
       AUTH      DOCUMENT    CHAT
       SERVICE   SERVICE     SERVICE
          |         |         |
          |         v         |
          |     PDF TEXT      |
          |     EXTRACTION    |
          |         |         |
          |         v         |
          |     CHUNKING      |
          |         |         |
          |         v         |
          |     EMBEDDINGS    |
          |         |         |
          v         v         v
             POSTGRESQL
                    |
                    v
             RAG RETRIEVAL
                    |
                    v
              GOOGLE GEMINI
                    |
                    v
          ANSWER + CITATIONS
                    |
                    v
             FRONTEND UI
```

---

## How RAG Works

DocuMind AI uses Retrieval-Augmented Generation to answer questions based on the contents of uploaded documents.

### 1. Document Upload

The authenticated user uploads a PDF through the frontend. The backend receives the file and validates it before processing.

### 2. Text Extraction

Text is extracted from the uploaded PDF so that the document content can be processed.

### 3. Text Cleaning and Chunking

Extracted content is cleaned and divided into smaller, manageable chunks. Word-aware chunking helps preserve readable text segments.

### 4. Embedding Generation

The application generates vector embeddings for the document chunks using Google's Gemini embedding model.

### 5. Storage

Document information, ownership details and extracted chunks are stored in PostgreSQL.

### 6. Retrieval

When a user asks a question, the backend retrieves relevant document chunks using lexical and vector similarity.

### 7. Answer Generation

The retrieved content is provided to Gemini as supporting context. The model generates an answer grounded in the available document information.

### 8. Source Citations

Relevant source information is returned with the answer so that users can inspect the supporting document content.

---

## Project Structure

```text
documind-ai/
│
├── apps/
│   │
│   ├── api/
│   │   ├── src/
│   │   │   ├── ai.ts
│   │   │   ├── auth.ts
│   │   │   ├── config.ts
│   │   │   ├── db.ts
│   │   │   ├── index.ts
│   │   │   └── rag.ts
│   │   │
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   │   ├── globals.css
│       │   │   ├── layout.tsx
│       │   │   └── page.tsx
│       │   │
│       │   └── lib/
│       │       └── api.ts
│       │
│       ├── Dockerfile
│       ├── package.json
│       ├── next.config.ts
│       └── tailwind.config.ts
│
├── screenshots/
│   ├── Overview.png
│   ├── dashboard.png
│   ├── document-upload.png
│   ├── chat-answer.png
│   └── source-citations.png
│
├── storage/
│   └── .gitkeep
│
├── docker-compose.yml
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── CLAUDE.md
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following:

- Node.js 22 or later
- npm
- Docker Desktop
- Docker Compose
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/Sandeep-gowda30/documind-ai.git
```

### 2. Navigate to the Project

```bash
cd documind-ai
```

### 3. Configure Environment Variables

Create a local `.env` file using the provided example.

Windows CMD:

```cmd
copy .env.example .env
```

Update the environment variables:

```env
POSTGRES_PASSWORD=your_database_password

DATABASE_URL=postgresql://documind:your_database_password@db:5432/documind

JWT_SECRET=your_secure_random_secret

GEMINI_API_KEY=your_google_gemini_api_key

GEMINI_CHAT_MODEL=gemini-2.5-flash

GEMINI_EMBEDDING_MODEL=gemini-embedding-001

WEB_ORIGIN=http://localhost:3000

API_PORT=4000

STORAGE_DIR=/app/storage

MAX_FILE_MB=20

API_BASE_URL=http://localhost:4000
```

Replace the example credentials with your own values. Never commit your actual `.env` file or API keys.

### 4. Start the Application

Make sure Docker Desktop is running.

Run:

```bash
docker compose up --build -d
```

This command builds and starts the frontend, backend and PostgreSQL services.

### 5. Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend Health | http://localhost:4000/health |

### 6. View Application Logs

```bash
docker compose logs -f
```

To stop the application:

```bash
docker compose down
```

To stop the application and remove its containers:

```bash
docker compose down
```

The named Docker volumes are retained when using this command.

---

## Database Design

The PostgreSQL database maintains the application's user and document information.

### Users

Stores registered user information and authentication-related data.

### Documents

Stores document metadata, ownership information and document details.

### Chunks

Stores extracted document chunks and their corresponding embedding information for retrieval.

The database uses user and document relationships to associate document content with its owner.

---

## Security Considerations

Security is important because uploaded documents may contain private information.

The application includes:

- JWT-based authentication.
- Password hashing.
- Authenticated API access.
- User-specific document ownership.
- User-scoped document retrieval.
- File size validation.
- Environment-based secret configuration.
- Instructions to treat retrieved document content as untrusted input rather than executable instructions.

Document access must always be validated against the authenticated user's identity.

---

## Engineering Decisions and Trade-offs

### 1. Retrieval-Augmented Generation

Rather than sending entire documents to the language model, the application retrieves relevant chunks and uses them as context.

**Reason:** This reduces unnecessary context and makes it easier to provide source references for generated answers.

### 2. PostgreSQL

PostgreSQL was selected as the persistent database for users, documents and extracted content.

**Reason:** It provides relational data management and supports structured document ownership relationships.

### 3. Chunk-Based Processing

Documents are divided into smaller text segments before embedding generation.

**Reason:** Smaller chunks improve retrieval granularity and help provide more focused context to the model.

### 4. Hybrid Retrieval

Lexical and vector similarity are combined during retrieval.

**Reason:** Semantic similarity helps identify related concepts, while lexical matching helps retrieve content containing important terms.

### 5. Docker Compose

Docker Compose manages the frontend, backend and database services.

**Reason:** It provides a repeatable local environment and a single-command startup process.

---

## What Was Deliberately Not Built

The first version focuses on the essential document-question-answering workflow.

The following capabilities were not included in this version:

- OCR for scanned PDFs.
- Advanced extraction and reconstruction of complex PDF tables.
- Support for multiple document formats beyond the implemented PDF workflow.
- Team-based document sharing and collaborative workspaces.
- Advanced document analytics and visualization.
- Production-scale background job processing.
- Advanced monitoring and observability.

These features were left out to keep the initial implementation focused on authentication, PDF processing, document retrieval and grounded question answering.

---

## Known Risks and Limitations

1. **PDF extraction:** Complex tables, scanned documents and unusual layouts may not preserve their original structure during text extraction.
2. **AI reliability:** Generated answers can still be incomplete or incorrect, even when relevant context is retrieved.
3. **Retrieval quality:** Poorly extracted text or ambiguous questions can reduce retrieval accuracy.
4. **Document size:** Large documents can increase processing time, embedding costs and storage requirements.
5. **External service dependency:** Gemini availability, rate limits and API usage costs can affect application availability.
6. **Production storage:** Uploaded files require persistent storage, access controls, backups and a defined deletion lifecycle.
7. **Security:** Production deployment requires further validation of authentication, access isolation, secret management and data deletion.

The system should be treated as an assistance tool. Important decisions should be verified against the original documents.

---

## AI-Assisted Development

AI tools were used as development assistants during implementation and troubleshooting.

### Development Tools

- Claude Code / AI coding assistance
- ChatGPT
- GitHub for version control
- Visual Studio Code

### AI Instructions

The repository includes `CLAUDE.md`, which provides project context and development guidance.

AI assistance was used for implementation support, debugging, code review and troubleshooting. The application architecture, integration and testing were handled as part of the project development process.

### Example of an Issue Detected During Testing

During PDF upload testing, extracted PDF content containing null characters caused PostgreSQL to reject the text with an invalid UTF-8 byte sequence error.

The issue was identified through backend logs and traced to the extracted document content.

The text-cleaning process was updated to remove null and unsupported control characters before storing the content in PostgreSQL.

This demonstrated the importance of validating AI-assisted implementation through actual document uploads and backend testing instead of relying only on generated code.

---

## Testing

The application was tested using different uploaded PDF documents and natural-language questions.

The testing process included:

- User registration and login.
- PDF upload.
- PDF text extraction.
- Document indexing.
- Question answering.
- Retrieval of relevant document content.
- Display of source citations.
- Testing with different document content.
- Handling of extracted text containing unsupported characters.

The application was also tested locally using Docker Compose.

---

## Future Improvements

- OCR integration for scanned PDFs.
- Better preservation of PDF tables and structured layouts.
- Support for DOCX and other document formats.
- Improved retrieval ranking and relevance evaluation.
- Background processing for large documents.
- More comprehensive deletion and retention verification.
- Automated integration and security tests.
- Production monitoring, logging and backups.

---

## Running the Project

The repository can be cloned and started locally using Docker Compose:

```bash
git clone https://github.com/Sandeep-gowda30/documind-ai.git
cd documind-ai
docker compose up --build -d
```

Before starting, configure the required environment variables as described above.

---

## Repository

**GitHub:** https://github.com/Sandeep-gowda30/documind-ai

---

## License

This project was developed as a software engineering take-home assignment. No open-source reuse license is granted by this repository unless a separate license is added.

---

**DocuMind AI – Making document understanding simpler through AI.**