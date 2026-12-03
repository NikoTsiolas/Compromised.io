#!/usr/bin/env bash
# PreToolUse hook for the Bash tool. Enforces the git rules in CLAUDE.md.
#
#   git-guard.sh mvp-push    block any git push that would update mvp on a remote
#   git-guard.sh staging     block git add/commit of the logo pack zip or a .env file
#   git-guard.sh force-push  block force pushes to branches outside claude/
#
# Reads the hook JSON on stdin. Exit 2 blocks the command (stderr goes to
# Claude); exit 0 lets the normal permission flow continue.
# Written for bash 3.2 (macOS /bin/bash): no associative arrays or namerefs.

MODE=${1:-}
SEP=$'\x1f'
ZIP_NAME='compromised-terminal-logo-pack.zip'

case $MODE in
  mvp-push|staging|force-push) ;;
  *) printf 'git-guard: unknown mode "%s"\n' "$MODE" >&2; exit 2 ;;
esac

block() { printf '%s\n' "$1" >&2; exit 2; }

# Allow, with a warning the user can see.
warn_open() {
  local m="git-guard ($MODE) could not check this command: $1. Allowed without checking."
  m=${m//\\/\\\\}; m=${m//\"/\\\"}
  printf '{"systemMessage":"%s"}\n' "$m"
  exit 0
}

MVP_MSG='Blocked: this command would update mvp on the remote. Only the lead session pushes mvp, and only on the owner'"'"'s word. Push your own branch (git push -u origin claude/<topic>) and report.'

# ---------------------------------------------------------------- input
INPUT=$(cat)
CMD=''; CWD=''; PARSED=0
if command -v jq >/dev/null 2>&1; then
  if CMD=$(printf '%s' "$INPUT" | jq -er '.tool_input.command // ""' 2>/dev/null); then
    CWD=$(printf '%s' "$INPUT" | jq -r '.cwd // ""' 2>/dev/null)
    PARSED=1
  fi
elif command -v python3 >/dev/null 2>&1; then
  if OUT=$(printf '%s' "$INPUT" | python3 -I -c 'import json,sys
d=json.load(sys.stdin)
sys.stdout.write((d.get("cwd") or "")+"\n"+((d.get("tool_input") or {}).get("command") or ""))' 2>/dev/null); then
    CWD=${OUT%%$'\n'*}; CMD=${OUT#*$'\n'}; PARSED=1
  fi
fi

if [ "$PARSED" != 1 ]; then
  case $MODE in
    mvp-push)
      # Fail closed: without a JSON parser any command mentioning push is refused.
      case $INPUT in
        *push*) block "git-guard could not read the hook input (jq and python3 are missing or the JSON is malformed), so it is refusing anything that mentions push. Install jq. $MVP_MSG" ;;
      esac
      exit 0 ;;
    *)
      case $INPUT in *git*) warn_open "jq and python3 are missing or the hook input is malformed" ;; esac
      exit 0 ;;
  esac
fi

case $CMD in *git*) ;; *) exit 0 ;; esac
[ -n "$CWD" ] && [ -d "$CWD" ] || CWD=$PWD

# ---------------------------------------------------------------- tokenizer
# Splits a shell command into words, with $SEP between simple commands.
# Handles quotes, escapes, ; & && | || ( ) newlines, redirections, comments,
# heredocs (bodies are skipped), and $( ) / backtick substitutions (their
# contents are tokenized separately into NEST).
S=''; POS=0; TOKS=(); NEST=(); HD_DELIMS=(); HD_DASH=()

flush() {
  if [ "$have" = 1 ]; then
    if [ "$redir" = 1 ]; then redir=0; else TOKS+=("$cur"); fi
  fi
  cur=''; have=0
}

