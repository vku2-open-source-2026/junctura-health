#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Junctura Contributors
# SPDX-License-Identifier: Apache-2.0
#
# Level-3 acceptance of the Junctura Suite 2026.12 on a disposable host:
# DX-OS under the shared flock, the Workspace with the Health pack, and the five
# Health apps from their sibling checkouts on loopback ports 5280-5285.
#
#   bash scripts/suite-acceptance.sh              full run, then tear every jx- stack down
#   bash scripts/suite-acceptance.sh --self-check offline validation only; no Docker
#   KEEP_STACKS=1 bash scripts/suite-acceptance.sh
#
# DX-OS is started and operated only through its isolated `scripts/dev-stack.sh`
# under /tmp/jx-stack.lock. Secrets live under .junctura/suite/<run>/ (mode 0600)
# and no token, password or secret value is printed or written to evidence.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DXOS_DIR=${DXOS_DIR:-$HOME/jx-acc-dxos}
DXOS_PORT=${DXOS_PORT:-18080}
WORKSPACE_DIR=${WORKSPACE_DIR:-$HOME/junctura-workspace}
HEALTH_DIR=${HEALTH_DIR:-$ROOT}
CLINIC_DIR=${CLINIC_DIR:-$HOME/junctura-clinic}
HOSPITAL_DIR=${HOSPITAL_DIR:-$HOME/junctura-hospital}
MYHEALTH_DIR=${MYHEALTH_DIR:-$HOME/junctura-myhealth}
PHARMACY_DIR=${PHARMACY_DIR:-$HOME/junctura-pharmacy}
INSURANCE_DIR=${INSURANCE_DIR:-$HOME/junctura-insurance}
PORT_START=${SUITE_PORT_START:-5280}
WORKSPACE_PORT=${WORKSPACE_PORT:-$((PORT_START))}
WORKSPACE_API_PORT=${WORKSPACE_API_PORT:-$((PORT_START + 10))}
CLINIC_PORT=${CLINIC_PORT:-$((PORT_START + 1))}
HOSPITAL_PORT=${HOSPITAL_PORT:-$((PORT_START + 2))}
MYHEALTH_PORT=${MYHEALTH_PORT:-$((PORT_START + 3))}
PHARMACY_PORT=${PHARMACY_PORT:-$((PORT_START + 4))}
INSURANCE_PORT=${INSURANCE_PORT:-$((PORT_START + 5))}
TENANT=${JUNCTURA_SUITE_TENANT:-production}
COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-jx-hl-l3-acc}
RUN_ID=${RUN_ID:-$(date -u +%Y%m%dT%H%M%SZ)}
EVIDENCE_DIR=${EVIDENCE_DIR:-$ROOT/evidence/$RUN_ID}
SECRET_DIR=${SECRET_DIR:-$ROOT/.junctura/suite/$RUN_ID}
STACK_LOCK=${STACK_LOCK:-/tmp/jx-stack.lock}
KEEP_STACKS=${KEEP_STACKS:-0}
FLOCK=${FLOCK:-flock}

