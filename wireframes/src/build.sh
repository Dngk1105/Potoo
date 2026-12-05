#!/bin/sh
# Rebuild wireframes/*.html from src/ and the wireframe skill's kit (embedded verbatim).
# Usage: sh wireframes/src/build.sh   (run from repo root)
# Needs the wireframe skill kit at .claude/skills/wireframe/references (installed locally, not in git).
set -e
S="wireframes/src"; R=".claude/skills/wireframe/references"; O="wireframes"
build() {
  {
    printf '<!DOCTYPE html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n<style>\n' "$1"
    cat "$R/design-system.css" "$R/viewer.css" "$S/custom.css"
    printf '</style>\n</head>\n'; cat "$S/$2"
    printf '<script>\n'; cat "$R/viewer.js"; printf '\n</script>\n</body>\n</html>\n'
  } > "$O/$3"
}
build "Phô tô bút — wireframes" body-main.html wireframes-photobooth.html
build "Phô tô bút — lobby, bảng ý tưởng" body-thumbs.html wireframes-photobooth-thumbnails.html
