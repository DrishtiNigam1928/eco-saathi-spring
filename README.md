# Eco-Saathi (Spring Boot edition)

A smart-city complaint platform: citizens report civic problems with photos, voice and GPS; an AI step classifies and
routes each report to the right department; duplicates at the same spot are clustered and escalated; staff close
complaints only with geo-tagged, AI-checked proof photos.

This is a rebuild of the original Node/Express + Supabase backend as a **Spring Boot 3 modular monolith** (no
microservices) on **MySQL**. The React frontend and all API routes/JSON shapes are kept, with two small changes
(see "Frontend changes").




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
