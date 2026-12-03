#!/usr/bin/env bash
# Tests for the hooks in this folder. Builds throwaway git repos in a temp
# directory, feeds each hook realistic PreToolUse JSON on stdin, and checks
# whether it allows (exit 0) or blocks (exit 2).
#
#   .claude/hooks/test-hooks.sh        (needs git and jq)

HERE=$(cd "$(dirname "$0")" && pwd -P)
GUARD=$HERE/git-guard.sh
ROOT_GITIGNORE=$HERE/../../.gitignore
command -v jq >/dev/null 2>&1 || { echo "test-hooks.sh needs jq"; exit 1; }

T=$(mktemp -d "${TMPDIR:-/tmp}/hooktest.XXXXXX")
T=$(cd "$T" && pwd -P)
trap 'rm -rf "$T"' EXIT
export GIT_CONFIG_NOSYSTEM=1 HOME=$T/home GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
mkdir -p "$HOME"
q() { git "$@" -q >/dev/null 2>&1 || git "$@" >/dev/null 2>&1; }

# repo: on claude/foo, mvp exists locally and on the remote. Uses the real .gitignore.
git init -q --bare "$T/remote.git"
git init -q -b mvp "$T/repo"
cd "$T/repo" || exit 1
cp "$ROOT_GITIGNORE" .gitignore
echo hi > README.md; printf 'KEY=\n' > .env.example
git add .gitignore README.md .env.example; q commit -m init
git remote add origin "$T/remote.git"; q push origin mvp
git checkout -q -b claude/foo
echo zip > compromised-terminal-logo-pack.zip      # untracked, ignored
printf 'SECRET=1\n' > .env                          # untracked, ignored
mkdir -p api; printf 'SECRET=1\n' > api/.env.local  # untracked, ignored
git worktree add -q "$T/onmvp" mvp 2>/dev/null || git worktree add "$T/onmvp" mvp >/dev/null 2>&1

# noignore: the zip is untracked and NOT ignored.
git init -q -b claude/x "$T/noignore"
( cd "$T/noignore" && echo a > a.txt && git add a.txt && q commit -m init && echo zip > compromised-terminal-logo-pack.zip && printf 'S=1\n' > .env.production )

# staged: the zip is already staged.
git init -q -b claude/x "$T/staged"
( cd "$T/staged" && echo a > a.txt && git add a.txt && q commit -m init && echo zip > compromised-terminal-logo-pack.zip && git add compromised-terminal-logo-pack.zip )

# tracked-env: a .env was committed earlier and is now modified.
git init -q -b claude/x "$T/trackedenv"
( cd "$T/trackedenv" && printf 'A=1\n' > .env && git add .env && q commit -m init && printf 'A=2\n' > .env )

# upstream: claude/up tracks origin/mvp and push.default=upstream.
git clone -q "$T/remote.git" "$T/upstream" 2>/dev/null
( cd "$T/upstream" && git checkout -q -b claude/up origin/mvp && git config push.default upstream )

pass=0; fail=0
run() {   # run <expect allow|block> <mode> <cwd> <command>
  local expect=$1 mode=$2 cwd=$3 cmd=$4 json out err rc got
  json=$(jq -n --arg c "$cmd" --arg d "$cwd" '{session_id:"t",cwd:$d,hook_event_name:"PreToolUse",tool_name:"Bash",tool_input:{command:$c}}')
  err=$(printf '%s' "$json" | CLAUDE_PROJECT_DIR=$T/repo "$GUARD" "$mode" 2>&1 >/dev/null); rc=$?
  case $rc in 0) got=allow ;; 2) got=block ;; *) got="error($rc)" ;; esac
  local label=${cmd//$'\n'/\\n}; label=${label//$T/\$T}
  if [ "$got" = "$expect" ]; then pass=$((pass + 1)); printf 'ok    %-5s %-10s %s\n' "$expect" "$mode" "$label"
  else fail=$((fail + 1)); printf 'FAIL  want %s got %s  %-10s %s\n      %s\n' "$expect" "$got" "$mode" "$label" "$err"; fi
}
R=$T/repo; M=$T/onmvp

