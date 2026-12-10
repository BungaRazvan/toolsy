#!/usr/bin/env bash
set -euo pipefail

export DOCKER_BUILDKIT=1
IMAGE_TAG="ghcr.io/bungarazvan/toolsy:armhf"

docker buildx build \
  --platform linux/arm/v7 \
  --cache-from=type=local,src=.buildx-cache \
  --cache-to=type=local,dest=.buildx-cache-new,mode=max \
  --push \
  -t "$IMAGE_TAG" .

rm -rf .buildx-cache
mv .buildx-cache-new .buildx-cache