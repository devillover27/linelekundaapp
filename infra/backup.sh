#!/usr/bin/env bash
# Daily database backup, copied off the server with rclone. Example cron line:
#   15 2 * * * BACKUP_REMOTE=myremote:linelekunda /opt/linelekunda/infra/backup.sh
# Backups hold patient data: use an encrypted rclone remote ("rclone crypt").
set -euo pipefail
cd "$(dirname "$0")"
: "${BACKUP_REMOTE:?Set BACKUP_REMOTE to an rclone remote}"
dir=/var/backups/linelekunda
install -d -m 700 "$dir"
umask 077
file="$dir/$(date +%F-%H%M).dump"
docker compose exec -T postgres pg_dump -U linelekunda -Fc linelekunda > "$file.part"
docker compose exec -T postgres pg_restore --list < "$file.part" > /dev/null
mv "$file.part" "$file"
rclone copy "$file" "$BACKUP_REMOTE"
find "$dir" -name '*.dump' -mtime +7 -delete