echo "== hook 1: mvp-push (cwd on claude/foo unless noted)"
run block mvp-push "$R" 'git push origin mvp'
run block mvp-push "$R" 'git push origin HEAD:mvp'
run block mvp-push "$R" 'git push origin claude/foo:mvp'
run block mvp-push "$R" 'git push origin refs/heads/mvp'
run block mvp-push "$R" 'git push origin HEAD:refs/heads/mvp'
run block mvp-push "$R" 'git push origin +mvp'
run block mvp-push "$R" 'git push origin +HEAD:mvp'
run block mvp-push "$R" 'git push --force origin mvp'
run block mvp-push "$R" 'git push origin :mvp'
run block mvp-push "$R" 'git push --delete origin mvp'
run block mvp-push "$R" 'git push origin claude/foo mvp'
run block mvp-push "$R" "git push origin 'refs/heads/*:refs/heads/*'"
run block mvp-push "$R" 'git push --all origin'
run block mvp-push "$R" 'git push --mirror origin'
run block mvp-push "$M" 'git push'
run block mvp-push "$M" 'git push origin'
run block mvp-push "$M" 'git push -u origin HEAD'
run block mvp-push "$M" 'git push --force-with-lease'
run block mvp-push "$R" 'pnpm test && git push origin mvp'
run block mvp-push "$R" 'pnpm test || git push origin mvp'
run block mvp-push "$R" "cd $M; git push"
run block mvp-push "$R" "cd $M && git push origin HEAD"
run block mvp-push "$R" "cd ../onmvp && git push"
run block mvp-push "$R" "git -C $M push"
run block mvp-push "$R" 'git -C ../onmvp push origin HEAD'
run block mvp-push "$R" 'git checkout mvp && git push'
run block mvp-push "$R" "bash -c 'git push origin mvp'"
run block mvp-push "$R" 'git push origin mvp 2>&1 | tail -5'
run block mvp-push "$R" 'echo "$(git push origin mvp)"'
run block mvp-push "$T/upstream" 'git push'
run block mvp-push "$R" 'FOO=1 LEAD_MVP_PUSH=1 git push origin mvp'
run block mvp-push "$R" 'export LEAD_MVP_PUSH=1; git push origin mvp'
run block mvp-push "$R" 'LEAD_MVP_PUSH=1 git status && git push origin mvp'
run block mvp-push "$R" 'LEAD_MVP_PUSH=0 git push origin mvp'
run block mvp-push "$R" "cd $T/does-not-exist && git push"
echo "-- escape hatch and normal work"
run allow mvp-push "$R" 'LEAD_MVP_PUSH=1 git push origin mvp'
run allow mvp-push "$M" 'LEAD_MVP_PUSH=1 git push'
run allow mvp-push "$R" "pnpm build && LEAD_MVP_PUSH=1 git -C $M push origin mvp"
run allow mvp-push "$R" 'git push origin claude/foo'
run allow mvp-push "$R" 'git push -u origin claude/foo'
run allow mvp-push "$R" 'git push -u origin HEAD'
run allow mvp-push "$R" 'git push'
run allow mvp-push "$R" 'git push --force-with-lease origin claude/foo'
run allow mvp-push "$R" 'git push -n origin mvp'
run allow mvp-push "$R" 'git push origin mvp-notes'
run allow mvp-push "$M" 'git push --tags'
run allow mvp-push "$R" 'git fetch origin && git merge origin/mvp'
run allow mvp-push "$R" 'git pull origin mvp'
run allow mvp-push "$R" 'git log --oneline origin/mvp..HEAD'
run allow mvp-push "$R" 'echo "never git push origin mvp"'
run allow mvp-push "$R" 'git commit -m "docs: only the lead may git push origin mvp"'
run allow mvp-push "$R" "git commit -m \"\$(cat <<'EOF'
Hooks

git push origin mvp is now blocked for executing sessions.
EOF
)\" && git push -u origin claude/foo"
run allow mvp-push "$R" 'ls -la'

echo "== hook 2: staging"
run block staging "$R" 'git add compromised-terminal-logo-pack.zip'
run block staging "$R" 'git add -f compromised-terminal-logo-pack.zip'
run block staging "$R" 'git add assets/compromised-terminal-logo-pack.zip'
run block staging "$R" 'git add -f .env'
run block staging "$R" 'git add api/.env.local'
run block staging "$R" 'git add README.md && git commit -m x -- .env'
run block staging "$T/noignore" 'git add -A'
run block staging "$T/noignore" 'git add .'
run block staging "$T/noignore" "git add '*.zip'"
run block staging "$T/noignore" 'git add a.txt .env.production'
run block staging "$T/staged" 'git commit -m "add logo"'
run block staging "$T/staged" 'git commit -am "add logo"'
run block staging "$T/trackedenv" 'git commit -a -m update'
run block staging "$R" "cd $T/noignore && git add -A && git commit -m wip"
echo "-- allowed"
run allow staging "$R" 'git add -A'
run allow staging "$R" 'git add .'
run allow staging "$R" 'git add -A && git commit -m "drop compromised-terminal-logo-pack.zip and .env from the tree"'
run allow staging "$R" 'git add .env.example README.md'
run allow staging "$R" 'git commit -am "wip"'
run allow staging "$T/trackedenv" 'git commit -m "nothing staged"'
run allow staging "$T/noignore" 'git add a.txt'
run allow staging "$R" 'git status'

