# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0

# The deploy key may only rsync into the site folder on the host (rrsync), so
# the target path is relative to that folder. The server side is the noslides
# role in werkzeughalle.
SITE_HOST ?= noslides-deploy@noslides.dev
# Trust only the pinned host key, never one seen for the first time.
SITE_SSH  := ssh -o UserKnownHostsFile=deploy/known_hosts -o StrictHostKeyChecking=yes

.PHONY: deploy-site
# Copies site/ to the web host. nginx serves new files at once.
# Needs the deploy key as ~/.ssh/id_ed25519 or in ssh-agent; see deploy/README.md.
deploy-site:
	rsync -av --delete -e '$(SITE_SSH)' site/ $(SITE_HOST):./
