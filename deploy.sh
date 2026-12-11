#!/usr/bin/env bash
set -euo pipefail

cd /home/pi/projects/toolsy

echo "Pulling latest image from GHCR..."
docker compose pull

echo "Starting all services..."
docker compose up -d --force-recreate

echo "Cleaning unused images..."
docker image prune -f

echo "Done."