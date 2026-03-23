#!/usr/bin/env bash
set -Eeuo pipefail

print_usage() {
  cat <<'EOF'
Usage:
  ./deploy.sh [options]

Options:
  --branch <name>      Deploy a specific git branch (default: current branch)
  --no-cache           Rebuild images without Docker layer cache
  --all-services       Build and restart all compose services
  --allow-dirty        Allow running when git working tree has local changes
  --skip-pull          Skip git pull step
  --skip-health        Skip container health/status checks
  -h, --help           Show this help
EOF
}

log() {
  printf '[deploy] %s\n' "$*"
}

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: command not found: $1" >&2
    exit 1
  fi
}

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$SCRIPT_DIR"
COMPOSE_FILE="$REPO_DIR/docker-compose.yml"

BRANCH=""
NO_CACHE=0
ALL_SERVICES=0
ALLOW_DIRTY=0
SKIP_PULL=0
SKIP_HEALTH=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch)
      BRANCH="${2:-}"
      if [[ -z "$BRANCH" ]]; then
        echo "Error: --branch requires a value" >&2
        exit 1
      fi
      shift 2
      ;;
    --no-cache)
      NO_CACHE=1
      shift
      ;;
    --all-services)
      ALL_SERVICES=1
      shift
      ;;
    --allow-dirty)
      ALLOW_DIRTY=1
      shift
      ;;
    --skip-pull)
      SKIP_PULL=1
      shift
      ;;
    --skip-health)
      SKIP_HEALTH=1
      shift
      ;;
    -h|--help)
      print_usage
      exit 0
      ;;
    *)
      echo "Error: unknown option: $1" >&2
      print_usage
      exit 1
      ;;
  esac
done

require_cmd git
require_cmd docker

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "Error: docker-compose.yml not found at $COMPOSE_FILE" >&2
  exit 1
fi

if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose -f "$COMPOSE_FILE")
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose -f "$COMPOSE_FILE")
else
  echo "Error: neither 'docker compose' nor 'docker-compose' is available" >&2
  exit 1
fi

cd "$REPO_DIR"

if [[ $ALLOW_DIRTY -eq 0 ]]; then
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "Error: git working tree is not clean. Commit/stash changes or use --allow-dirty." >&2
    exit 1
  fi
fi

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
TARGET_BRANCH="$CURRENT_BRANCH"
if [[ -n "$BRANCH" ]]; then
  TARGET_BRANCH="$BRANCH"
fi

log "Repository: $REPO_DIR"
log "Compose file: $COMPOSE_FILE"
log "Branch: $TARGET_BRANCH"

if [[ $SKIP_PULL -eq 0 ]]; then
  log "Fetching latest code..."
  git fetch --all --prune

  if [[ "$CURRENT_BRANCH" != "$TARGET_BRANCH" ]]; then
    log "Checking out branch: $TARGET_BRANCH"
    git checkout "$TARGET_BRANCH"
  fi

  log "Pulling latest commits..."
  git pull --ff-only origin "$TARGET_BRANCH"
else
  log "Skipping git pull"
fi

SERVICES=(backend frontend)
if [[ $ALL_SERVICES -eq 1 ]]; then
  SERVICES=()
fi

if [[ ${#SERVICES[@]} -eq 0 ]]; then
  log "Building all services..."
else
  log "Building services: ${SERVICES[*]}"
fi

if [[ $NO_CACHE -eq 1 ]]; then
  if [[ ${#SERVICES[@]} -eq 0 ]]; then
    "${COMPOSE[@]}" build --no-cache
  else
    "${COMPOSE[@]}" build --no-cache "${SERVICES[@]}"
  fi
else
  if [[ ${#SERVICES[@]} -eq 0 ]]; then
    "${COMPOSE[@]}" build
  else
    "${COMPOSE[@]}" build "${SERVICES[@]}"
  fi
fi

if [[ ${#SERVICES[@]} -eq 0 ]]; then
  log "Starting all services..."
  "${COMPOSE[@]}" up -d --remove-orphans
else
  log "Starting services: ${SERVICES[*]}"
  "${COMPOSE[@]}" up -d --remove-orphans "${SERVICES[@]}"
fi

log "Current compose status:"
"${COMPOSE[@]}" ps

if [[ $SKIP_HEALTH -eq 0 ]]; then
  log "Checking container status..."
  TARGET_CHECK_SERVICES=("${SERVICES[@]}")
  if [[ ${#TARGET_CHECK_SERVICES[@]} -eq 0 ]]; then
    mapfile -t TARGET_CHECK_SERVICES < <("${COMPOSE[@]}" ps --services)
  fi

  for svc in "${TARGET_CHECK_SERVICES[@]}"; do
    cid="$("${COMPOSE[@]}" ps -q "$svc")"
    if [[ -z "$cid" ]]; then
      echo "Error: service '$svc' container not found" >&2
      exit 1
    fi

    status="$(docker inspect -f '{{.State.Status}}' "$cid")"
    health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$cid")"
    log "Service '$svc' -> status=$status, health=$health"

    if [[ "$status" != "running" ]]; then
      echo "Error: service '$svc' is not running" >&2
      exit 1
    fi
    if [[ "$health" == "unhealthy" ]]; then
      echo "Error: service '$svc' is unhealthy" >&2
      exit 1
    fi
  done
fi

log "Deploy completed successfully."