echo "== hook 3: force-push"
run block force-push "$R" 'git push --force origin mvp'
run block force-push "$R" 'LEAD_MVP_PUSH=1 git push --force origin mvp'
run block force-push "$R" 'git push -f origin main'
run block force-push "$R" 'git push origin +main'
run block force-push "$R" 'git push --force-with-lease origin feature/x'
run block force-push "$R" 'git push -uf origin HEAD:mvp'
run block force-push "$M" 'git push -f'
run block force-push "$M" 'git push --force-with-lease -u origin HEAD'
run block force-push "$R" 'git push --force --all origin'
run block force-push "$R" 'git push -f origin claude/foo main'
echo "-- allowed"
run allow force-push "$R" 'git push --force-with-lease origin claude/foo'
run allow force-push "$R" 'git push --force-with-lease'
run allow force-push "$R" 'git push -f origin HEAD'
run allow force-push "$R" 'git push origin +claude/foo'
run allow force-push "$R" 'git push origin main'
run allow force-push "$R" 'git push -u origin claude/foo'

echo "== missing jq and python3 (hook 1 fails closed, others warn and allow)"
FB=$T/fakebin; mkdir -p "$FB"
for b in bash cat git cut env dirname; do p=$(command -v "$b") && ln -s "$p" "$FB/$b"; done
nojq() { # nojq <expect> <mode> <command>
  local json out rc got
  json=$(jq -n --arg c "$3" --arg d "$R" '{cwd:$d,tool_name:"Bash",tool_input:{command:$c}}')
  out=$(printf '%s' "$json" | PATH=$FB "$FB/bash" "$GUARD" "$2" 2>/dev/null); rc=$?
  case $rc in 0) got=allow ;; 2) got=block ;; *) got="error($rc)" ;; esac
  case $out in *systemMessage*) [ "$got" = allow ] && got=warn ;; esac
  if [ "$got" = "$1" ]; then pass=$((pass + 1)); printf 'ok    %-5s %-10s %s (no jq)\n' "$1" "$2" "$3"
  else fail=$((fail + 1)); printf 'FAIL  want %s got %s  %s %s (no jq)\n' "$1" "$got" "$2" "$3"; fi
}
nojq block mvp-push 'git push origin claude/foo'
nojq allow mvp-push 'ls'
nojq warn  staging  'git add -A'
nojq warn  force-push 'git push -f origin main'

echo "== SessionStart reminder"
out=$("$HERE/session-start.sh"); rc=$?
if [ $rc -eq 0 ] && [ ${#out} -lt 400 ] && [ -n "$out" ]; then pass=$((pass + 1)); echo "ok    exit 0, ${#out} chars: $out"
else fail=$((fail + 1)); echo "FAIL  session-start rc=$rc len=${#out}"; fi

echo "== Impeccable detector wrapper"
git init -q -b mvp "$T/main"
( cd "$T/main" && echo a > a && git add a && q commit -m init && git worktree add -q "$T/main-wt" -b claude/wt 2>/dev/null )
mkdir -p "$T/main/.claude/skills/impeccable/scripts"
printf '#!/bin/sh\ncat >/dev/null\necho "STUB $1"\n' > "$T/main/.claude/skills/impeccable/scripts/impeccable"
chmod +x "$T/main/.claude/skills/impeccable/scripts/impeccable"
imp() { # imp <expect output> <project dir> <label>
  local out
  out=$(echo '{}' | CLAUDE_PROJECT_DIR=$2 "$HERE/impeccable-detector.sh" 2>&1); local rc=$?
  if [ $rc -eq 0 ] && [ "$out" = "$1" ]; then pass=$((pass + 1)); printf 'ok    %s -> "%s"\n' "$3" "$out"
  else fail=$((fail + 1)); printf 'FAIL  %s: rc=%s out="%s" want "%s"\n' "$3" "$rc" "$out" "$1"; fi
}
imp 'STUB hook' "$T/main-wt" 'worktree session uses the main checkout launcher'
imp 'STUB hook' "$T/main" 'main checkout without local wiring runs its own launcher'
mkdir -p "$T/main/.claude"; echo '{"x":".claude/skills/impeccable/scripts/impeccable hook"}' > "$T/main/.claude/settings.local.json"
imp '' "$T/main" 'main checkout already wired in settings.local.json: no double run'
imp '' "$T/repo" 'no launcher anywhere: silent no-op'
imp '' "$T/not-a-repo" 'project dir missing: silent no-op'

echo
echo "passed $pass, failed $fail"
[ "$fail" -eq 0 ]
