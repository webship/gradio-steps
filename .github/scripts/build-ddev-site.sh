#!/usr/bin/env bash
# Builds the app the suite runs against: the test app of this pack (app/: a
# small tea shop desk with made-up data and four tabs: Order, Files, Chat,
# Report) on a pinned release of the demo-app framework. Plain Python functions
# stand behind its components: no model and no network call.
#
# By default in a DDEV project of type generic (no database container): the
# app brings its own language into its container. uv (a single binary, put in
# the project folder) fetches a standalone Python and makes a virtual
# environment in the project, so no image is built and nothing is installed in
# the web image. The app runs as a daemon of the web container on port 7860;
# the router sends https://<PROJECT_NAME>.ddev.site to it. SERVE=host does the
# same with this machine's Python (uv if it is on PATH, else python3 -m venv)
# on http://127.0.0.1:<PORT>, with no container at all.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                               (default gradiosteps)
#   SITE_DIR           the project folder                                  (default a new temporary folder)
#   GRADIO_VERSION     the release of the framework                         (default 6.34.0)
#   PYTHON_VERSION     the Python uv fetches in the container               (default 3.12)
#   SERVE              ddev, or host: Python on this machine                (default ddev)
#   PORT               the port on this machine when SERVE=host             (default 8670)
#   MEMORY_LIMIT       the memory cap of the web container                  (default 1g)
#   START_LOCK         a lock file held (flock) while the project starts, on a machine where other
#                      builds start projects too                          (default none)
#   COUNTS_ONLY        1: build nothing; print what the app holds (its files, the endpoints it serves), to compare runs
#
# The app has no accounts and no database. It writes nothing in its folder:
# uploads and the reports it makes go to the framework's temporary folder
# (GRADIO_TEMP_DIR, outside the project), so every visit starts from the same
# state. Analytics are off. No hosted service, no account at any vendor, no
# share link.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-gradiosteps}"
GRADIO_VERSION="${GRADIO_VERSION:-6.34.0}"
PYTHON_VERSION="${PYTHON_VERSION:-3.12}"
SERVE="${SERVE:-ddev}"
PORT="${PORT:-8670}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

case "$SERVE" in ddev|host) ;; *) echo "SERVE is ddev or host, not $SERVE." >&2; exit 1 ;; esac
if [ "$SERVE" = host ]; then
  SITE_URL="http://127.0.0.1:${PORT}"
  HEALTH_URL="$SITE_URL/gradio_api/info"
else
  SITE_URL="https://${PROJECT_NAME}.ddev.site"
  HEALTH_URL="http://127.0.0.1:7860/gradio_api/info"
