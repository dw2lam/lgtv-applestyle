#!/bin/bash
# wallpapers.sh: choose the launcher's wallpapers. Runs on a Mac, with nothing to install.
#
#   ./tools/wallpapers.sh --samples [N]     N landscapes from picsum.photos (default 8, up to 12)
#   ./tools/wallpapers.sh --folder <dir>    the photos in a folder, replacing the current ones
#   ./tools/wallpapers.sh --add <dir|file>  more photos, keeping the current ones
#   ./tools/wallpapers.sh --fetch <url>     every picture listed at a web address (JSON, text or a web page)
#   ./tools/wallpapers.sh --refresh         rebuild the list after deleting files from photos/
#   ./tools/wallpapers.sh --clear           no photos: the launcher shows a plain gradient
#
# Your own files are only read. Each photo is filled to 1920x1080, centred. The current wallpapers
# are replaced only once the new ones are ready, so a failed run changes nothing.
# Then send them to the TV:  cd launcher && TV_HOST=<ip> ./ship.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
HOME_DIR="$(cd "$HERE/../launcher/home" && pwd)"
PHOTOS="$HOME_DIR/photos"; THUMBS="$HOME_DIR/thumbs"
MOST=100              # Glasshouse takes launchers up to 50 MB; a photo is about 0.4 MB
usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
fail() { echo "$1" >&2; exit 1; }
command -v osascript >/dev/null || fail "This tool needs a Mac."

mkdir -p "$PHOTOS" "$THUMBS"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/photos" "$tmp/thumbs" "$tmp/in"
keep=0; count=0

# take <picture> <name> [smallest width]: fits it to the TV and stages it.
take() {
  local base name n=2 said
  base="$(printf %s "$2" | LC_ALL=C tr '[:upper:]' '[:lower:]' | LC_ALL=C sed 's/[^a-z0-9]/-/g; s/--*/-/g; s/^-//; s/-$//' | cut -c1-60)"
  name="${base:=photo}"
  while [ -e "$tmp/photos/$name.jpg" ] || { [ "$keep" = 1 ] && [ -e "$PHOTOS/$name.jpg" ]; }; do name="$base-$n"; n=$((n + 1)); done
  said="$(osascript -l JavaScript "$HERE/photo.js" "$1" "$tmp/photos/$name.jpg" "$tmp/thumbs/$name.jpg" "${3:-0}" 2>/dev/null || true)"
  case "$said" in
    ok) count=$((count + 1)); echo "  + $name" ;;
    small) echo "  - $2: too small, skipped" ;;
    *) rm -f "$tmp/photos/$name.jpg" "$tmp/thumbs/$name.jpg"; echo "  - $2: not a picture, skipped" ;;
  esac
}
download() { curl -fsSL --proto '=http,https' --proto-redir '=http,https' --max-time 60 "$1" -o "$2" 2>/dev/null; }
write_list() {
  local f first=1 n=0
  {
    echo "// Written by tools/wallpapers.sh."
    echo "var PHOTOS = ["
    for f in "$PHOTOS"/*.jpg; do
      [ -e "$f" ] || continue
      [ "$first" = 1 ] || echo ","
      first=0; printf '  { "f": "%s" }' "$(basename "$f")"
    done
    echo; echo "];"
  } > "$HOME_DIR/photos.js"
  for f in "$PHOTOS"/*.jpg; do [ -e "$f" ] && n=$((n + 1)); done
  echo "The launcher now has $n photo$([ "$n" = 1 ] || echo s). To send them to the TV: cd launcher && TV_HOST=<ip> ./ship.sh"
  [ "$n" -le "$MOST" ] || echo "That may be too many: Glasshouse takes launchers up to 50 MB, about $MOST photos." >&2
}
swap_in() {
  [ "$count" -gt 0 ] || fail "No usable pictures found. Nothing was changed."
  [ "$keep" = 1 ] || rm -f "$PHOTOS"/*.jpg "$THUMBS"/*.jpg
  mv "$tmp/photos"/*.jpg "$PHOTOS/"; mv "$tmp/thumbs"/*.jpg "$THUMBS/"
  write_list
}

mode="${1:-}"; arg="${2:-}"
case "$mode" in
  --samples)
    n="${arg:-8}"; [[ "$n" =~ ^[0-9]+$ ]] || usage
    # Landscapes chosen from picsum.photos (from Unsplash), by picture id. Photographers: README.
    for s in peak:235 lake:128 dunes:184 bay:218 meadow:110 range:296 dusk:213 beach:215 valley:28 hills:46 coast:10 summit:29; do
      [ "$n" -gt 0 ] || break
      n=$((n - 1))
      if download "https://picsum.photos/id/${s#*:}/1920/1080.jpg" "$tmp/in/x"; then take "$tmp/in/x" "${s%:*}"; else echo "  - ${s%:*}: couldn't download"; fi
    done
    swap_in ;;

  --folder|--add)
    [ -n "$arg" ] && [ -e "$arg" ] || usage
    [ "$mode" = --add ] && keep=1
    if [ -d "$arg" ]; then
      # The gallery itself holds only the TV-sized copies: reading it back would throw quality away.
      [ "$(cd "$arg" && pwd -P)" != "$(cd "$PHOTOS" && pwd -P)" ] || fail "That is the launcher's own folder. Keep your photos in another folder and point this at that."
      find -L "$arg" -maxdepth 1 -type f ! -name '.*' \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' -o -iname '*.heic' -o -iname '*.tif' -o -iname '*.tiff' \) | sort > "$tmp/list"
    else
      printf '%s\n' "$arg" > "$tmp/list"
    fi
    while IFS= read -r f; do b="$(basename "$f")"; take "$f" "${b%.*}"; done < "$tmp/list"
    swap_in ;;

  --fetch)
    [ -n "$arg" ] || usage
    download "$arg" "$tmp/page" || fail "Couldn't read $arg"
    # On a web page only links to pictures count; in a list every address is tried.
    sed -e 's#\\/#/#g' -e 's/&amp;/\&/g' "$tmp/page" | LC_ALL=C grep -oiE "https?://[^][\"'<>() ,\\\\]+" > "$tmp/all" || true
    if LC_ALL=C grep -qiE '<html|<!doctype' "$tmp/page"; then LC_ALL=C grep -iE '\.(jpe?g|png|webp|heic)([?#]|$)' "$tmp/all" > "$tmp/links" || true
    else cp "$tmp/all" "$tmp/links"; fi
    LC_ALL=C awk -v most="$MOST" '!seen[$0]++ && n++ < most' "$tmp/links" > "$tmp/list"
    while IFS= read -r u; do
      b="${u%%[?#]*}"; b="${b##*/}"
      if download "$u" "$tmp/in/x"; then take "$tmp/in/x" "${b%.*}" 1280; else echo "  - $u: couldn't download"; fi
    done < "$tmp/list"
    swap_in ;;

  --refresh) write_list ;;
  --clear) rm -f "$PHOTOS"/*.jpg "$THUMBS"/*.jpg; write_list ;;
  *) usage ;;
esac
