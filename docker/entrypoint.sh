#!/bin/sh
# Starts as root so a bind-mounted /data can be given to PUID:PGID, then
# replaces this process with the app. The app does not keep root.
set -eu

puid="${PUID:-1654}"
pgid="${PGID:-1654}"

case "$puid" in
  ''|*[!0-9]*|0|0*)
    echo "PUID must be a positive integer." >&2
    exit 1
    ;;
esac

case "$pgid" in
  ''|*[!0-9]*)
    echo "PGID must be a non-negative integer." >&2
    exit 1
    ;;
  0*)
    if [ "$pgid" != 0 ]; then
      echo "PGID must be a non-negative integer." >&2
      exit 1
    fi
    ;;
esac

if [ "${#puid}" -gt 10 ] || [ "${#pgid}" -gt 10 ]; then
  echo "PUID and PGID must be numbers of at most 10 digits." >&2
  exit 1
fi

cd /app

if [ "$(id -u)" -eq 0 ]; then
  # /data holds yala.db and the SQLite WAL files (yala.db-wal, yala.db-shm).
  chown -R "$puid:$pgid" /data
  echo "yala: starting as ${puid}:${pgid}" >&2
  exec /sbin/su-exec "$puid:$pgid" /usr/bin/dotnet Yala.Api.dll
fi

echo "yala: starting as $(id -u):$(id -g)" >&2
exec /usr/bin/dotnet Yala.Api.dll
