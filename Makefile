# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0

# The deploy key may only rsync into the site folder on the host (rrsync), so
# the target path is relative to that folder. The server side is the noslides
# role in werkzeughalle.
SITE_HOST ?= noslides-deploy@noslides.dev
# Trust only the pinned host key, never one seen for the first time.
SITE_SSH  := ssh -o UserKnownHostsFile=deploy/known_hosts -o StrictHostKeyChecking=yes
# The footer of every page links the commit it was deployed from, and the
# asset links carry it as ?v= so browsers fetch new CSS and JS after a deploy.
COMMIT    := $(shell git rev-parse --short=7 HEAD)

.PHONY: site deploy-site
# Copies site/ to build/site and puts the commit into the footers and asset links.
# Open build/site/index.html to preview the result.
site:
	rm -rf build/site
	mkdir -p build
	cp -R site build/site
	sed -i.orig 's/__COMMIT__/$(COMMIT)/g' build/site/*.html
	rm build/site/*.orig

# Copies the site to the web host. nginx serves new files at once.
# Needs the deploy key as ~/.ssh/id_ed25519 or in ssh-agent; see deploy/README.md.
deploy-site: site
	rsync -av --delete -e '$(SITE_SSH)' build/site/ $(SITE_HOST):./
