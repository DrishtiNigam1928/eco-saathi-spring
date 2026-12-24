# Eco-Saathi (Spring Boot edition)

A smart-city complaint platform: citizens report civic problems with photos, voice and GPS; an AI step classifies and
routes each report to the right department; duplicates at the same spot are clustered and escalated; staff close
complaints only with geo-tagged, AI-checked proof photos.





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

- `src/services/api.js`: stores the login token (`ecoToken`) and sends it as `Authorization: Bearer ...`.
- The four logout handlers also remove `ecoToken`.
- Removed the Supabase realtime subscription from `Home.jsx` (it already polls every 15 s), the Supabase client file
  and dependency. `package-lock.json` was removed; `npm install` regenerates it.

