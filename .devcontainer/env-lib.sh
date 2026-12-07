# Shared helpers for the Dev Container env scripts. No side effects when sourced.

env_get() {
  key=$1
  file=$2
  if [ ! -f "$file" ]; then
    return 0
  fi
  line=$(grep -m 1 "^${key}=" "$file" || true)
  if [ -z "$line" ]; then
    return 0
  fi
  val=${line#*=}
  val=$(printf '%s' "$val" | tr -d '\r')
  val=$(printf '%s' "$val" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
  case "$val" in
    \"*\")
      val=${val#\"}
      val=${val%\"}
      ;;
    \'*\')
      val=${val#\'}
      val=${val%\'}
      ;;
  esac
  printf '%s' "$val"
}

set_if_empty() {
  file=$1
  key=$2
  value=$3
  current=$(env_get "$key" "$file")
  if grep -q "^${key}=" "$file" && [ -n "$current" ]; then
    return 0
  fi
  tmp=$(mktemp)
  found=0
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "${key}="*)
        if [ "$found" -eq 0 ]; then
          printf '%s=%s\n' "$key" "$value"
          found=1
        else
          printf '%s\n' "$line"
        fi
        ;;
      *)
        printf '%s\n' "$line"
        ;;
    esac
  done < "$file" > "$tmp"
  if [ "$found" -eq 0 ]; then
    printf '%s=%s\n' "$key" "$value" >> "$tmp"
  fi
  mv "$tmp" "$file"
}

shell_quote() {
  quoted=$(printf '%s' "$1" | sed "s/'/'\\\\''/g")
  printf "'%s'" "$quoted"
}
