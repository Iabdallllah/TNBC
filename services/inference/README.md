# Inference Service

FastAPI inference service for the TNBC research companion. It is read-only, stateless, and has no database or user accounts.

## Endpoints

- `GET /health` -> `{"status":"ok","blind_mode":"ON|OFF","model_version":"...","timestamp_utc":"..."}`
- `POST /api/v1/infer` -> guarded single-agent AUC prediction (only when `BLIND_MODE=OFF`).

## Security defaults

- `BLIND_MODE=ON` is the default and fails closed with `503 BLIND_MODE_ACTIVE` before any weights are touched.
- During blind mode the Space must stay **private or stopped**, with no weights uploaded.
- No IP address, SMILES string, molecule name, request body, or stack trace is logged.
- In-memory rate limit: 20 requests/minute per client IP. Nothing is persisted.
- RDKit parsing/fingerprinting runs in an isolated subprocess with a 3-second timeout.
- The overall request is bounded by a 5-second timeout.
- CORS is restricted to `ALLOWED_ORIGINS`; credentials are disabled.

## Environment

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `BLIND_MODE` | no | `ON` | Fail-closed blind guard. |
| `MODEL_PATH` | only when OFF | none | Runtime-mounted `model.cbm`. Never baked into the image. |
| `MODEL_BUNDLE_PATH` | only when OFF | none | Runtime-mounted `model_bundle.joblib`. |
| `INFERENCE_ASSETS_PATH` | only when OFF | none | Runtime-mounted private inference assets. |
| `MODEL_VERSION` | no | `v1.0-paper` | Allowed model identifier. |
| `ALLOWED_ORIGINS` | no | localhost dev origins | Comma-separated CORS allow-list. |
| `RATE_LIMIT_PER_MINUTE` | no | `20` | In-memory per-IP limit. |
| `RDKIT_TIMEOUT_SECONDS` | no | `3` | Isolated worker timeout. |
| `REQUEST_TIMEOUT_SECONDS` | no | `5` | Overall request timeout. |
| `MAX_SMILES_LENGTH` | no | `500` | Input length cap. |
| `MAX_HEAVY_ATOMS` | no | `100` | RDKit heavy-atom cap. |
| `MAX_MOLECULAR_WEIGHT` | no | `1500` | Molecular-weight cap (Da). |
| `OOD_TANIMOTO_THRESHOLD` | no | `0.4` | OOD flag threshold. |
| `MAX_REQUEST_BODY_BYTES` | no | `8192` | Request-body cap. |
| `REFERENCE_COMPOUNDS_PATH` | no | bundled public JSON | CTRPv2 chemistry reference. |
| `CELL_LINES_PATH` | no | bundled public JSON | Supported cell-line metadata. |
| `INFERENCE_RESPONSE_SCHEMA_PATH` | no | repo schema in dev, `/app/schemas` in Docker | Response contract. |
| `LOG_LEVEL` | no | `INFO` | Structured log level. |

Never set `MODEL_PATH` to a tracked repository path. Use a private volume or secret mount.

## Local development

From the repository root:

```bash
.venv/bin/uvicorn services.inference.app.main:app --reload --port 8000
```

For contract tests with the frozen model, point `MODEL_PATH`, `MODEL_BUNDLE_PATH`, and `INFERENCE_ASSETS_PATH` at `private_sealed/` in a temporary test environment with `BLIND_MODE=OFF`. Do not copy those files into this directory.

## Docker

Build from the repository root so the response schema can be copied:

```bash
docker build -f services/inference/Dockerfile -t tnbc-inference .
docker run --rm -p 8000:8000 \
  -e BLIND_MODE=ON \
  tnbc-inference
```

The image contains no model weights. Mount them at runtime only.

## Hugging Face Spaces (Free CPU)

1. Create a Docker Space. While `BLIND_MODE=ON`, keep it **private or stopped**.
2. Do not upload `model.cbm`, `model_bundle.joblib`, or `inference_assets.json`.
3. Set `BLIND_MODE=ON` until the approved unblinding workflow completes.
4. After `BLIND_MODE=OFF` is approved, mount the private artifacts through Secrets/volumes and make the Space public.
5. Point the static frontend at the Space URL only after unblinding.

## Tests

From the repository root:

```bash
.venv/bin/python -m pytest tests/api
```
