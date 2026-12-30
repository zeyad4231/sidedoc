# Stage 1: build the frontend
FROM node:22-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Python app that serves the API and the built frontend
FROM python:3.13-slim
WORKDIR /srv/backend
ENV PYTHONUNBUFFERED=1 STATIC_DIR=/srv/static
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY --from=frontend /build/dist /srv/static
RUN useradd --create-home sidedoc && mkdir /data && chown sidedoc /data
USER sidedoc
# Used only when DATABASE_URL isn't set at runtime.
ENV DATABASE_URL=sqlite:////data/sidedoc.db
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
