#!/usr/bin/env bash
# The single gate (spec §5): reports only, never modifies the tree (L02).
set -uo pipefail
export LC_ALL=C

CHECKS=(preconditions "registry shape" typecheck "unit tests" "secret scan" "token law" "scale and ladder" "vite build" "bundle sizes" "offline assets" "gate writes nothing")

gate_aborted() {
  printf 'FAIL  %s\nGATE: FAIL (1 check(s) failed, 0 pass, 0 skip)\n' "$1"
  exit 1
}

command -v git >/dev/null 2>&1 || gate_aborted "git absent — the gate reads tracked files and the git index"
root=$(git rev-parse --show-toplevel 2>/dev/null) || gate_aborted "not inside a git work tree"
cd "$root" || gate_aborted "cannot enter the work tree root"

pass=0
fail=0
skip=0

emit() {
  case $1 in
    PASS) pass=$((pass + 1)) ;;
    FAIL) fail=$((fail + 1)) ;;
    SKIP) skip=$((skip + 1)) ;;
  esac
  printf '%s  %s\n' "$1" "$2"
}

detail() { printf '%s\n' "$1" | sed '/^[[:space:]]*$/d; s/^/      /'; }

if ! git rev-parse -q --verify HEAD >/dev/null 2>&1; then
  for check in "${CHECKS[@]}"; do printf 'SKIP  %s (pre-init)\n' "$check"; done
  printf 'GATE: SKIP (pre-init)\n'
  exit 2
fi

WORK=$(mktemp -d) || gate_aborted "no scratch directory for command output"
trap 'rm -rf "$WORK"' EXIT
git status --porcelain >"$WORK/tree.before"

row_status() {
  awk -F'|' -v id="$1" '
    function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
    substr($0, 1, 1) == "|" && trim($2) == id { print trim($4); exit }
  ' docs/TASKS.md 2>/dev/null
}

# A step measures only once its owning registry row is DONE; until then the row id is the reason.
should_measure() {
  local status
  status=$(row_status "$2")
  if [[ -z $status ]]; then
    emit FAIL "$1 — docs/TASKS.md has no $2 row (orphan deliverable)"
    return 1
  fi
  if [[ $status != DONE ]]; then
    emit SKIP "$1 ($2 not DONE)"
    return 1
  fi
  return 0
}

run_owned() {
  local name=$1 row=$2 log rc=0
  shift 2
  LAST_RC=0
  should_measure "$name" "$row" || return 0
  log="$WORK/$(printf '%s' "$name" | tr ' ' '-').log"
  "$@" >"$log" 2>&1 || rc=$?
  LAST_RC=$rc                     # a later step that measures this command's artifact must not read a stale tree
  if (( rc == 0 )); then
    emit PASS "$name"
  else
    emit FAIL "$name — exit $rc"
    detail "$(tail -n 8 "$log")"
  fi
}

# 1. preconditions — a broken precondition is a failure, never a skip.
absent=()
command -v node >/dev/null 2>&1 || absent+=("node")
command -v npm >/dev/null 2>&1 || absent+=("npm")
git ls-files --error-unmatch -- package-lock.json >/dev/null 2>&1 ||
  absent+=("package-lock.json in the git index (L18; a copy on disk is not enough)")