skip_heredocs() {
  local d dash line l rest
  while [ ${#HD_DELIMS[@]} -gt 0 ]; do
    d=${HD_DELIMS[0]}; dash=${HD_DASH[0]}
    while [ "$POS" -lt "${#S}" ]; do
      rest=${S:POS}; line=${rest%%$'\n'*}
      POS=$((POS + ${#line} + 1))
      l=$line
      [ "$dash" = 1 ] && l=${l#"${l%%[!	]*}"}
      [ "$l" = "$d" ] && break
    done
    HD_DELIMS=("${HD_DELIMS[@]:1}"); HD_DASH=("${HD_DASH[@]:1}")
  done
}

nest_dollar() {   # POS is just past "$("
  local saved=("${TOKS[@]}")
  TOKS=()
  tok_run 1
  NEST+=("$SEP" "${TOKS[@]}" "$SEP")
  TOKS=("${saved[@]}")
}

nest_backtick() { # POS is on the opening backtick
  local str='' ch s_saved p_end
  POS=$((POS + 1))
  while [ "$POS" -lt "${#S}" ]; do
    ch=${S:POS:1}
    if [ "$ch" = '\' ]; then str+=${S:POS+1:1}; POS=$((POS + 2)); continue; fi
    [ "$ch" = '`' ] && break
    str+=$ch; POS=$((POS + 1))
  done
  p_end=$((POS + 1))
  local saved=("${TOKS[@]}")
  s_saved=$S
  S=$str; POS=0; TOKS=()
  tok_run 0
  NEST+=("$SEP" "${TOKS[@]}" "$SEP")
  S=$s_saved; POS=$p_end; TOKS=("${saved[@]}")
}

tok_run() {       # $1 = 1 when inside $( ... )
  local inner=$1 cur='' have=0 redir=0 parens=0 c n d part rest delim dash
  while [ "$POS" -lt "${#S}" ]; do
    c=${S:POS:1}
    case $c in
      ' '|$'\t') flush; POS=$((POS + 1)) ;;
      $'\n') flush; TOKS+=("$SEP"); POS=$((POS + 1)); skip_heredocs ;;
      '\')
        n=${S:POS+1:1}
        if [ "$n" = $'\n' ]; then POS=$((POS + 2)); else cur+=$n; have=1; POS=$((POS + 2)); fi ;;
      "'")
        rest=${S:POS+1}; part=${rest%%\'*}
        cur+=$part; have=1; POS=$((POS + ${#part} + 2)) ;;
      '"')
        have=1; POS=$((POS + 1))
        while [ "$POS" -lt "${#S}" ]; do
          d=${S:POS:1}
          if [ "$d" = '"' ]; then POS=$((POS + 1)); break; fi
          if [ "$d" = '\' ]; then
            n=${S:POS+1:1}
            case $n in
              '"'|'\'|'$'|'`') cur+=$n; POS=$((POS + 2)) ;;
              $'\n') POS=$((POS + 2)) ;;
              *) cur+='\'; POS=$((POS + 1)) ;;
            esac
            continue
          fi
          if [ "$d" = '$' ] && [ "${S:POS+1:1}" = '(' ]; then POS=$((POS + 2)); nest_dollar; continue; fi
          if [ "$d" = '`' ]; then nest_backtick; continue; fi
          cur+=$d; POS=$((POS + 1))
        done ;;
      '`') have=1; nest_backtick ;;
      '$')
        if [ "${S:POS+1:1}" = '(' ]; then have=1; POS=$((POS + 2)); nest_dollar
        else cur+='$'; have=1; POS=$((POS + 1)); fi ;;
      '#')
        if [ "$have" = 0 ]; then
          rest=${S:POS}; part=${rest%%$'\n'*}; POS=$((POS + ${#part}))
        else cur+='#'; POS=$((POS + 1)); fi ;;
      ';'|'|') flush; TOKS+=("$SEP"); POS=$((POS + 1)) ;;
      '&')
        if [ "${S:POS+1:1}" = '>' ]; then
          flush; POS=$((POS + 2)); [ "${S:POS:1}" = '>' ] && POS=$((POS + 1)); redir=1
        else flush; TOKS+=("$SEP"); POS=$((POS + 1)); fi ;;
      '(') flush; TOKS+=("$SEP"); parens=$((parens + 1)); POS=$((POS + 1)) ;;
      ')')
        flush
        if [ "$inner" = 1 ] && [ "$parens" -le 0 ]; then POS=$((POS + 1)); return; fi
        parens=$((parens - 1)); TOKS+=("$SEP"); POS=$((POS + 1)) ;;
      '>'|'<')
        case $cur in
          ''|*[!0-9]*) flush ;;
          *) cur=''; have=0 ;;   # file descriptor number, e.g. the 2 in 2>&1
        esac
        if [ "$c" = '<' ] && [ "${S:POS+1:1}" = '<' ] && [ "${S:POS+2:1}" != '<' ]; then
          POS=$((POS + 2)); dash=0
          [ "${S:POS:1}" = '-' ] && { dash=1; POS=$((POS + 1)); }
          while [ "${S:POS:1}" = ' ' ] || [ "${S:POS:1}" = $'\t' ]; do POS=$((POS + 1)); done
          delim=''
          while [ "$POS" -lt "${#S}" ]; do
            d=${S:POS:1}
            case $d in
              ' '|$'\t'|$'\n'|';'|'&'|'|'|'('|')'|'<'|'>') break ;;
              "'"|'"'|'\') ;;
              *) delim+=$d ;;
            esac
            POS=$((POS + 1))
          done
          HD_DELIMS+=("$delim"); HD_DASH+=("$dash")
        else
          POS=$((POS + 1))
          while :; do
            case ${S:POS:1} in '>'|'<'|'&'|'|') POS=$((POS + 1)) ;; *) break ;; esac
          done
          redir=1
        fi ;;
      *) cur+=$c; have=1; POS=$((POS + 1)) ;;
    esac
  done
  flush
}

