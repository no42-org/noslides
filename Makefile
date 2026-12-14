# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0

# Where the landing page lives. The directory must exist and be writable by you.
SITE_HOST ?= phatt.labmonkeys.tech
SITE_DIR  ?= /srv/noslides.dev

.PHONY: deploy-site
# Copies site/ and the compose file to the web host. nginx serves new files
# at once. Start the container once by hand: `sudo docker compose up -d` in SITE_DIR.
deploy-site:
	rsync -av --delete site/ $(SITE_HOST):$(SITE_DIR)/site/
	rsync -av deploy/compose.yml $(SITE_HOST):$(SITE_DIR)/compose.yml
