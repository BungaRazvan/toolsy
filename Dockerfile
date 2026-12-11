# --- Stage 1: Build TypeScript & prune node_modules ---
FROM node:22-bookworm-slim AS builder

WORKDIR /app

ENV YOUTUBE_DL_SKIP_PYTHON_CHECK=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build \
 && npm prune --omit=dev \
 && rm -rf node_modules/@types \
 && find node_modules -type f \( -name "*.md" -o -name "*.ts" -o -name "*.map" -o -name "LICENSE*" -o -name "CHANGELOG*" \) -delete \
 && find node_modules -type d \( -name "test" -o -name "tests" -o -name "__tests__" -o -name "docs" -o -name "doc" \) -exec rm -rf {} + 2>/dev/null || true

# --- Stage 2: Runtime using pre-baked ARMv7 base image ---
FROM ghcr.io/bungarazvan/toolsy-base:bookworm-slim-armhf

WORKDIR /app

RUN apt-get update \
 && pip3 install --no-cache-dir --break-system-packages --no-build-isolation -U "yt-dlp[default]" \
 && apt-get purge -y --auto-remove python3-pip gcc libc6-dev \
 && rm -rf /var/lib/apt/lists/* /root/.cache /tmp/*

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/data
ENV NODE_ENV=production

LABEL org.opencontainers.image.source="https://github.com/bungarazvan/toolsy"