tokenize() {
  S=$1; POS=0; TOKS=(); NEST=(); HD_DELIMS=(); HD_DASH=()
  tok_run 0
  ALL=("${TOKS[@]}" "$SEP" "${NEST[@]}")
}

# ---------------------------------------------------------------- helpers
expand_vars() {
  local p=$1
  p=${p//\$\{CLAUDE_PROJECT_DIR\}/${CLAUDE_PROJECT_DIR:-}}
  p=${p//\$CLAUDE_PROJECT_DIR/${CLAUDE_PROJECT_DIR:-}}
  p=${p//\$\{HOME\}/$HOME}
  p=${p//\$HOME/$HOME}
  p=${p//\$\{PWD\}/$EFF_DIR}
  p=${p//\$PWD/$EFF_DIR}
  printf '%s' "$p"
}

resolve() {   # resolve <base> <path>
  local p
  p=$(expand_vars "$2")
  case $p in
    /*) ;;
    '~') p=$HOME ;;
    '~/'*) p=$HOME/${p#\~/} ;;
    *) p=$1/$p ;;
  esac
  if [ -d "$p" ]; then (cd "$p" 2>/dev/null && pwd -P) || printf '%s' "$p"; else printf '%s' "$p"; fi
}

canon() { if [ -d "$1" ]; then (cd "$1" 2>/dev/null && pwd -P); else printf '%s' "$1"; fi; }

g() { GIT_OPTIONAL_LOCKS=0 git -C "$@" 2>/dev/null; }

SIM_DIR=''; SIM_BRANCH=''
current_branch() {
  local d; d=$(canon "$1")
  if [ -n "$SIM_DIR" ] && [ "$SIM_DIR" = "$d" ]; then printf '%s' "$SIM_BRANCH"; return; fi
  g "$1" symbolic-ref --short -q HEAD
}

norm_ref() {
  local r=$1
  r=${r#refs/heads/}; r=${r#heads/}
  printf '%s' "$r"
}

# Prints a reason when the path is the logo pack zip or a .env file other than .env.example.
bad_path() {
  local b=${1%/}
  b=${b##*/}; b=${b#\"}; b=${b%\"}
  if [ "$b" = "$ZIP_NAME" ]; then printf '%s' "$1"; return 0; fi
  if [ "$b" = .env ]; then printf '%s' "$1"; return 0; fi
  case $b in .env.example) return 1 ;; .env.*) printf '%s' "$1"; return 0 ;; esac
  return 1
}

STAGE_MSG='Never commit compromised-terminal-logo-pack.zip or a .env file (only .env.example is allowed). Secrets are added by the owner himself.'

# ---------------------------------------------------------------- git push
DSTS=(); DFORCE=()

add_refspec() {   # add_refspec <dir> <refspec> <force> <delete>
  local r=$2 f=$3 src dst
  case $r in +*) f=1; r=${r#+} ;; esac
  if [ "$4" = 1 ]; then dst=$r
  elif [[ $r == *:* ]]; then
    src=${r%%:*}; dst=${r#*:}
    if [ -z "$dst" ]; then if [ -z "$src" ]; then dst='*MATCH*'; else dst=$src; fi; fi
  else dst=$r
  fi
  if [ "$dst" = HEAD ] || [ "$dst" = @ ]; then
    dst=$(current_branch "$1"); [ -z "$dst" ] && dst='*UNKNOWN*'
  fi
  DSTS+=("$(norm_ref "$dst")"); DFORCE+=("$f")
}

check_push() {    # check_push <dir> <lead> <push args...>
  local dir=$1 lead=$2; shift 2
  local force=0 all=0 del=0 tags=0 dry=0 remote='' have_remote=0 endopts=0 a k ch refs=() cfg cur pd m line i dst
  while [ $# -gt 0 ]; do
    a=$1; shift
    if [ "$endopts" = 0 ]; then
      case $a in
        --) endopts=1; continue ;;
        --force|--force-with-lease|--force-with-lease=*) force=1; continue ;;
        --all|--branches|--mirror) all=1; continue ;;
        --delete) del=1; continue ;;
        --tags) tags=1; continue ;;
        --dry-run) dry=1; continue ;;
        --repo=*) remote=${a#--repo=}; have_remote=1; continue ;;
        --repo) remote=${1:-}; have_remote=1; shift; continue ;;
        --receive-pack|--exec|--push-option) shift; continue ;;
        --*) continue ;;
        -?*)
          k=1
          while [ "$k" -lt "${#a}" ]; do
            ch=${a:k:1}
            case $ch in
              f) force=1 ;; d) del=1 ;; n) dry=1 ;;
              o) [ $((k + 1)) -lt "${#a}" ] || shift; break ;;
            esac
            k=$((k + 1))
          done
          continue ;;
      esac
    fi
    if [ "$have_remote" = 0 ]; then remote=$a; have_remote=1; else refs+=("$a"); fi
  done
  [ "$dry" = 1 ] && return 0

  DSTS=(); DFORCE=()
  if [ "$all" = 1 ]; then
    DSTS=('*ALL*'); DFORCE=("$force")
  elif [ ${#refs[@]} -gt 0 ]; then
    for a in "${refs[@]}"; do add_refspec "$dir" "$a" "$force" "$del"; done
  elif [ "$tags" = 1 ]; then
    :   # only tags are pushed
  else
    cfg=$(g "$dir" config --get-regexp '^remote\..*\.push$' | cut -d' ' -f2-)
    if [ -n "$cfg" ]; then
      while IFS= read -r line; do [ -n "$line" ] && add_refspec "$dir" "$line" "$force" 0; done <<EOF
$cfg
EOF
    else
      cur=$(current_branch "$dir")
      if [ -z "$cur" ]; then
        DSTS=('*UNKNOWN*'); DFORCE=("$force")
      else
        pd=$(g "$dir" config --get push.default)
        case $pd in
          matching) DSTS=('*MATCH*') ;;
          upstream|tracking)
            m=$(g "$dir" config --get "branch.$cur.merge")
            DSTS=("$(norm_ref "${m:-$cur}")") ;;
          *) DSTS=("$cur") ;;
        esac
        DFORCE=("$force")
      fi
    fi
  fi

  i=0
  while [ "$i" -lt "${#DSTS[@]}" ]; do
    dst=${DSTS[$i]}
    if [ "$MODE" = mvp-push ] && [ "$lead" != 1 ]; then
      case $dst in
        mvp|'*ALL*'|'*MATCH*') block "$MVP_MSG" ;;
        '*UNKNOWN*') block "Blocked: git-guard could not tell which branch this push would update. Name it explicitly: git push origin claude/<topic>. $MVP_MSG" ;;
        *'*'*) if [[ mvp == $dst || refs/heads/mvp == $dst ]]; then block "$MVP_MSG"; fi ;;
      esac
    fi
    if [ "$MODE" = force-push ] && [ "${DFORCE[$i]}" = 1 ]; then
      case $dst in
        claude/?*) ;;
        '*ALL*') block "Blocked: force push with --all/--mirror. Force pushes are allowed only to your own claude/ branch, named explicitly." ;;
        '*MATCH*'|'*UNKNOWN*') block "Blocked: force push without a named branch. Force pushes are allowed only to your own claude/ branch; name it: git push --force-with-lease origin claude/<topic>." ;;
        *) block "Blocked: force push to '$dst'. Force pushes are allowed only to claude/ branches. Push without --force, or ask the lead." ;;
      esac
    fi
    i=$((i + 1))
  done
  return 0
}

