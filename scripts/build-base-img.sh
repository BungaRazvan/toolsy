#!/usr/bin/env bash
set -euo pipefail

export DOCKER_BUILDKIT=1

cat ~/.ghcr_token | docker login ghcr.io -u bungarazvan --password-stdin

docker buildx build \
  --platform linux/arm/v7 \
  -f Dockerfile.base \
  -t ghcr.io/bungarazvan/toolsy-base:bookworm-slim-armhf \
  --push .