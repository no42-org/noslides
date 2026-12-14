<!--
  Copyright 2026 Ronny Trommer <ronny@no42.org>
  SPDX-License-Identifier: Apache-2.0
-->
# Deploy noslides.dev

The landing page in `site/` is served by nginx behind Traefik on phatt.labmonkeys.tech.
The `deploy-site` workflow publishes it with `make deploy-site` on every push to `main` that touches the site.
Run it by hand from the **Actions** tab with **Run workflow**.

The workflow logs in as the `deploy` user with an SSH key that may only rsync into `/srv/noslides.dev`.
It cannot open a shell or touch Docker.
A changed `deploy/compose.yml` is copied but takes effect only after `docker compose up -d` on the host.

## One-time setup

### 1. Create the deploy key

On your own computer:

```sh
ssh-keygen -t ed25519 -N '' -C noslides-deploy -f noslides-deploy
```

This writes `noslides-deploy` (private) and `noslides-deploy.pub` (public).

### 2. Allow the key on phatt

As root on phatt, with the content of `noslides-deploy.pub` in place of `<public key>`:

```sh
useradd --system --create-home --shell /usr/sbin/nologin deploy
install -d -m 700 -o deploy -g deploy ~deploy/.ssh
echo 'command="/usr/bin/rrsync -wo /srv/noslides.dev",restrict <public key>' > ~deploy/.ssh/authorized_keys
chown deploy:deploy ~deploy/.ssh/authorized_keys && chmod 600 ~deploy/.ssh/authorized_keys
chown -R deploy:deploy /srv/noslides.dev
```

`rrsync -wo` lets the key write into `/srv/noslides.dev` and nothing else.
`restrict` turns off port forwarding, agent forwarding and a terminal.

### 3. Store the key in GitHub

From a clone of this repository:

```sh
gh api -X PUT repos/no42-org/noslides/environments/noslides.dev \
  -F 'deployment_branch_policy[protected_branches]=false' -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/no42-org/noslides/environments/noslides.dev/deployment-branch-policies -f name=main
gh secret set DEPLOY_SSH_KEY --env noslides.dev < noslides-deploy
```

Only `main` can deploy to the `noslides.dev` environment.
Delete the local `noslides-deploy` file afterwards.

### 4. Try it

Run the `deploy-site` workflow from the **Actions** tab.
It succeeds when `make deploy-site` lists the copied files and https://noslides.dev shows the change.

## Host key

`deploy/known_hosts` pins phatt's ed25519 host key.
`make deploy-site` refuses any other key.
If the host key changes, check the new one on the host with `cat /etc/ssh/ssh_host_ed25519_key.pub` and replace the line.