# ---------------------------------------------------------------- git add / commit
check_add() {     # check_add <dir> <add args...>
  local dir=$1; shift
  local endopts=0 inter=0 a p r out line dry=()
  while [ $# -gt 0 ]; do
    a=$1; shift
    if [ "$endopts" = 0 ]; then
      case $a in
        --) endopts=1; dry+=("$a"); continue ;;
        -p|--patch|-i|--interactive|-e|--edit) inter=1; continue ;;
        -n|--dry-run|-v|--verbose) continue ;;
        --chmod|--pathspec-from-file) dry+=("$a" "${1:-}"); shift; continue ;;
        -*) dry+=("$a"); continue ;;
      esac
    fi
    if r=$(bad_path "$a"); then block "Blocked: git add of '$r'. $STAGE_MSG"; fi
    dry+=("$a")
  done
  [ "$inter" = 1 ] && return 0
  out=$(g "$dir" add --dry-run --ignore-missing "${dry[@]}")
  while IFS= read -r line; do
    case $line in "add '"*"'") p=${line#add \'}; p=${p%\'} ;; *) continue ;; esac
    if r=$(bad_path "$p"); then block "Blocked: this git add would stage '$r'. $STAGE_MSG Add it to .gitignore or name the files you mean."; fi
  done <<EOF
$out
EOF
  return 0
}