[[ -d node_modules ]] || absent+=("node_modules (run npm ci)")
if (( ${#absent[@]} == 0 )); then
  emit PASS "preconditions (node $(node -v), npm $(npm -v))"
else
  emit FAIL "preconditions — absent: ${absent[*]}"
fi

# 2. registry shape — docs/TASKS.md is the only source of Status; the gate never infers it from files.
registry_problems=$(awk -F'|' '
  function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
  substr($0, 1, 1) != "|" { next }
  {
    id = trim($2); task = trim($3); status = trim($4); notes = trim($5)
    if (!header) {
      if (id == "ID" && task == "Task" && status == "Status" && notes == "Notes/PR") { header = 1; next }
      if (id ~ /^[-: ]+$/) { next }
      printf "the first table is not the registry: header reads \"%s|%s|%s|%s\"\n", id, task, status, notes
      next
    }
    if (id ~ /^[-: ]+$/) { next }
    if (NF - 2 != 4) { printf "row \"%s\" has %d columns, the registry has exactly 4\n", id, NF - 2; next }
    if (status != "TODO" && status != "DOING" && status != "DONE" && status != "DROPPED")
      printf "row %s has Status \"%s\", outside {TODO, DOING, DONE, DROPPED}\n", id, status
    if (status == "DONE" && notes !~ /^PR #[0-9]+$/ && notes !~ /^@ [0-9a-f]+$/)
      printf "row %s is DONE without a PR #N (or @ sha) proof in Notes/PR\n", id
  }
  END { if (!header) print "docs/TASKS.md carries no ID|Task|Status|Notes/PR table" }
' docs/TASKS.md 2>/dev/null)

task_doc_problems=""
if [[ -d docs/tasks ]]; then
  for doc in docs/tasks/*.md; do
    [[ -e $doc ]] || continue
    stem=$(basename "$doc" .md)
    if [[ ! $stem =~ ^T[0-9]{3}-.+$ ]]; then
      task_doc_problems+="task doc $stem is not named TNNN-<slug>.md"$'\n'
      continue
    fi
    if [[ -z $(row_status "${stem:0:4}") ]]; then
      task_doc_problems+="task doc $stem has no ${stem:0:4} row in docs/TASKS.md"$'\n'
    fi
  done
fi

if [[ -z $registry_problems && -z $task_doc_problems ]]; then
  emit PASS "registry shape ($(grep -c '^| T[0-9][0-9][0-9] |' docs/TASKS.md) rows, 4 columns)"
else
  emit FAIL "registry shape"
  detail "${registry_problems}
${task_doc_problems}"
fi

# 3-4. project checks
run_owned "typecheck" T001 npm run typecheck
run_owned "unit tests" T006 npm run test

# 5. secret / machine-path scan — full tracked content plus sensitive names in the git index (L15/L17).
secret_patterns=(
  'AKIA[0-9A-Z]{16}'
  'gh[pousr]_[A-Za-z0-9]{36,}'
  'xox[baprs]-[0-9A-Za-z]{10,}'
  'AIza[0-9A-Za-z_-]{35}'
  '(sk|rk)_(live|test)_[0-9A-Za-z]{20,}'
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  '/(home|Users|private|Volumes|tmp)/[A-Za-z0-9._-]{2,}/'
  '(^|[^[:alnum:]])[A-Za-z]:[/\\][A-Za-z0-9._-]{2,}[/\\]'
  '(secr[e]t|passwor[d]|api[_ -]?key|access[_ -]?token|client[_ -]?secret|auth[_ -]?token)[[:space:]]*[:=][[:space:]]*[^[:space:]]{0,2}[A-Za-z0-9+/.=_-]{16,}'
)
content_hits=$(git ls-files -z | xargs -0 -r grep -IEHn "${secret_patterns[@]/#/-e}" 2>/dev/null | head -n 20)
name_hits=$(git ls-files | grep -E '(^|/)\.env($|\.|[^A-Za-z0-9])|(^|/)local\.properties$|\.jks$|\.keystore$')
tracked_count=$(git ls-files | grep -c .)

if [[ -z $content_hits && -z $name_hits ]]; then
  emit PASS "secret scan ($tracked_count tracked files, sensitive index names clear)"
else
  emit FAIL "secret scan"
  [[ -n $content_hits ]] && detail "content matches:
$content_hits"
  [[ -n $name_hits ]] && detail "sensitive file names in the git index:
$name_hits"
fi

# 6. token-parity law (spec §5): no --* use outside @theme in src/, no inline hex in a component.
check_tokens() {
  local declared used undeclared hex expected actual pin_problems=""
  declared=$(awk '
    started && /^[ \t]*}/ { started = 0 }
    started && match($0, /^[ \t]*--[A-Za-z0-9-]+[ \t]*:/) {
      name = substr($0, RSTART, RLENGTH); gsub(/[ \t:]/, "", name); sub(/^--/, "", name); print name
    }
    /^[[:space:]]*@theme([[:space:]]|$)/ { started = 1 }
  ' src/index.css 2>/dev/null | sort -u | grep .)
  used=$(grep -rhoE 'var\(--[A-Za-z0-9-]+' src --include='*.css' --include='*.ts' --include='*.tsx' 2>/dev/null |
    sed 's/^var(--//' | sort -u | grep .)
  undeclared=$(comm -23 <(printf '%s\n' "$used") <(printf '%s\n' "$declared") | grep .)
  hex=$(grep -rnE '#[0-9a-fA-F]{3,8}\b' src --include='*.tsx' 2>/dev/null)

  # The vendored prototype is a static reference pinned by sha256 (spec §5), never a runtime asset.
  if [[ ! -f docs/ui/prototype.sha256 ]]; then
    pin_problems+="docs/ui/prototype.sha256 is absent — nothing pins docs/ui/prototype.html"$'\n'
  elif [[ ! -f docs/ui/prototype.html ]]; then
    pin_problems+="docs/ui/prototype.html is absent but still pinned"$'\n'
  else
    expected=$(tr -cd '0-9a-fA-F' <docs/ui/prototype.sha256 | head -c 64)
    if [[ ! $expected =~ ^[0-9a-f]{64}$ ]]; then
      pin_problems+="docs/ui/prototype.sha256 does not hold a 64-hex sha256"$'\n'
    elif command -v sha256sum >/dev/null 2>&1; then
      actual=$(sha256sum docs/ui/prototype.html | cut -d' ' -f1)
      [[ $actual == "$expected" ]] || pin_problems+="docs/ui/prototype.html drifted from its pin: $actual != $expected"$'\n'
    elif command -v shasum >/dev/null 2>&1; then
      actual=$(shasum -a 256 docs/ui/prototype.html | cut -d' ' -f1)
      [[ $actual == "$expected" ]] || pin_problems+="docs/ui/prototype.html drifted from its pin: $actual != $expected"$'\n'
    else
      pin_problems+="no sha256 tool on PATH (sha256sum or shasum) — the pin cannot be verified"$'\n'
    fi
  fi

  if [[ -z $undeclared && -z $hex && -z $pin_problems ]]; then
    emit PASS "token law ($(printf '%s\n' "$declared" | grep -c .) declared tokens, prototype pinned)"
  else
    emit FAIL "token law"
    [[ -n $undeclared ]] && detail "$(printf '%s\n' "$undeclared" | sed 's/^/token used outside @theme: --/')"
    [[ -n $hex ]] && detail "inline hex in .tsx:
$hex"
    [[ -n $pin_problems ]] && detail "$pin_problems"
  fi
}
if should_measure "token law" T004; then check_tokens; fi

# 6c. scale and ladder law (spec §5, T014 acceptance): the screens carry the eight declared type roles and
# no other text size, a form never hands validation to the browser engine, and the tonal ladder is strictly
# monotonic in both themes with the elevation direction inverted between them.
check_scale() {
  local problems="" roles role_problems declared used_names stray stray_roles lead track forms ladder

  roles=$(awk '
    function flush() {
      if (name != "") {
        total++
        if (!fs) role_problems = role_problems ".t-" name " declares no font-size" ORS
        if (!lh) role_problems = role_problems ".t-" name " declares no line-height" ORS
      }
      name = ""; fs = 0; lh = 0
    }
    /^\.t-[a-z]+[ \t]*\{/ { flush(); name = $0; sub(/^\.t-/, "", name); sub(/[ \t]*\{.*/, "", name); next }
    name != "" && /font-size:/ { fs = 1 }
    name != "" && /line-height:/ { lh = 1 }
    /^}/ { flush() }
    END { printf "%d\n%s", total, role_problems }
  ' src/index.css 2>/dev/null)
  if [[ $(printf '%s' "$roles" | head -1) != 8 ]]; then
    problems+="the type scale has $(printf '%s' "$roles" | head -1) role(s) in src/index.css, not 8"$'\n'
  fi
  problems+="$(printf '%s\n' "$roles" | tail -n +2)"

  # Usage side of the same name list: a role the components spell wrongly (or one that gets renamed in the
  # stylesheet) still counts as one of the eight, so only the use side can see it. The token must start a
  # class attribute or follow a space — a bare \b also reads the `t-lg` inside `rounded-t-lg` as a role.
  declared=$(grep -oE '^\.t-[a-z]+' src/index.css 2>/dev/null | sed 's/^\.//' | sort -u)
  used_names=$(grep -rhoE '(^|[ "'"'"'`])t-[a-z]+\b' src --include='*.tsx' index.html 2>/dev/null |
    tr -d ' "'"'"'`' | sort -u)
  stray_roles=$(comm -23 <(printf '%s\n' "$used_names") <(printf '%s\n' "$declared") | grep .)
  [[ -n $stray_roles ]] && problems+="$(printf '%s\n' "$stray_roles" | sed 's/^/role used but not declared: /')"

  stray=$(grep -rnoE '\btext-(xs|sm|base|lg|xl|[2-9]xl)\b|\btext-\[[0-9.]+(px|rem|em|%)\]' src --include='*.tsx' index.html 2>/dev/null)
  [[ -n $stray ]] && problems+="text outside the type roles:
$stray"$'\n'

  lead=$(grep -rnoE '\bleading-[a-z0-9]+' src --include='*.tsx' index.html 2>/dev/null)
  [[ -n $lead ]] && problems+="a role owns the line box, so a leading utility here would be silently overridden:
$lead"$'\n'

  track=$(grep -rnE 't-(title|display)[^"]*tracking-|tracking-[^"]*t-(title|display)' src --include='*.tsx' index.html 2>/dev/null)
  [[ -n $track ]] && problems+="tracking set beside the role that already carries it:
$track"$'\n'

  forms=$(grep -rn '<form' src --include='*.tsx' 2>/dev/null | grep -v 'noValidate')
  [[ -n $forms ]] && problems+="a form without noValidate hands validation to the engine:
$forms"$'\n'

  # Elevation order, not declaration order: the base surface sits between lowest and low in the prototype's
  # own hexes, so the ladder reads lowest -> base -> low -> container -> high -> highest. Light descends,
  # dark ascends — both directions are pinned, because a law that only asks for "some" strict order is
  # satisfied by a theme whose steps run the wrong way.
  ladder=$(awk '
    function hex2(ch) { return index("0123456789abcdef", tolower(ch)) - 1 }
    function lum(h, i, c, v) {
      for (i = 0; i < 3; i++) {
        c = (hex2(substr(h, 1 + i * 2, 1)) * 16 + hex2(substr(h, 2 + i * 2, 1))) / 255
        if (hex2(substr(h, 1 + i * 2, 1)) < 0 || c != c) return -1
        v[i + 1] = (c <= 0.03928) ? c / 12.92 : exp(2.4 * log((c + 0.055) / 1.055))
      }
      return 0.2126 * v[1] + 0.7152 * v[2] + 0.0722 * v[3]
    }
    BEGIN { n = split("md-surface-lowest md-surface md-surface-low md-surface-container md-surface-high md-surface-highest", order, " ") }
    /@theme[ \t]+static/ { region = "light" }
    /^\[data-theme="dark"\]/ { region = "dark" }
    /^[ \t]*\}/ { region = "" }
    region != "" && match($0, /--[A-Za-z0-9-]+[ \t]*:[ \t]*#[0-9a-fA-F]{6}/) {
      pair = substr($0, RSTART, RLENGTH)
      key = pair; sub(/[ \t]*:.*/, "", key); sub(/^--/, "", key)
      val = pair; sub(/^.*#/, "", val)
      hexes[region, key] = val
    }
    END {
      for (t = 1; t <= 2; t++) {
        theme = (t == 1) ? "light" : "dark"
        prev = -1
        for (i = 1; i <= n; i++) {
          h = hexes[theme, order[i]]
          if (h == "") { print theme " has no --" order[i]; continue }
          l = lum(h)
          if (l < 0) { print theme " --" order[i] " is not a 6-digit hex"; continue }
          if (i > 1) {
            if (theme == "light" && !(l < prev)) print "light ladder step " i-1 "->" i " does not darken (" prev " -> " l ")"
            if (theme == "dark" && !(l > prev)) print "dark ladder step " i-1 "->" i " does not lighten (" prev " -> " l ")"
          }
          prev = l
        }
      }
    }
  ' src/index.css 2>/dev/null)
  [[ -n $ladder ]] && problems+="tonal ladder:
$ladder"$'\n'

  if [[ -z $problems ]]; then
    emit PASS "scale and ladder (8 roles, 6-rung ladder monotonic in 2 themes, forms noValidate)"
  else
    emit FAIL "scale and ladder"
    detail "$problems"
  fi
}
if should_measure "scale and ladder" T014; then check_scale; fi

# 6b. offline law (spec §5, T004 acceptance): the shipped artifact must fetch nothing off-device.
# Bundled React carries w3.org namespace literals, so only loadable references count: an
# attribute in the HTML entry or a url() in the emitted CSS. Called after the build.
check_offline() {
  local build_rc=$1 hits files=()
  if (( build_rc != 0 )); then
    emit FAIL "offline assets — no artifact to read (vite build exited $build_rc)"
    return
  fi
  if [[ ! -d dist ]]; then
    emit FAIL "offline assets — dist/ absent after a passing build"
    return
  fi
  mapfile -t files < <(find dist -type f \( -name '*.html' -o -name '*.css' \) | sort)
  if (( ${#files[@]} == 0 )); then
    emit FAIL "offline assets — dist/ holds no html or css to read"
    return
  fi
  hits=$(grep -honE '(src|href)[[:space:]]*=[[:space:]]*["'"'"']?(https?:)?//[^"'"'"' >]+|url\(["'"'"']?(https?:)?//[^)"'"'"']+' \
    "${files[@]}" 2>/dev/null | head -n 12)
  if [[ -z $hits ]]; then
    emit PASS "offline assets (${#files[@]} html/css artifact(s), no off-device reference)"
  else
    emit FAIL "offline assets — the built page loads something external"
    detail "$hits"
  fi
}

# 7-8. build, then the bundle measurement against the caps the owner set (L25).
sum_groups() {
  awk '
    $2 == "total" { next }
    {
      total += $1
      if ($2 ~ /\.(woff2?|ttf|otf|eot)$/) fonts += $1
      else if ($2 ~ /\.css$/) css += $1
      else if ($2 ~ /\.(m?js|cjs)$/) js += $1
    }
    END { printf "%d %d %d %d\n", fonts, css, js, total }
  '
}

cap_from_budget() {
  sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p" tools/bundle-budget.json | head -n 1
}

check_bundle() {
  local build_rc=$1 file_count sizes gzip_sizes fonts css js total
  local cap_fonts cap_css cap_js cap_total over="" missing=()
  if [[ ! -f tools/bundle-budget.json ]]; then
    emit FAIL "bundle sizes — tools/bundle-budget.json absent (nothing to measure against)"
    return
  fi
  if (( build_rc != 0 )); then
    emit FAIL "bundle sizes — no artifact to measure (vite build exited $build_rc)"
    return
  fi
  if [[ ! -d dist ]]; then
    emit FAIL "bundle sizes — dist/ absent after a passing build"
    return
  fi
  cap_fonts=$(cap_from_budget fonts)
  cap_css=$(cap_from_budget css)
  cap_js=$(cap_from_budget js)
  cap_total=$(cap_from_budget total)
  [[ $cap_fonts =~ ^[0-9]+$ ]] || missing+=("fonts")
  [[ $cap_css =~ ^[0-9]+$ ]] || missing+=("css")
  [[ $cap_js =~ ^[0-9]+$ ]] || missing+=("js")
  [[ $cap_total =~ ^[0-9]+$ ]] || missing+=("total")
  if (( ${#missing[@]} > 0 )); then
    emit FAIL "bundle sizes — tools/bundle-budget.json has no numeric cap for ${missing[*]}"
    return
  fi
  file_count=$(find dist -type f | wc -l)
  if (( file_count == 0 )); then
    emit FAIL "bundle sizes — dist/ holds no files after a passing build"
    return
  fi
  sizes=$(find dist -type f -exec wc -c {} + 2>/dev/null | sum_groups)
  read -r fonts css js total <<<"$sizes"
  over=""
  (( fonts > cap_fonts )) && over+="fonts ${fonts} B over cap ${cap_fonts} B"$'\n'
  (( css > cap_css )) && over+="css ${css} B over cap ${cap_css} B"$'\n'
  (( js > cap_js )) && over+="js ${js} B over cap ${cap_js} B"$'\n'
  (( total > cap_total )) && over+="total ${total} B over cap ${cap_total} B"$'\n'
  local report="fonts ${fonts}/${cap_fonts} · css ${css}/${cap_css} · js ${js}/${cap_js} · total ${total}/${cap_total} raw B"
  if [[ -z $over ]]; then
    emit PASS "bundle sizes ($report)"
  else
    emit FAIL "bundle sizes ($report) — over cap"
    detail "$over"
  fi
  if command -v gzip >/dev/null 2>&1; then
    local gf gc gj gt
    gzip_sizes=$(find dist -type f -exec sh -c 'printf "%s %s\n" "$(gzip -9 -c "$1" | wc -c)" "$1"' _ {} \; | sum_groups)
    read -r gf gc gj gt <<<"$gzip_sizes"
    detail "gzip -9 per file, information only: fonts ${gf} · css ${gc} · js ${gj} · all ${gt} B"
  fi
}

LAST_RC=0
run_owned "vite build" T001 npm run build
build_rc=$LAST_RC

if should_measure "bundle sizes" T001; then
  check_bundle "$build_rc"
fi

if should_measure "offline assets" T004; then
  check_offline "$build_rc"
fi

# 9. self-check: the gate cannot certify a tree it rewrote.
git status --porcelain >"$WORK/tree.after"
if cmp -s "$WORK/tree.before" "$WORK/tree.after"; then
  emit PASS "gate writes nothing"
else
  emit FAIL "gate writes nothing — the tree changed during the run"
  detail "$(diff -u "$WORK/tree.before" "$WORK/tree.after" | tail -n +3)"
fi

if (( fail > 0 )); then
  printf 'GATE: FAIL (%d check(s) failed, %d pass, %d skip)\n' "$fail" "$pass" "$skip"
  exit 1
fi
printf 'GATE: PASS (%d pass, %d skip)\n' "$pass" "$skip"
exit 0