DXOS_URL=${DXOS_URL:-http://127.0.0.1:$DXOS_PORT}
WORKSPACE_ORIGIN=${WORKSPACE_ORIGIN:-http://127.0.0.1:$WORKSPACE_PORT}
DXOS_UP=0
COMPOSE_UP=0
OVERALL=0
WORKSPACE_CONFIG=0
WORKSPACE_PACK_CONTRACT=""

usage() {
  sed -n '4,17p' "$0" | sed 's/^# \{0,1\}//'
}

die() {
  echo "suite-acceptance: $*" >&2
  exit 2
}

note() {
  printf '%s\n' "$*" | tee -a "$EVIDENCE_DIR/run.log"
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || die "missing command: $1"
}

record_result() {
  printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" >>"$EVIDENCE_DIR/results.tsv"
}

self_check() {
  require_command node
  require_command bash
  bash -n "$ROOT/scripts/suite-acceptance.sh"
  node --check "$ROOT/scripts/suite-acceptance.mjs"
  node "$ROOT/scripts/suite-acceptance.mjs" --phase self-check --root "$ROOT"
  node "$ROOT/scripts/suite-acceptance.mjs" --phase pack-contract --root "$ROOT" >/dev/null
  echo "self-check OK"
  exit 0
}

check_compose_storage() {
  note "checking compose.suite.yaml declares no data volume (Tier 3 apps keep no local state)"
  if node "$ROOT/scripts/suite-acceptance.mjs" --phase compose-storage --root "$ROOT" 2>&1 \
      | tee -a "$EVIDENCE_DIR/compose-storage.log"; then
    record_result "3" "Compose" "PASS" "không có volume dữ liệu"
  else
    record_result "3" "Compose" "FAIL" "compose.suite.yaml còn khai volume dữ liệu (app Tầng 3 không lưu cục bộ)"
    OVERALL=1
    return 1
  fi
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  usage
  exit 0
fi
if [[ "${1:-}" == "--self-check" ]]; then
  self_check
fi
[[ $# -eq 0 ]] || die "unknown argument: $1"

require_command node
require_command npm
require_command docker
require_command flock
[[ -d "$DXOS_DIR" ]] || die "DXOS_DIR does not exist: $DXOS_DIR"
DXOS_PROJECT=$(basename "$DXOS_DIR")
[[ "$DXOS_PROJECT" == jx-* ]] || die "DXOS_DIR must be a jx-* disposable worktree"
[[ "$(cd "$DXOS_DIR" && pwd -P)" != "$(cd "$HOME/junctura-dxos" 2>/dev/null && pwd -P)" ]] || die "refusing to touch $HOME/junctura-dxos"
[[ -d "$WORKSPACE_DIR" ]] || die "WORKSPACE_DIR does not exist: $WORKSPACE_DIR"
for pair in "CLINIC_DIR:$CLINIC_DIR" "HOSPITAL_DIR:$HOSPITAL_DIR" "MYHEALTH_DIR:$MYHEALTH_DIR" "PHARMACY_DIR:$PHARMACY_DIR" "INSURANCE_DIR:$INSURANCE_DIR"; do
  [[ -d "${pair#*:}" ]] || die "${pair%%:*} does not exist: ${pair#*:}"
  [[ -f "${pair#*:}/Dockerfile" ]] || die "${pair%%:*} has no Dockerfile: ${pair#*:}"
done
[[ -f "$WORKSPACE_DIR/Dockerfile" && -f "$WORKSPACE_DIR/server/Dockerfile" ]] \
  || die "WORKSPACE_DIR must contain Dockerfile and server/Dockerfile: $WORKSPACE_DIR"
[[ "$COMPOSE_PROJECT_NAME" =~ ^jx-[a-z0-9][a-z0-9-]*$ ]] || die "COMPOSE_PROJECT_NAME must be a jx- test project name"
[[ "$TENANT" == "production" || "$TENANT" == "demo" ]] || die "JUNCTURA_SUITE_TENANT must be production or demo"
[[ "$RUN_ID" =~ ^[A-Za-z0-9-]{1,32}$ ]] || die "RUN_ID must be 1-32 letters, digits or hyphens"
for port in "$DXOS_PORT" "$WORKSPACE_PORT" "$WORKSPACE_API_PORT" "$CLINIC_PORT" "$HOSPITAL_PORT" "$MYHEALTH_PORT" "$PHARMACY_PORT" "$INSURANCE_PORT"; do
  [[ "$port" =~ ^[0-9]{1,5}$ ]] || die "ports must be numbers: $port"
  (( port >= 1 && port <= 65535 )) || die "port outside range: $port"
done
seen_ports=" "
for port in "$DXOS_PORT" "$WORKSPACE_PORT" "$WORKSPACE_API_PORT" "$CLINIC_PORT" "$HOSPITAL_PORT" "$MYHEALTH_PORT" "$PHARMACY_PORT" "$INSURANCE_PORT"; do
  case "$seen_ports" in
    *" $port "*) die "duplicate port: $port" ;;
  esac
  seen_ports="$seen_ports$port "
done
node "$ROOT/scripts/suite-acceptance.mjs" --phase self-check --root "$ROOT" >/dev/null
WORKSPACE_PACK_CONTRACT=$(node "$ROOT/scripts/suite-acceptance.mjs" --phase pack-contract --root "$ROOT") \
  || die "could not read the sender/receiver units from pack/"
for port in "$WORKSPACE_PORT" "$WORKSPACE_API_PORT" "$CLINIC_PORT" "$HOSPITAL_PORT" "$MYHEALTH_PORT" "$PHARMACY_PORT" "$INSURANCE_PORT"; do
  (( port < 5180 || port > 5185 )) || die "ports 5180-5185 belong to the shared Health demo"
done

mkdir -p "$EVIDENCE_DIR" "$SECRET_DIR"
chmod 700 "$SECRET_DIR"
: >"$EVIDENCE_DIR/run.log"
: >"$EVIDENCE_DIR/results.tsv"
export EVIDENCE_DIR SECRET_DIR

dxos_run() {
  ( cd "$DXOS_DIR" && COMPOSE_PROJECT_NAME="$DXOS_PROJECT" \
      COMPOSE_FILE="compose.yaml:infra/openbao/compose.bootstrap.yaml" \
      DEV_STACK_PORT="$DXOS_PORT" \
      "$FLOCK" "$STACK_LOCK" "$@" )
}

dxos_npm() {
  dxos_run npm run --silent "$@"
}

compose() {
  env JUNCTURA_URL="$DXOS_URL" \
    JUNCTURA_ISSUER_INTERNAL="$DXOS_URL/identity/realms/junctura" \
    DXOS_PORT="$DXOS_PORT" \
    WORKSPACE_DIR="$WORKSPACE_DIR" HEALTH_DIR="$HEALTH_DIR" \
    CLINIC_DIR="$CLINIC_DIR" HOSPITAL_DIR="$HOSPITAL_DIR" MYHEALTH_DIR="$MYHEALTH_DIR" \
    PHARMACY_DIR="$PHARMACY_DIR" INSURANCE_DIR="$INSURANCE_DIR" \
    WORKSPACE_CADDYFILE="$SECRET_DIR/Caddyfile" WORKSPACE_CONFIG="${WORKSPACE_CONFIG_FILE:-$WORKSPACE_DIR/app/public/config.example.json}" \
    WORKSPACE_PORT="$WORKSPACE_PORT" WORKSPACE_API_PORT="$WORKSPACE_API_PORT" \
    CLINIC_PORT="$CLINIC_PORT" HOSPITAL_PORT="$HOSPITAL_PORT" \
    MYHEALTH_PORT="$MYHEALTH_PORT" PHARMACY_PORT="$PHARMACY_PORT" INSURANCE_PORT="$INSURANCE_PORT" \
    docker compose --project-name "$COMPOSE_PROJECT_NAME" --project-directory "$SECRET_DIR" \
    -f "$SECRET_DIR/compose.yaml" -f "$SECRET_DIR/compose.override.yaml" "$@"
}

wait_http() {
  local url=$1
  local deadline=$((SECONDS + 240))
  while (( SECONDS < deadline )); do
    if node -e 'fetch(process.argv[1], { signal: AbortSignal.timeout(5000) }).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))' "$url"; then
      return 0
    fi
    sleep 2
  done
  return 1
}

collect_environment() {
  {
    echo "run_id=$RUN_ID"
    echo "date_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "suite_version=$(node -p "require('$ROOT/suite.json').version")"
    echo "health_commit=$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "dxos_commit=$(git -C "$DXOS_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "workspace_commit=$(git -C "$WORKSPACE_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "clinic_commit=$(git -C "$CLINIC_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "hospital_commit=$(git -C "$HOSPITAL_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "myhealth_commit=$(git -C "$MYHEALTH_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "pharmacy_commit=$(git -C "$PHARMACY_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "insurance_commit=$(git -C "$INSURANCE_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "node=$(node --version)"
    echo "docker=$(docker --version 2>/dev/null | head -1 || echo unknown)"
    echo "compose=$(docker compose version --short 2>/dev/null || echo unknown)"
    echo "tenant=$TENANT"
    echo "dxos_url=$DXOS_URL"
    echo "workspace_origin=$WORKSPACE_ORIGIN"
    echo "suite_ports=$WORKSPACE_PORT,$CLINIC_PORT,$HOSPITAL_PORT,$MYHEALTH_PORT,$PHARMACY_PORT,$INSURANCE_PORT"
    echo "compose_project=$COMPOSE_PROJECT_NAME"
  } >"$EVIDENCE_DIR/environment.txt"
}

write_override() {
  # Test builds must not retag images used by the shared suite.
  sed -E "s/^(    image: )junctura-/\1$COMPOSE_PROJECT_NAME-/" "$ROOT/compose.suite.yaml" >"$SECRET_DIR/compose.yaml"
  ln -sfn "$ROOT/pack" "$SECRET_DIR/pack"
  # The portal listens on plain HTTP loopback (no automatic HTTPS) on its own port.
  sed "s#^:5180#http://127.0.0.1:${WORKSPACE_PORT}#" "$WORKSPACE_DIR/Caddyfile" >"$SECRET_DIR/Caddyfile"
  if [[ "$WORKSPACE_CONFIG" == "1" ]]; then
    WORKSPACE_CONFIG_FILE="$SECRET_DIR/config.json"
  else
    WORKSPACE_CONFIG_FILE="$WORKSPACE_DIR/app/public/config.example.json"
  fi
  {
    echo "# Generated by scripts/suite-acceptance.sh for this disposable run only."
    echo "services:"
    echo "  workspace:"
    echo "    build:"
    echo "      context: \"$WORKSPACE_DIR\""
    echo "  workspace-api:"
    echo "    build:"
    echo "      context: \"$WORKSPACE_DIR\""
    echo "  clinic:"
    echo "    build:"
    echo "      context: \"$CLINIC_DIR\""
    echo "  hospital:"
    echo "    build:"
    echo "      context: \"$HOSPITAL_DIR\""
    echo "  myhealth:"
    echo "    build:"
    echo "      context: \"$MYHEALTH_DIR\""
    echo "  pharmacy:"
    echo "    build:"
    echo "      context: \"$PHARMACY_DIR\""
    echo "  insurance:"
    echo "    build:"
    echo "      context: \"$INSURANCE_DIR\""
  } >"$SECRET_DIR/compose.override.yaml"
}

cleanup() {
  local status=$?
  if [[ "$KEEP_STACKS" != "1" ]]; then
    if [[ "$COMPOSE_UP" == "1" ]]; then
      compose logs --no-color >"$EVIDENCE_DIR/compose-final.log" 2>&1 || true
      compose down --volumes --remove-orphans >"$EVIDENCE_DIR/compose-down.log" 2>&1 || true
      COMPOSE_UP=0
    fi
    if [[ "$DXOS_UP" == "1" ]]; then
      dxos_run bash scripts/dev-stack.sh down >"$EVIDENCE_DIR/dxos-down.log" 2>&1 || true
      DXOS_UP=0
    fi
  fi
  if [[ -f "$ROOT/docs/SUITE-ACCEPTANCE.md" ]]; then
    node "$ROOT/scripts/suite-acceptance.mjs" --phase report --evidence "$EVIDENCE_DIR" \
      --doc "$ROOT/docs/SUITE-ACCEPTANCE.md" --run-id "$RUN_ID" >>"$EVIDENCE_DIR/report.log" 2>&1 || true
  fi
  if grep -q $'^[^\t]*\t[^\t]*\tFAIL\t' "$EVIDENCE_DIR/results.tsv" 2>/dev/null; then
    status=1
  fi
  exit "$status"
}
trap cleanup EXIT

start_dxos() {
  note "starting DX-OS from $DXOS_DIR on port $DXOS_PORT"
  if dxos_run bash scripts/dev-stack.sh up 2>&1 | tee -a "$EVIDENCE_DIR/dxos-up.log"; then
    DXOS_UP=1
  else
    DXOS_UP=1
    record_result "1" "DX-OS" "FAIL" "dev-stack.sh up"
    OVERALL=1
    return 1
  fi
  if dxos_npm healthcheck 2>&1 | tee -a "$EVIDENCE_DIR/dxos-healthcheck.log"; then
    record_result "1" "DX-OS" "PASS" "dev-stack.sh up + healthcheck"
  else
    record_result "1" "DX-OS" "FAIL" "healthcheck"
    OVERALL=1
    return 1
  fi
}

provision_identity() {
  note "provisioning the demo tenant group, operators and console roles in DX-OS"
  if dxos_npm directory:provision -- --tenant "$TENANT" 2>&1 | tee -a "$EVIDENCE_DIR/dxos-directory-provision.log"; then
    record_result "1" "DX-OS" "PASS" "directory:provision ($TENANT)"
  else
    record_result "1" "DX-OS" "FAIL" "directory:provision ($TENANT)"
    OVERALL=1
    return 1
  fi
  if dxos_npm env:provision -- --tenants "$TENANT" --base "$DXOS_URL" 2>&1 | tee -a "$EVIDENCE_DIR/dxos-env-provision.log"; then
    record_result "1" "DX-OS" "PASS" "env:provision ($TENANT)"
  else
    record_result "1" "DX-OS" "FAIL" "env:provision ($TENANT)"
    OVERALL=1
    return 1
  fi
}

demo_setup() {
  note "preparing demo accounts, applications, capabilities and grants through the Health scripts"
  node --input-type=module -e 'import { randomBytes } from "node:crypto"; import { writeFileSync } from "node:fs"; writeFileSync(process.argv[1], randomBytes(24).toString("base64url"), { mode: 0o600 });' \
    "$SECRET_DIR/demo-password"
  if ( cd "$ROOT" && env JUNCTURA_DXOS_DIR="$DXOS_DIR" PUBLIC_URL="$DXOS_URL" \
      COMPOSE_PROJECT_NAME="$DXOS_PROJECT" \
      DEMO_PASSWORD="$(<"$SECRET_DIR/demo-password")" \
      "$FLOCK" "$STACK_LOCK" npm run --silent demo:setup -- --tenant "$TENANT" ) \
      2>&1 | tee -a "$EVIDENCE_DIR/demo-setup.log"; then
    record_result "2" "Demo" "PASS" "demo:setup trên stack thật"
  else
    record_result "2" "Demo" "FAIL" "demo:setup"
    OVERALL=1
    return 1
  fi
}

ensure_workspace_dependencies() {
  if [[ -d "$WORKSPACE_DIR/server/node_modules" ]]; then
    return 0
  fi
  note "installing the Workspace reader dependencies once for the operator helper"
  npm --prefix "$WORKSPACE_DIR/server" ci --prefer-offline --no-audit --no-fund 2>&1 \
    | tee -a "$EVIDENCE_DIR/npm-workspace-ci.log"
}

workspace_setup() {
  if [[ ! -f "$WORKSPACE_DIR/scripts/acceptance-setup.mjs" ]]; then
    note "Workspace has no scripts/acceptance-setup.mjs; keeping the portal backend credentials from demo:setup"
    record_result "2" "Workspace" "SKIP" "không có scripts/acceptance-setup.mjs; dùng credential portal Health"
    return 0
  fi
  if ! ensure_workspace_dependencies; then
    note "Workspace dependencies are unavailable; falling back to the portal credentials"
    record_result "2" "Workspace" "SKIP" "không cài được node_modules của workspace; dùng credential portal Health"
    return 0
  fi
  if dxos_run node --env-file=.env "$WORKSPACE_DIR/scripts/acceptance-setup.mjs" \
      --mode bootstrap --run-id "$RUN_ID" --tenant "$TENANT" \
      --base-url "$DXOS_URL" --state-dir "$EVIDENCE_DIR/workspace" --secret-dir "$SECRET_DIR" \
      --pack-dir "$ROOT/pack" --portal-env "$SECRET_DIR/.env.suite.workspace" \
      --portal-origin "$WORKSPACE_ORIGIN" --dxos-dir "$DXOS_DIR" 2>&1 \
      | tee -a "$EVIDENCE_DIR/workspace-bootstrap.log"; then
    record_result "2" "Workspace" "PASS" "đăng ký ứng dụng Workspace và cấu hình portal"
  else
    record_result "2" "Workspace" "FAIL" "bootstrap Workspace"
    OVERALL=1
    return 1
  fi
  local pack_args=()
  if [[ -n "$WORKSPACE_PACK_CONTRACT" ]]; then
    IFS=$'\t' read -r _pack_workflow pack_sender pack_receiver <<<"$WORKSPACE_PACK_CONTRACT"
    pack_args=(--sender-unit "$pack_sender" --receiver-unit "$pack_receiver")
  fi
  local pack_log="$EVIDENCE_DIR/workspace-pack.log"
  if dxos_run node --env-file=.env "$WORKSPACE_DIR/scripts/acceptance-setup.mjs" \
      --mode pack --run-id "$RUN_ID" --tenant "$TENANT" \
      --base-url "$DXOS_URL" --state-dir "$EVIDENCE_DIR/workspace" --secret-dir "$SECRET_DIR" \
      --pack-name health --pack-dir "$ROOT/pack" --portal-env "$SECRET_DIR/.env.suite.workspace" \
      --portal-origin "$WORKSPACE_ORIGIN" --dxos-dir "$DXOS_DIR" "${pack_args[@]}" 2>&1 \
      | tee -a "$pack_log"; then
    record_result "2" "Workspace" "PASS" "cài và chọn gói Health"
  elif [[ ${#pack_args[@]} -gt 0 ]] && grep -qiE "unknown (argument|option)|Unknown option|does not recognize|unrecognized" "$pack_log"; then
    note "Workspace acceptance-setup.mjs does not accept --sender-unit/--receiver-unit; not stopping the app tier"
    record_result "2" "Workspace" "SKIP" "script Workspace không nhận --sender-unit/--receiver-unit; bỏ qua phần cài gói vào Core"
  else
    record_result "2" "Workspace" "FAIL" "cài gói Health"
    OVERALL=1
    return 1
  fi
  if [[ -f "$SECRET_DIR/config.json" ]]; then
    WORKSPACE_CONFIG=1
  fi
}

generate_environment() {
  local workspace_arg=()
  if [[ -f "$SECRET_DIR/.env.suite.workspace" ]]; then
    workspace_arg=(--workspace-env "$SECRET_DIR/.env.suite.workspace")
  fi
  node "$ROOT/scripts/suite-acceptance.mjs" --phase env \
    --root "$ROOT" --demo-dir "$ROOT/.junctura/demo" --secret-dir "$SECRET_DIR" \
    --state-dir "$EVIDENCE_DIR" --public-url "$DXOS_URL" \
    --issuer-internal "$DXOS_URL/identity/realms/junctura" --run-id "$RUN_ID" \
    "${workspace_arg[@]}" 2>&1 | tee -a "$EVIDENCE_DIR/env.log"
}

seed_demo() {
  note "seeding the Health demo data through the real API"
  if ( cd "$ROOT" && npm run --silent demo:seed -- --tenant "$TENANT" ) 2>&1 | tee -a "$EVIDENCE_DIR/demo-seed.log"; then
    record_result "2" "Dữ liệu" "PASS" "demo:seed"
  else
    record_result "2" "Dữ liệu" "FAIL" "demo:seed"
    OVERALL=1
  fi
}

start_suite() {
  write_override
  note "starting the suite Compose project $COMPOSE_PROJECT_NAME"
  if compose up -d --build 2>&1 | tee -a "$EVIDENCE_DIR/compose-up.log"; then
    COMPOSE_UP=1
  else
    COMPOSE_UP=1
    record_result "3" "Suite" "FAIL" "docker compose up -d --build"
    OVERALL=1
    return 1
  fi
  local failed=0
  local entries=(
    "Workspace|$WORKSPACE_PORT|/api/pack"
    "Clinic|$CLINIC_PORT|/api/config"
    "Hospital|$HOSPITAL_PORT|/api/config"
    "MyHealth|$MYHEALTH_PORT|/api/config"
    "Pharmacy|$PHARMACY_PORT|/api/config"
    "Insurance|$INSURANCE_PORT|/api/config"
  )
  for entry in "${entries[@]}"; do
    IFS='|' read -r name port path <<<"$entry"
    if wait_http "http://127.0.0.1:$port$path"; then
      record_result "3" "$name" "PASS" "GET $path trên cổng $port"
    else
      record_result "3" "$name" "FAIL" "không trả lời GET $path trên cổng $port"
      failed=1
      OVERALL=1
    fi
  done
  return "$failed"
}

run_scenario() {
  node "$ROOT/scripts/suite-acceptance.mjs" --phase run \
    --scenario "$EVIDENCE_DIR/scenario.json" --password-file "$SECRET_DIR/demo-password" \
    --evidence "$EVIDENCE_DIR" \
    --workspace-url "http://127.0.0.1:$WORKSPACE_PORT" \
    --clinic-url "http://127.0.0.1:$CLINIC_PORT" \
    --hospital-url "http://127.0.0.1:$HOSPITAL_PORT" \
    --myhealth-url "http://127.0.0.1:$MYHEALTH_PORT" \
    --pharmacy-url "http://127.0.0.1:$PHARMACY_PORT" \
    --insurance-url "http://127.0.0.1:$INSURANCE_PORT" 2>&1 \
    | tee -a "$EVIDENCE_DIR/scenario.log"
}

seed_clinic() {
  # Clinic keeps its staff and records on DX-OS (/v2/data); its own seed loads
  # them once before the container starts, so the server sees its staff at boot.
  note "seeding Clinic's own collections on DX-OS (npm run seed)"
  ( cd "$CLINIC_DIR" || exit 1
    [[ -d node_modules ]] || npm ci --omit=dev --no-audit --no-fund --silent || exit 1
    set -a; . "$SECRET_DIR/.env.suite.clinic"; set +a
    JUNCTURA_URL="$DXOS_URL" JUNCTURA_HEALTH_DIR="$HEALTH_DIR" JUNCTURA_CLINIC_ENV=/dev/null node scripts/seed.mjs
  ) 2>&1 | tee -a "$EVIDENCE_DIR/clinic-seed.log"
  if [[ ${PIPESTATUS[0]} -eq 0 ]]; then
    record_result "2" "Clinic" "PASS" "nạp dữ liệu Clinic vào DX-OS qua /v2/data"
  else
    record_result "2" "Clinic" "FAIL" "npm run seed của Clinic"
    OVERALL=1
  fi
}

recreate_services() {
  note "recreating the Clinic and MyHealth containers while keeping their data"
  if ! compose up -d --force-recreate --no-deps clinic myhealth 2>&1 \
      | tee -a "$EVIDENCE_DIR/recreate.log"; then
    record_result "3" "Dựng lại" "FAIL" "docker compose up --force-recreate clinic myhealth"
    OVERALL=1
    return 1
  fi
  wait_http "http://127.0.0.1:$CLINIC_PORT/api/config" || return 1
  wait_http "http://127.0.0.1:$MYHEALTH_PORT/api/config" || return 1
  node "$ROOT/scripts/suite-acceptance.mjs" --phase verify \
    --scenario "$EVIDENCE_DIR/scenario.json" --password-file "$SECRET_DIR/demo-password" \
    --evidence "$EVIDENCE_DIR" \
    --clinic-url "http://127.0.0.1:$CLINIC_PORT" \
    --myhealth-url "http://127.0.0.1:$MYHEALTH_PORT" 2>&1 \
    | tee -a "$EVIDENCE_DIR/recreate-verify.log"
}

main() {
  collect_environment
  start_dxos || { note "DX-OS did not become healthy"; return 1; }
  provision_identity || { note "DX-OS provisioning failed"; return 1; }
  demo_setup || { note "demo setup failed"; return 1; }
  workspace_setup || note "Workspace pack installation failed"
  generate_environment || { note "suite environment generation failed"; return 1; }
  seed_demo
  check_compose_storage || note "compose.suite.yaml still declares a data volume"
  seed_clinic || true
  if ! start_suite; then
    note "suite services are not healthy; skipping the API scenario"
    record_result "3" "Kịch bản" "SKIP" "các dịch vụ chưa sẵn sàng"
    return 1
  fi
  if ! run_scenario; then
    note "the API scenario reported a failure"
    OVERALL=1
  fi
  if ! recreate_services; then
    record_result "3" "Dựng lại" "FAIL" "Clinic/MyHealth không trả lời sau --force-recreate"
    OVERALL=1
  fi
  note "suite acceptance finished: evidence in $EVIDENCE_DIR"
  return "$OVERALL"
}

main "$@"