check_commit() {  # check_commit <dir> <commit args...>
  local dir=$1; shift
  local endopts=0 all=0 a k ch r p paths=() list
  while [ $# -gt 0 ]; do
    a=$1; shift
    if [ "$endopts" = 0 ]; then
      case $a in
        --) endopts=1; continue ;;
        --all) all=1; continue ;;
        --*=*) continue ;;
        --message|--file|--template|--reuse-message|--reedit-message|--author|--date|--fixup|--squash|--trailer|--cleanup|--pathspec-from-file) shift; continue ;;
        --*) continue ;;
        -?*)
          k=1
          while [ "$k" -lt "${#a}" ]; do
            ch=${a:k:1}
            case $ch in
              a) all=1 ;;
              m|F|C|c|t) [ $((k + 1)) -lt "${#a}" ] || shift; break ;;
              S|u) break ;;   # optional value is attached
            esac
            k=$((k + 1))
          done
          continue ;;
      esac
    fi
    paths+=("$a")
  done
  for p in "${paths[@]}"; do
    if r=$(bad_path "$p"); then block "Blocked: git commit of '$r'. $STAGE_MSG"; fi
  done
  list=$(g "$dir" diff --cached --name-only --diff-filter=d)
  if [ "$all" = 1 ]; then list="$list"$'\n'$(g "$dir" diff --name-only --diff-filter=d); fi
  if [ ${#paths[@]} -gt 0 ]; then list="$list"$'\n'$(g "$dir" ls-files -- "${paths[@]}"); fi
  while IFS= read -r p; do
    [ -z "$p" ] && continue
    if r=$(bad_path "$p"); then block "Blocked: this commit would include '$r'. $STAGE_MSG Unstage it with: git restore --staged '$r'"; fi
  done <<EOF
$list
EOF
  return 0
}

record_switch() { # record_switch <dir> <checkout/switch args...>
  local dir=$1; shift
  local a br=''
  while [ $# -gt 0 ]; do
    a=$1; shift
    case $a in
      --) break ;;
      -b|-B|-c|-C|--orphan) br=${1:-}; break ;;
      -) br=''; SIM_DIR=$(canon "$dir"); SIM_BRANCH=''; return ;;
      -*) ;;
      *) br=$a; break ;;
    esac
  done
  if [ -n "$br" ]; then SIM_DIR=$(canon "$dir"); SIM_BRANCH=$br; fi
}

# ---------------------------------------------------------------- dispatch
QUEUE=(); QDIR=()
ALIAS_DEPTH=0

