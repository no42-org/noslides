# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0

# Where the landing page lives. The deploy key may only rsync into
# /srv/noslides.dev on the host (rrsync), so SITE_DIR is relative to that folder.
SITE_HOST ?= deploy@noslides.dev
SITE_DIR  ?= .
# Trust only the pinned host key, never one seen for the first time.
SITE_SSH  := ssh -o UserKnownHostsFile=deploy/known_hosts -o StrictHostKeyChecking=yes

.PHONY: deploy-site
# Copies site/ and the compose file to the web host. nginx serves new files
# at once. A changed compose file needs `docker compose up -d` on the host.
# Needs the deploy key as ~/.ssh/id_ed25519 or in ssh-agent; see deploy/README.md.
deploy-site:
	rsync -av --delete -e '$(SITE_SSH)' site/ $(SITE_HOST):$(SITE_DIR)/site/
	rsync -av -e '$(SITE_SSH)' deploy/compose.yml $(SITE_HOST):$(SITE_DIR)/compose.yml
