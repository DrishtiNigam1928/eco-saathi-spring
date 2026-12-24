# Eco-Saathi

AI-assisted civic complaint platform. Citizens report local issues (potholes, sewage leaks, broken streetlights and more) with a photo, the system categorises the complaint and routes it to the right municipal department, and the issue can only be closed with verified proof.

## Features

- **AI complaint analysis:** Gemini Vision reads the photo and text to detect the category and route the complaint to one of 7 departments.
- **Resilient AI chain:** Gemini, then OpenAI, then local Ollama, then offline keyword rules. The app keeps working if a provider is down.
- **Proof-based closing:** a department can resolve a complaint only after uploading a photo that passes three checks: GPS within 250 m of the complaint, EXIF location metadata, and an AI vision audit that fails closed.
- **Duplicate clustering:** reports within 150 m of each other are grouped, and priority rises with the number of reports.
- **Role-based access:** citizens, department admins (scoped to their own department) and a super admin, with JWT authentication.
- **Staged status workflow** with audit logs and department notifications.
- **Admin analytics:** per-department stats and an overview dashboard.
- **Privacy:** phone numbers are masked for anyone who is not the owner or an admin.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Java 17, Spring Boot 3.3, Spring Security, Spring Data JPA (Hibernate) |
| Auth | Stateless JWT (jjwt), BCrypt |
| Database | MySQL 8.4 (Docker), H2 for tests |
| AI | Gemini (LLM and Vision), OpenAI, Ollama, called over `java.net.http.HttpClient` |
| Frontend | React, Vite |
| Testing | JUnit 5, MockMvc |
| DevOps | Docker Compose |

## Architecture

A modular monolith:

```
backend/src/main/java/com/ecosaathi/
  web/         REST controllers, request forms, error handling
  service/     complaint, admin, auth, notification, clustering, file storage
  ai/          provider clients and the fallback chain
  logic/       pure-Java rules: geo, EXIF, keyword analysis, stage rules, clustering
  domain/      JPA entities
  repository/  Spring Data repositories
  security/    JWT filter and token service
  config/      security, CORS, data seeding
```

AI network calls run outside database transactions so slow providers never hold DB connections.

## Getting Started

### Prerequisites
Java 17, Maven, Node 18+, Docker.

### 1. Start MySQL
```bash
docker compose up -d
```
MySQL runs on `localhost:3381`. Adminer (DB viewer) is on `localhost:8282`.

### 2. Configure the backend
```bash
cd backend
cp .env.example .env
```
Edit `backend/.env`:

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | long random string used to sign tokens |
| `DB_PASSWORD` | must match the MySQL password in Docker |
| `GEMINI_API_KEY` | key from Google AI Studio (enables photo AI) |
| `GEMINI_MODEL` | Gemini model name, e.g. a current flash model |
| `DEMO_DATA` | `true` to seed demo users for local testing |
| `ADMIN_PASSWORD` | required (8+ characters) when `DEMO_DATA=false` |

`OPENAI_API_KEY` and Ollama settings are optional extras for the fallback chain. Without any AI key the app falls back to keyword rules, which cannot read photos.

### 3. Run the backend
Run it from inside `backend/` so the `.env` file is picked up:
```bash
mvn spring-boot:run
```
API runs on `http://localhost:8281`.

### 4. Run the frontend
```bash
cd frontend
npm install
npm run dev
```
App runs on `http://localhost:4173`.

### Demo accounts
With `DEMO_DATA=true`, accounts such as `admin@eco.com` and `dept@eco.com` are created with password `123456`. Turn demo data off for any real deployment.

## Testing
```bash
cd backend
mvn clean test
```
26 tests cover the clustering, geo, EXIF and keyword logic, plus MockMvc tests for authentication and access control.

## Main API Routes

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/login` | Log in, returns a JWT |
| POST | `/api/ai/analyze` | AI analysis of a photo and text |
| POST | `/report` | Submit a complaint (up to 3 photos) |
| GET | `/api/issues` | List complaints with filters |
| PATCH | `/api/issues/{id}/status` | Update status (department scoped, proof required to resolve) |
| GET | `/api/admin/analytics/overview` | Admin analytics |
| GET | `/api/health` | Health check |

## Security Notes

- Secrets live only in environment variables or `backend/.env`, which is git-ignored.
- Uploads are limited by type, and the server picks the file extension.
- Authorization is enforced on the server, including department scoping and ownership checks.
- CORS is limited to the configured frontend origin.

## Known Limitations

- Citizen login uses a client-side OTP placeholder. Production use needs a server-side SMS OTP.
- The token is stored in `localStorage`. An httpOnly cookie would be safer.
- Uploaded images are served by public URL.
- Duplicate clustering is O(n²), which is fine for city-scale demos but would need spatial indexing at larger scale.