handle_git() {    # handle_git <lead> <git args...>
  local lead=$1; shift
  local dir=$EFF_DIR sub al
  while [ $# -gt 0 ]; do
    case $1 in
      -C) dir=$(resolve "$dir" "${2:-.}"); shift; [ $# -gt 0 ] && shift ;;
      -C?*) dir=$(resolve "$dir" "${1#-C}"); shift ;;
      -c|--git-dir|--work-tree|--namespace|--config-env|--exec-path) shift; [ $# -gt 0 ] && shift ;;
      -*) shift ;;
      *) break ;;
    esac
  done
  [ $# -eq 0 ] && return 0
  sub=$1; shift
  case $sub in
    push) [ "$MODE" != staging ] && check_push "$dir" "$lead" "$@" ;;
    add|stage) [ "$MODE" = staging ] && check_add "$dir" "$@" ;;
    commit) [ "$MODE" = staging ] && check_commit "$dir" "$@" ;;
    checkout|switch) record_switch "$dir" "$@" ;;
    *)
      # A git alias could hide push/add/commit; expand it once.
      [ "$ALIAS_DEPTH" -ge 3 ] && return 0
      al=$(g "$dir" config --get "alias.$sub") || return 0
      [ -z "$al" ] && return 0
      ALIAS_DEPTH=$((ALIAS_DEPTH + 1))
      case $al in
        '!'*) QUEUE+=("${al#!}"); QDIR+=("$dir") ;;
        *)
          local saved_eff=$EFF_DIR words
          EFF_DIR=$dir
          tokenize "$al"
          words=("${TOKS[@]}")
          handle_git "$lead" "${words[@]}" "$@"
          EFF_DIR=$saved_eff ;;
      esac ;;
  esac
  return 0
}

analyze_segment() {
  local lead=0 first=1 cmd base a
  while [ $# -gt 0 ] && [[ $1 =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; do
    [ "$first" = 1 ] && [ "$1" = LEAD_MVP_PUSH=1 ] && lead=1
    first=0; shift
  done
  while [ $# -gt 0 ]; do
    case $1 in
      command|builtin|exec|nohup|time|sudo|'!'|'{'|'}'|then|do|else|elif|if|while|until) shift ;;
      env)
        shift
        while [ $# -gt 0 ]; do
          case $1 in -u|-C|-S) shift; [ $# -gt 0 ] && shift ;; -*) shift ;; *=*) shift ;; *) break ;; esac
        done ;;
      *) break ;;
    esac
  done
  [ $# -eq 0 ] && return 0
  cmd=$1; base=${cmd##*/}; shift
  case $base in
    cd|pushd)
      while [ $# -gt 0 ] && [[ $1 == -* ]] && [ "$1" != - ]; do shift; done
      if [ $# -eq 0 ]; then EFF_DIR=$HOME
      elif [ "$1" != - ]; then EFF_DIR=$(resolve "$EFF_DIR" "$1"); fi ;;
    bash|sh|zsh|dash|ksh)
      while [ $# -gt 0 ]; do
        case $1 in
          -*c*) [ $# -ge 2 ] && { QUEUE+=("$2"); QDIR+=("$EFF_DIR"); }; break ;;
          -*) shift ;;
          *) break ;;
        esac
      done ;;
    eval) [ $# -gt 0 ] && { QUEUE+=("$*"); QDIR+=("$EFF_DIR"); } ;;
    git) handle_git "$lead" "$@" ;;
  esac
  return 0
}

process_all() {
  local seg=() t
  for t in "${ALL[@]}" "$SEP"; do
    if [ "$t" = "$SEP" ]; then
      [ ${#seg[@]} -gt 0 ] && analyze_segment "${seg[@]}"
      seg=()
    else
      seg+=("$t")
    fi
  done
}

EFF_DIR=$(canon "$CWD")
tokenize "$CMD"
process_all
n=0
while [ ${#QUEUE[@]} -gt 0 ] && [ "$n" -lt 20 ]; do
  EFF_DIR=${QDIR[0]}; next=${QUEUE[0]}
  QUEUE=("${QUEUE[@]:1}"); QDIR=("${QDIR[@]:1}")
  tokenize "$next"
  process_all
  n=$((n + 1))
done
exit 0
