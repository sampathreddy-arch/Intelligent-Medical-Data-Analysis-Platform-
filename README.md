# MEDIATRIX

MEDIATRIX is an educational linear algebra workbench for exploring medical-style datasets, vectors, matrices, transformations, eigenvalues, SVD, and polynomial modelling. It is for mathematical education only and is not a medical diagnostic tool.

## Requirements

- Node.js
- Python 3 (available as `python` on Windows or `python3` on macOS/Linux)

## Setup

Install the JavaScript dependencies:

```sh
npm install --legacy-peer-deps
```

The legacy peer-dependency option is currently needed to resolve the Vite/esbuild peer dependency versions in this project.

Install the Python engine dependencies:

```sh
python -m pip install -r backend/requirements.txt
```

On macOS/Linux, use `python3 -m pip` if `python` is not available.

The server loads environment variables from `.env` using `dotenv`. Copy `.env.example` to `.env` and add rotated provider keys to enable the optional AI API endpoints:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env`. Keep real keys in `.env`; do not commit them. These endpoints use only their submitted prompt or search query; they do not receive dataset rows.

- `GEMINI_API_KEY` enables `POST /api/ai/explain`.
- `JINA_API_KEY` enables `POST /api/ai/search`.
- AI provider endpoints are limited to 10 requests per client IP per minute.
- The port defaults to `3000`; set `PORT` in `.env` to use a different port.

Restart the server after changing `.env`. Provider keys previously pasted into chat should be revoked and replaced before use.

## Run locally

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Check the Python engine at [http://localhost:3000/api/health](http://localhost:3000/api/health).

## Validation

```sh
npm run lint
npm run build
python -m pytest -q
```

The Python tests can also be run with `python3 -m pytest -q` on macOS/Linux.

# Intelligent-Medical-Data-Analysis-Platform-
