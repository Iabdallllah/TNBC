# Build from the repository root:
#   docker build -f services/inference/Dockerfile .
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    BLIND_MODE=ON \
    PORT=8000

WORKDIR /app

RUN addgroup --system app && adduser --system --ingroup app app

COPY services/inference/requirements.lock /app/requirements.lock
RUN pip install --no-cache-dir -r /app/requirements.lock

COPY services/inference/app /app/app
COPY src/schemas/inference_response.schema.json /app/schemas/inference_response.schema.json
ENV INFERENCE_RESPONSE_SCHEMA_PATH=/app/schemas/inference_response.schema.json

# MODEL_PATH, MODEL_BUNDLE_PATH, and INFERENCE_ASSETS_PATH are injected/mounted
# at runtime only. No model weights are baked into this image.
USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
