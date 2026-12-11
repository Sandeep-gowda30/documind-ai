# DocuMind AI – Chat With Your Documents

DocuMind AI is an AI-powered document question-answering application that allows users to upload PDF documents, ask questions in natural language, and receive context-aware answers supported by relevant document passages and page-level citations.

The application uses Retrieval-Augmented Generation (RAG) to retrieve relevant information from uploaded documents before generating answers with Google Gemini.

## Features

- **User Authentication:** Secure signup and login with password hashing and JWT authentication.
- **PDF Upload:** Upload and manage PDF documents.
- **Document Processing:** Extract text from PDF documents and divide it into manageable chunks.
- **AI-Powered Embeddings:** Generate document and query embeddings using Google Gemini.
- **Semantic Search:** Retrieve relevant passages using vector similarity.
- **Hybrid Retrieval:** Combine semantic similarity with keyword matching.
- **Document Question Answering:** Ask questions about uploaded documents using natural language.
- **Source Citations:** Display relevant document names, page numbers, and supporting passages.
- **Document Management:** View, download, replace, and delete uploaded documents.
- **Document Isolation:** Retrieve information according to the authenticated user and selected document.
- **Responsive Interface:** Modern interface designed for desktop and mobile devices.
- **Docker Support:** Run the application and its services using Docker Compose.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| AI Integration | Google Gemini API |
| Embeddings | Gemini Embedding Model |
| Retrieval | RAG, Cosine Similarity, Hybrid Search |
| Authentication | JWT, bcrypt |
| PDF Processing | pdf-parse |
| Containerization | Docker, Docker Compose |

## System Architecture

```text
                USER
                  |
                  v
          Next.js Frontend
                  |
                  v
          Express.js API
                  |
          +-------+-------+
          |               |
          v               v
    PostgreSQL       PDF Processing
          |               |
          |               v
          |        Text Extraction
          |               |
          |               v
          |         Text Chunking
          |               |
          |               v
          |       Gemini Embeddings
          |               |
          +-------+-------+
                  |
                  v
           RAG Retrieval
                  |
                  v
         Google Gemini AI
                  |
                  v
       Grounded Answer + Sources
                  |
                  v
          Next.js Frontend
```

## RAG Workflow

1. The user uploads a PDF document.
2. The backend extracts text from the PDF.
3. Extracted content is cleaned and divided into smaller text chunks.
4. Gemini generates embeddings for the document chunks.
5. The embeddings and corresponding text are stored in PostgreSQL.
6. When a user asks a question, the system generates a query embedding.
7. Relevant passages are retrieved using semantic similarity and keyword matching.
8. Retrieved passages are provided to Gemini as supporting evidence.
9. Gemini generates an answer using the retrieved document content.
10. The application displays the answer with source passages and page references.

## Project Structure

```text
documind-ai/
│
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── auth.ts
│   │   │   ├── config.ts
│   │   │   ├── db.ts
│   │   │   ├── ai.ts
│   │   │   └── rag.ts
│   │   └── Dockerfile
│   │
│   └── web/
│       ├── src/
│       │   └── app/
│       ├── package.json
│       └── Dockerfile
│
├── docker-compose.yml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

Install the following before running the project:

- Node.js 22 or later
- Docker Desktop
- Git
- Google Gemini API key

## Environment Configuration

Create a `.env` file in the project root.

Configure the following environment variables using your own values:

```env
POSTGRES_PASSWORD=your_secure_database_password

DATABASE_URL=postgresql://documind:your_secure_database_password@db:5432/documind

JWT_SECRET=your_long_random_secret_at_least_32_characters

GEMINI_API_KEY=your_gemini_api_key

GEMINI_CHAT_MODEL=gemini-2.5-flash

GEMINI_EMBEDDING_MODEL=gemini-embedding-001

WEB_ORIGIN=http://localhost:3000

API_PORT=4000

STORAGE_DIR=/app/storage

MAX_FILE_MB=20

API_BASE_URL=http://localhost:4000
```

Never commit your actual `.env` file or API credentials to GitHub.

## Running with Docker

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Navigate to the project directory:

```bash
cd documind-ai
```

Create and configure the `.env` file.

Build and start the application:

```bash
docker compose up --build -d
```

Check running containers:

```bash
docker compose ps
```

View API logs:

```bash
docker compose logs -f api
```

View frontend logs:

```bash
docker compose logs -f web
```

Stop the application:

```bash
docker compose down
```

## Application URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:4000 |
| API Health Check | http://localhost:4000/health |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/signup` | Register a new user |
| POST | `/auth/login` | Authenticate a user |
| GET | `/me` | Retrieve current user information |
| GET | `/documents` | List uploaded documents |
| POST | `/documents` | Upload and process a PDF |
| GET | `/documents/:id/file` | Download a document |
| DELETE | `/documents/:id` | Delete a document |
| POST | `/chat` | Ask questions about documents |
| GET | `/health` | Check API availability |

Authenticated endpoints require a valid JWT bearer token.

## Security

- Passwords are hashed before database storage.
- JWT authentication protects application routes.
- Document queries are scoped to the authenticated user.
- Selected-document retrieval is supported.
- Uploaded documents are stored in application storage rather than exposed as public files.
- Environment variables are used for sensitive configuration.

## Testing

The application can be tested using:

- User registration and login.
- Uploading multiple PDF documents.
- Asking questions about document content.
- Retrieving answers with source citations.
- Checking page-level references.
- Testing selected-document retrieval.
- Downloading and deleting documents.
- Verifying document access across different user accounts.

## Future Enhancements

- OCR support for scanned PDF documents.
- Advanced document comparison.
- Additional document formats.
- Improved retrieval optimization for larger document collections.
- Conversation history and chat management.

## License

This project was developed as a software engineering assignment. Add an appropriate license before permitting external reuse.

---

**DocuMind AI – Making document understanding simpler through AI.**