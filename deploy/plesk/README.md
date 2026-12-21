# Hosting on the conference's Plesk server

The site is static (Vite's `dist/`). It is served from the church's subscription
`sperantatm.adventist.ro` on the Romanian Adventist conference's Plesk server, next to the API
(`speranta-api/deploy/plesk/README.md`, which also covers SSH access and the server's quirks).

| | stage | prod |
|---|---|---|
| URL | https://stage.sperantatm.adventist.ro | https://sperantatm.adventist.ro |
| Deployed by | every push to `main` | a GitHub Release `vX.Y.Z` from `main` (or a manual run of `deploy.yml` on main) |
| API it calls | https://api-stage.sperantatm.adventist.ro | https://api.sperantatm.adventist.ro |
| Plesk document root | `speranta-web/stage/current` (subdomain `stage`) | `speranta-web/prod/current` (the main domain) |

PR previews stay on Cloudflare Pages (`preview-build.yml`, `preview-deploy.yml`); they are a
convenience, and the site doesn't depend on them.

## How a deploy happens

`deploy.yml` builds `dist/` without secrets; its deploy job adds [`htaccess`](htaccess) as
`.htaccess` and sends a `.tgz` over SSH with [`ci-deploy.sh`](ci-deploy.sh):

1. `upload <env> <id>` puts it in `~/speranta-web/<env>/incoming/`.
2. `activate <env> <id>` unpacks it into `releases/<id>`, points the `current` link at it (one
   rename, so a visitor never finds no site), and checks that `https://<host>/` now serves that
   release's `index.html`. If not, `current` goes back to the release before. Five releases are kept.

The deploy key is the environment secret `PLESK_DEPLOY_KEY` (`stage`: main; `prod`: main and `v*`
tags). On the server its line in `~/.ssh/authorized_keys` is pinned to
[`ssh-deploy`](ssh-deploy) (`command="bash ~/speranta-web/bin/ssh-deploy",restrict`), which accepts
those two commands and nothing else. **`ssh-deploy` is installed by hand**: after changing it, copy
it to `~/speranta-web/bin/ssh-deploy` on the server.

## `.htaccess`

**PHP support is off** for `sperantatm.adventist.ro` and `stage.` (Plesk → PHP Settings). With it on,
nginx answers every `*.php` path itself, so the old `/index.php/...` links would get nginx's 404
before these rules run.


- Any path that isn't a file gets `index.html`: the app routes it.
- The old WordPress addresses (`/index.php/biblia/`, `/index.php/1393-2/` …) answer with a
  permanent redirect to the new pages. The app's `Legacy` page catches any the server doesn't list.
- `index.html` and the service worker are always revalidated, so a deploy reaches everyone at once.

## Operating

| To | Do (over SSH; `/` is the subscription's home) |
|---|---|
| See what's live | `cat /speranta-web/prod/current-id`; releases: `ls -t /speranta-web/prod/releases` |
| Roll back | `cd /speranta-web/prod && ln -sfn releases/<id> current.new && mv -T current.new current && echo <id> > current-id` |
| Go back to the old WordPress | Plesk → the domain's Hosting Settings → document root `public_html`, and its PHP Settings → PHP support on (WordPress is still there, untouched) |
