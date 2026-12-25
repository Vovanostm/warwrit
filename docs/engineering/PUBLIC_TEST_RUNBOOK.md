# Closed public test runbook

For 3-20 invited testers on one 2-core, 4 GB VM, played in Chrome on a MacBook.
The stack is `compose.production.yaml`: PostgreSQL 17, the server, and Caddy, which
terminates TLS, serves the web build and forwards `/api` and `/colyseus`.
Deployment and paid hosting need the owner's separate permission. This page grants none.

## Owner decisions still open

- **Domain** and who controls its DNS.
- **Hosting**: the VM, a registry or manual image copy, and where off-machine backups go.
- **OIDC provider.** It must support discovery, PKCE and `client_secret_post`, and put
  `email` and `email_verified` in the signed ID token. Local Dex is for rehearsals only.
- **Account recovery.** A company belongs to the provider's subject, not to an email. A
  tester who loses that provider account cannot reach the company, and no tool moves it.

## Prerequisites

- VM: Docker with Compose, ports 80 and 443 open, DNS pointing at it, a checkout of the
  released commit. PostgreSQL and the game ports are not published.
- `.env.production` in the checkout, mode 600, filled from `.env.production.example`.
- `INVITES_DIR` and `BACKUP_DIR` outside the checkout. Uid 1000 must be able to read the invites.
- Build machine: the pinned Node.js, `pnpm install`, and Docker.

## Build, never on the VM

Building needs about 1.3 GB for the web files on the host and 0.7 GB in Docker for the server
image. On the 4 GB VM that could make the kernel kill the database.

```sh
DOCKER_DEFAULT_PLATFORM=linux/amd64 scripts/ops/build.sh "$(git rev-parse --short HEAD)"
```

Omit the platform for an ARM VM. Rehearse first with `IMAGES=<build id> scripts/ops/rehearse.sh`.
It uses throwaway secrets and local Dex, and removes what it created. Then push both images to a
registry and set `IMAGE_PREFIX`, or copy them with `docker save | ssh <vm> docker load`.

## First start

Run everything from the checkout on the VM. `c` below stands for `scripts/ops/compose.sh`.

1. Set `BUILD_ID`. Add testers to `$INVITES_DIR/invited-players.txt`.
2. `c run --rm migrate` applies every migration to the empty database.
3. `c up -d --wait`, then `curl -f https://<host>/api/health/ready`.
4. Sign in as a listed account, see the map draw, send one report. Check that an unlisted
   account gets «Нужно приглашение».
5. Take a backup and rehearse a restore before inviting anyone.

## Testers

The list holds one verified email or provider subject per line; `#` starts a comment. The server
rereads it at every sign-in. An unreadable list lets nobody in and stops the server from starting.

- **Add**: add a line. The next sign-in works.
- **Revoke**: delete the line. Access ends at that account's next sign-in; an open session can
  last 30 days. To end it now, use the provider subject, because emails are not stored:
  `update identity_sessions set revoked_at = now() where account_id in (select id from identity_accounts where subject = '<subject>');`
  Without the subject, drop the `account_id` condition: everyone signs in again.
- **Refused by mistake**: read `auth.invitation.refused` in the log. If `providerSentVerifiedEmail`
  is false, the provider is not sending a verified email. If true, the tester used another
  address and may have to sign out at the provider first.

Run SQL with `c exec postgres psql -U warwrit -d warwrit`.

## Backup and restore rehearsal

`scripts/ops/backup.sh` writes a checked, compressed dump and saves tester reports. It deletes
dumps older than 14 days (`KEEP_DAYS`). Run it daily from cron and before every update, and copy
`BACKUP_DIR` off the machine. Dumps contain account identifiers, so treat them as private.

```sh
scripts/ops/restore.sh <dump> warwrit_restore   # refuses a database that already has tables
for db in warwrit warwrit_restore; do
  c exec -T postgres psql -U warwrit -d $db -XAt < scripts/ops/row-counts.sql > /tmp/$db.rows
done
diff /tmp/warwrit.rows /tmp/warwrit_restore.rows
c exec postgres psql -U warwrit -d postgres -c 'drop database warwrit_restore'
```

Counts match only if nobody played after the dump. Restore weekly, and after every migration.

## Update and rollback

Update: `backup.sh`, load the images, set the new `BUILD_ID`, `c run --rm migrate`, `c up -d --wait`.
The game is briefly unavailable, and companies keep their state. Always back up first: replacing
the server container deletes its log, including reports.

- **No migration in the update**: set the old `BUILD_ID`, `c up -d --wait`.
- **One migration**: with the new `BUILD_ID`, `c run --rm migrate node dist/db/migrate.js down` undoes
  the latest one and may refuse if players used it. Then set the old `BUILD_ID` and start.
- **Bad data**: restore into `warwrit_restore`, `c stop server`, rename `warwrit` to `warwrit_broken`
  and `warwrit_restore` to `warwrit` while connected to `postgres`, then set the matching
  `BUILD_ID` and start. Play since the dump is lost. Tell the testers.

## Stop admission

- **No new sign-ins**: empty the list, keep the file. Open sessions continue.
- **Everyone out**: also revoke every session as above.
- **Close the game**: `c stop proxy server`. Campaign time follows the clock, so wages and food still
  fall due. Never use `down --volumes`: it deletes the database.

## Reading feedback and progress

- Reports: `scripts/ops/collect-reports.sh` updates `player-reports.jsonl` in `BACKUP_DIR`. Events are
  `player.feedback` and `client.error`. Testers type free text, so keep the file private.
- Server failures: `c logs server | grep '"level":50'`. Failed sign-ins are `auth.callback.failed`.
- Funnel: `c exec -T postgres psql -U warwrit -d warwrit -v tz=Europe/Moscow < scripts/ops/funnel.sql`.
- Load: `docker stats --no-stream` and `df -h`.

## Stop conditions

Close the game and tell the owner when any of these happens:

- a tester sees or controls another company, or an unlisted account gets in;
- money, items or fighters vanish or double, or a saved battle cannot be resumed;
- a backup fails twice in a row, or a restore rehearsal differs;
- `/api/health/ready` fails for 10 minutes, or a container is killed for memory;
- less than 5 GB of disk is free;
- the same failure blocks sign-in, travel, battle or pay for two testers.
