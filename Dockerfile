FROM node:22-slim AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY web/ ./
RUN npm run build

FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr && rm -rf /var/lib/apt/lists/*
WORKDIR /bridge
COPY server/pyproject.toml server/
COPY server/app server/app
RUN pip install --no-cache-dir -e server
COPY content/glossary content/glossary
COPY --from=web /src/web/dist web/dist
RUN useradd --create-home bridge && mkdir /data && chown bridge /data
USER bridge
ENV BRIDGE_DATA=/data BRIDGE_PACKS=/bridge/web/dist/packs
VOLUME /data
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"
CMD ["python", "-m", "uvicorn", "--factory", "app.main:create_app", "--host", "0.0.0.0", "--port", "8000", "--app-dir", "server"]
