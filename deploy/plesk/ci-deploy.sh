#!/bin/bash
# Sends a built site to the Plesk server from GitHub Actions (deploy/plesk/README.md).
#
#   ci-deploy.sh <prod|stage> <release-id> <dist-dir>
#
# PLESK_DEPLOY_KEY is the web deploy key's private half (an environment secret). The server
# pins that key to ssh-deploy, which accepts only upload and activate.
set -euo pipefail

env_name="$1"
id="$2"
dist="$3"
here="$(cd "$(dirname "$0")" && pwd)"

: "${PLESK_DEPLOY_KEY:?the PLESK_DEPLOY_KEY secret is not set for this environment}"
cp "$here/htaccess" "$dist/.htaccess"
tar -czf site.tgz -C "$dist" .

mkdir -p ~/.ssh
chmod 700 ~/.ssh
printf '%s\n' "$PLESK_DEPLOY_KEY" > ~/.ssh/plesk_deploy
chmod 600 ~/.ssh/plesk_deploy

ssh_plesk() {
  ssh -i ~/.ssh/plesk_deploy -o IdentitiesOnly=yes -o BatchMode=yes \
    -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$here/known_hosts" \
    -o ConnectTimeout=20 -p 65432 speranta@plesk.adventist.ro "$@"
}

ssh_plesk upload "$env_name" "$id" < site.tgz
ssh_plesk activate "$env_name" "$id"