fi

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command where the app runs: in the web container (stdin closed: an open
# stdin pipe keeps some tools waiting), or here.
run() {
  if [ "$SERVE" = host ]; then
    (cd "$SITE_DIR" && bash -c "$1") </dev/null
  else
    ddev exec "cd /var/www/html && $1" </dev/null
  fi
}

# Wait until the app answers its health check.
wait_for_app() {
  local attempt
  for attempt in $(seq 1 120); do
    if run "curl -fsS -o /dev/null $HEALTH_URL" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The app did not answer at $HEALTH_URL." >&2
  if [ "$SERVE" = host ]; then tail -40 "$SITE_DIR/app.log" >&2 || true; else ddev logs -s web --tail 40 </dev/null >&2 || true; fi
  return 1
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  # What a run could change: the app's own files (names, sizes, checksums) and the endpoints it serves.
  run "find . -path ./.venv -prune -o -path ./.python -prune -o -path ./.uv -prune -o -path ./.ddev -prune -o -path ./.tmp -prune -o -name __pycache__ -prune -o -name app.log -prune -o -name app.pid -prune -o -type f -print | sort | xargs sha1sum; curl -fsS $HEALTH_URL; echo"
  exit 0
fi

# The app: the test app of this pack, with the framework pinned to one release.
tar -C "$REPO_DIR/app" --exclude=./.venv --exclude=__pycache__ -cf - . | tar -xf -
printf 'gradio==%s\n' "$GRADIO_VERSION" > requirements.txt

if [ "$SERVE" = ddev ]; then
  # A project of this name somewhere else is somebody else's: never touch it.
  if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
    EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
    if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
      echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
      exit 1
    fi
  fi
  # A generic project with no database container: the router sends ports 80
  # and 443 of the project's address to the app on port 7860.
  ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
    --nodejs-version=24 --omit-containers=db </dev/null
  cat > .ddev/app-serve.sh <<'SERVE_EOF'
#!/usr/bin/env bash
# Runs the demo app on port 7860 with the Python of the project. It waits for the build rather than fail.
cd /var/www/html && [ -x .venv/bin/python ] && .venv/bin/python -c 'import gradio' 2>/dev/null || { sleep 5; exit 1; }
exec env GRADIO_SERVER_NAME=0.0.0.0 GRADIO_SERVER_PORT=7860 .venv/bin/python app.py
SERVE_EOF
  chmod +x .ddev/app-serve.sh
  cat > .ddev/config.gradio.yaml <<'CONFIG_EOF'
# The demo app in this project. The web container serves no files of its own:
# the router sends ports 80 and 443 of the project's address to the app on
# port 7860, which the web container runs as a daemon with the project's own
# Python (.venv, made by uv). Uploads and made files go to /tmp/gradio.
web_extra_exposed_ports:
  - name: app
    container_port: 7860
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: app
    command: "bash /var/www/html/.ddev/app-serve.sh"
    directory: /var/www/html
web_environment:
  - UV_PYTHON_INSTALL_DIR=/var/www/html/.python
  - UV_CACHE_DIR=/var/www/html/.uv/cache
  - GRADIO_ANALYTICS_ENABLED=False
  - GRADIO_TEMP_DIR=/tmp/gradio
CONFIG_EOF
  # A memory cap, so a build on a shared machine never takes more than its share.
  cat > .ddev/docker-compose.memory.yaml <<MEMORY_EOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
MEMORY_EOF
  if [ -n "${START_LOCK:-}" ]; then
    flock -x "$START_LOCK" ddev start -y </dev/null
  else
    ddev start -y </dev/null
  fi
  # uv in the project folder, then a standalone Python and the app's packages in .venv.
  run "mkdir -p .uv && { [ -x .uv/uv ] || curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR=/var/www/html/.uv UV_NO_MODIFY_PATH=1 sh >/dev/null; }"
  run ".uv/uv venv --quiet --allow-existing --python $PYTHON_VERSION .venv && .uv/uv pip install --quiet --python .venv/bin/python -r requirements.txt"
  ddev exec "supervisorctl restart webextradaemons:app >/dev/null 2>&1; true" </dev/null
else
  if command -v uv >/dev/null 2>&1; then
    uv venv --quiet --allow-existing .venv </dev/null
    uv pip install --quiet --python .venv/bin/python -r requirements.txt </dev/null
  else
    python3 -m venv .venv
    .venv/bin/pip install --quiet -r requirements.txt </dev/null
  fi
  # Python on this machine: the app runs on after this script, its process id in app.pid.
  if [ -f app.pid ] && kill -0 "$(cat app.pid)" 2>/dev/null; then kill "$(cat app.pid)"; sleep 1; fi
  GRADIO_ANALYTICS_ENABLED=False GRADIO_TEMP_DIR="${GRADIO_TEMP_DIR:-$SITE_DIR/.tmp}" GRADIO_SERVER_NAME=127.0.0.1 \
    GRADIO_SERVER_PORT="$PORT" nohup .venv/bin/python app.py > app.log 2>&1 </dev/null &
  echo $! > app.pid
fi
wait_for_app

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the test app on the framework ${GRADIO_VERSION} at $SITE_URL"
