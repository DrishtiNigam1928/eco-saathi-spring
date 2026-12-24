# Eco-Saathi (Spring Boot edition)

A smart-city complaint platform: citizens report civic problems with photos, voice and GPS; an AI step classifies and
routes each report to the right department; duplicates at the same spot are clustered and escalated; staff close
complaints only with geo-tagged, AI-checked proof photos.

This is a rebuild of the original Node/Express + Supabase backend as a **Spring Boot 3 modular monolith** (no
microservices) on **MySQL**. The React frontend and all API routes/JSON shapes are kept, with two small changes
(see "Frontend changes").

> **Status: not yet compiled or run by the author's tooling.** The pure-Java logic package (`logic/`, 20 tests) was
> compiled and tested separately. Everything else (Spring, JPA, security, AI client, controllers) was written and
> reviewed by reading but has **not** been built with Maven. Run `mvn clean test` first and fix any errors it reports.

## Run it

1. Start MySQL (`docker compose up -d`) or point `DB_HOST/DB_USER/DB_PASSWORD` at your own server.
2. Backend (Java 17+, Maven): `cd backend && mvn clean test && mvn spring-boot:run` (port 8281).
   Optional settings go in `backend/.env` (see `.env.example`).
3. Frontend: `cd frontend && npm install && npm run dev` (port 4173; Vite proxies `/api`, `/report`, `/uploadVoice`,
   `/uploads` to port 8281).

Demo logins (only when `DEMO_DATA=true`, the default): super admin `admin@eco.com` / `123456`, department admins such
as `dept@eco.com` / `123456`. Citizens sign in with any phone number. For anything real set `DEMO_DATA=false` and
`ADMIN_PASSWORD` (8+ characters), and a `JWT_SECRET` (32+ characters).

## Architecture

```
web/        controllers + JSON error handler
service/    ComplaintService, ClusterService, AuthService, AdminService, NotificationService, FileStorageService
ai/         AiEngine: Gemini -> OpenAI (+Whisper) -> Ollama -> offline keyword rules, plain HTTP, no SDK
logic/      pure Java rules (no Spring): geo maths, EXIF GPS, categories, keyword analyser, stage rules, clustering
domain/ repository/ security/ config/
```

AI network calls are always made outside database transactions. With no API keys set, the offline keyword engine
still classifies and routes reports; resolution-proof checks fail closed (no AI vision = photo not accepted).

## Security fixes compared with the original

- Passwords are BCrypt hashes (were plain text); login is rate-limited (5 failures, 1-minute lock).
- Every protected route checks a signed JWT and the role on the **server** (was localStorage flags only).
- Citizen ownership comes from the token, not a phone number in the request body; department admins can only change
  their own department's complaints; the status actor is the logged-in name.
- Reporter phone numbers are masked for everyone but the owner and staff; the citizen lookup returns only name+phone.
- Uploads are whitelisted to real image/audio types and the server picks the extension (no uploaded HTML/SVG).
- API keys are read from the environment only; the Gemini key is sent in a header, not the URL.
- CORS is limited to `CORS_ORIGINS`; the hard-coded Supabase key and client were removed from the frontend.
- No real personal email/phone numbers in seed data.

## Frontend changes (minimal)

- `src/services/api.js`: stores the login token (`ecoToken`) and sends it as `Authorization: Bearer ...`.
- The four logout handlers also remove `ecoToken`.
- Removed the Supabase realtime subscription from `Home.jsx` (it already polls every 15 s), the Supabase client file
  and dependency. `package-lock.json` was removed; `npm install` regenerates it.

## Known limits (be upfront about these)

- **The citizen OTP is still fake**: the React app checks the hard-coded code `123456` on the client. Anyone who knows a
  phone number can sign in as that citizen until a real SMS OTP service is added.
- The token lives in `localStorage` (readable by any script on the page), the usual trade-off for a simple SPA.
- Uploaded files are public by URL (`/uploads/...`) so images display without a token.
- Clustering recomputes over all complaints (O(n^2)); fine for thousands, not millions.
- The legacy `POST /api/issues` redirect route was dropped.
- Behind a different host/port, set `CORS_ORIGINS`.
