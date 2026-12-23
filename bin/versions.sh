#!/bin/bash
PKG=${1:-db}
YELLOW='\033[33m'
GREEN='\033[32m'   # color for version numbers
PURPLE='\033[35m'  # color for package name
DIM='\033[2m'      # muted text
RESET='\033[0m'

# Determine package directory
if [ -d "packages/$PKG" ]; then
  PKG_DIR="packages/$PKG"
elif [ -d "apps/$PKG" ]; then
  PKG_DIR="apps/$PKG"
else
  PKG_DIR=""
fi

# ---- Read package name and local version ----
if [ -n "$PKG_DIR" ] && [ -f "$PKG_DIR/package.json" ]; then
  PKG_NAME=$(grep -m 1 '^[[:space:]]*"name":' "$PKG_DIR/package.json" \
    | sed -E 's/.*"name":[[:space:]]*"([^"]+)".*/\1/')
  LOCAL_VER=$(grep -m 1 '^[[:space:]]*"version":' "$PKG_DIR/package.json" \
    | sed -E 's/.*"version":[[:space:]]*"([^"]+)".*/\1/')
else
  PKG_NAME=""
  LOCAL_VER=""
fi
[ -z "$PKG_NAME" ] && PKG_NAME="@nan0web/$PKG"
DISPLAY_NAME="${PURPLE}${PKG_NAME}${RESET}"

# ---- Compute npm version -------------------
INFO_OUT=$(pnpm info "$PKG_NAME" version 2>&1)
INFO_EXIT=$?
if [ $INFO_EXIT -eq 0 ]; then
  NPM_VER=$(echo "$INFO_OUT" | tail -n 1)
else
  NPM_VER=""
fi

# ---- Prepare display values -----------------
display_local=$([ -n "$LOCAL_VER" ] && echo "$LOCAL_VER" || echo "${YELLOW}missing${RESET}")
display_npm=$([ -n "$NPM_VER" ] && echo "$NPM_VER" || echo "${YELLOW}missing${RESET}")

# ---- Helper: group sorted versions by major -
group_by_major() {
  awk '{
    ver = $0
    sub(/^.*@/, "", ver)
    sub(/^v/, "", ver)
    split(ver, a, ".")
    maj = a[1]
    if (maj != prev) {
      if (NR > 1) print ""
      printf " - %s", $0
      prev = maj
    } else {
      printf " %s", $0
    }
  }
  END { if (NR > 0) print "" }'
}

# ---- Output version line --------------------
echo ""
echo -e "Version of ${DISPLAY_NAME}: ${GREEN}${display_local}${RESET} | npm ${GREEN}${display_npm}${RESET}"

# ---- GIT status -----------------------------
echo ""
echo -e "GIT status for ${DISPLAY_NAME}:"
STATUS_OUT=$(pnpm --filter "$PKG_NAME" exec git status --short . \
  | awk '{ x=substr($0,1,1); y=substr($0,2,1); rest=substr($0,3); if (x==" ") x="·"; if (y==" ") y="·"; print " " x y rest }' \
  | grep .)
if [ -n "$STATUS_OUT" ]; then
  echo -e " ${DIM}SW - Stage | Working tree${RESET}"
  echo "$STATUS_OUT"
else
  echo ' + clean worktree'
fi

# ---- GIT tags grouped by major --------------
echo ""
echo -e "GIT tag for ${DISPLAY_NAME}:"
TAGS=$(git tag -l --sort=-v:refname | grep -F "$PKG_NAME@")
if [ -n "$TAGS" ]; then
  echo "$TAGS" | group_by_major
else
  echo -e "${YELLOW} - no tags${RESET}"
fi

# ---- Release docs grouped by major ----------
echo ""
echo -e "Release docs for ${DISPLAY_NAME}:"
if [ -n "$PKG_DIR" ] && [ -d "$PKG_DIR/releases" ]; then
  DOCS=$(find "$PKG_DIR/releases" -maxdepth 3 -type d -name "v*" 2>/dev/null \
    | while IFS= read -r d; do basename "$d"; done | sort -Vr)
  if [ -n "$DOCS" ]; then
    echo "$DOCS" | group_by_major
  else
    echo ' - no release docs'
  fi
else
  echo ' - no release docs'
fi