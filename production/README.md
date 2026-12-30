# Techie in production

One computer with Docker runs everything in [`compose.yaml`](compose.yaml): `app`, `jobs`, `db`, `migrate` and, if wanted, `tunnel`. The versions are the images that GitHub Actions stores in `ghcr.io/davd-snchz/techie`, one for each commit of `main` that passed every check.

## Deploy a version

```sh
git pull
./deploy <commit>    # its 40 characters: git rev-parse origin/main
```

It downloads the version, applies its migrations, starts it and waits until `/health` answers, which includes the database. Then it starts its `jobs`.

| If | Then |
|---|---|
| The version cannot be downloaded, or a migration fails | It stops. The version that was running goes on, and the failed migration leaves nothing behind |
| The new version does not answer within a minute, or its `jobs` do not start | The previous one starts again, over the database already migrated, and its `jobs` too if it has them |
| Techie answers but the tunnel does not connect | The new version stays, and the command ends with an error |

- A version may ask for something new in `.env`. If it is missing, Compose says its name and nothing changes: write it as [`.env.example`](.env.example) says, and deploy again.
- Every migration must work with the version before it. Actions checks it against the version just before, so do not skip a version that carries a migration.
- There is no backup before a migration yet: it arrives with [#68](https://github.com/davd-snchz/techie/issues/68).
- To go back by hand, deploy the earlier commit without changing this folder, whose `deploy` knows which versions have `jobs`. The migrations are not undone.

## Install it on a new computer

1. Install Git and Docker with Compose, for an x86-64 processor, and make Docker start with the computer: `sudo systemctl enable --now docker`.
2. Clone the repo into a folder only for production, apart from any copy used to develop, and enter `production/`.
3. Write the secrets: `cp .env.example .env`, `chmod 600 .env`, and fill it in as it says.
4. Let Docker download the images, which are private: create a [classic token](https://github.com/settings/tokens) with only `read:packages`, and give it to `docker login ghcr.io --username davd-snchz`.
5. Prepare the email, Google if wanted, who answers for the data and the way in, below.
6. Deploy a version, and open <https://techie.davdsanchz.es/health>. It must say `{"healthy":true}`.

This installs an empty Techie. Bringing the data back from a backup arrives with #68.

### The email

Nobody can sign in without the codes that Techie sends. It uses any SMTP server, and today that is [Resend](https://resend.com), with 100 emails a day:

1. In Resend, add a subdomain only for this, and create the DNS records it asks for.
2. Create an API key that can only send, from that subdomain.
3. In `.env`, write `SMTP_URL=smtps://resend:<API key>@smtp.resend.com:465`, and in `MAIL_FROM` an address of the subdomain.
4. In `.env`, write in `ALERT_EMAIL` where to be told, at most once a day, that the emails are running out. With another number of emails a day, change `EMAILS_PER_DAY` too.
5. After deploying, sign in and see that the code arrives. If it does not, `docker compose logs app` says why.

### Google

Optional: without it people sign in with codes, and no button of Google is shown.

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), in a project only for Techie, create an OAuth client of type **Web application**.
2. Its authorized redirect URI is exactly `https://techie.davdsanchz.es/api/auth/callback/google`: `PUBLIC_URL` and that path.
3. In the consent screen, choose **External**, ask only for `openid` and `email`, and publish it. While it is in testing, only the accounts in its list can enter.
4. In `.env`, write `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and deploy.
5. Sign in with Google and see that it asks for a Public Name, or enters if the account exists. If it does not, `docker compose logs app` says why.

### Who answers for the data

The privacy page names who is responsible for the data of people and where to write to them. In `.env`, write `CONTROLLER_NAME` and `CONTACT_EMAIL`, an address of Techie and not of a person. Resend only sends, so that address needs a mailbox, or a service that forwards it to one. Write to it once and see that it arrives.

### The way in

Techie does not know what stands in front of it. The address `https://techie.davdsanchz.es` must never change, because each Connected AI keeps it.

- **Cloudflare Tunnel.** In the Cloudflare dashboard, create a tunnel for Techie alone and give it the public hostname `techie.davdsanchz.es` with the service `http://app:3000`. That also creates the DNS record. Put its token in `.env` as `TUNNEL_TOKEN`, with `COMPOSE_PROFILES=tunnel`, and deploy.
- **Anything else**, such as Caddy on the same computer: leave both lines out of `.env`, and send the visits to `127.0.0.1:3220`.

Techie limits the codes that each visitor asks for, so it must know their IP, and it only believes the header `VISITOR_IP_HEADER` when it comes from `TRUSTED_PROXY`. The tunnel needs nothing. Anything else needs both lines in `.env`: Caddy on the same computer writes `X-Forwarded-For`, and arrives from the address that `docker network inspect techie-production_entrance` calls `Gateway`. If they are wrong, all visitors share the limit of one.

## Look after it

In this folder:

| Command | What it does |
|---|---|
| `docker compose ps` | What is running, and whether it answers |
| `docker compose logs --follow app` | What `app` is saying |
| `docker compose logs jobs` | What Techie has done by itself each day: how many accounts it has deleted and warned, how many connections, Posts and Reports it has forgotten, and whether the summary of the Reports has left. Never whose |
| `cat .version` | The last version that answered |
| `docker compose stop tunnel` | Closes the public door, and Techie goes on inside |
| `docker compose down` | Stops everything and keeps the data. Never add `--volumes`: it deletes them |
| `./deploy "$(cat .version)"` | Starts it again after that |

After a restart of the computer everything that was running comes back by itself.

### The Administrator

Whoever has this mark sees the Reports in Settings, and can delete a reported Post, dismiss its Reports or block its author, and unblock them there. Nobody blocks an account with the mark, and a blocked account is not given it. Only this command changes it, and it works at once. The account must exist, so sign up first:

```sh
docker compose exec app node scripts/administrator.ts give <email>
docker compose exec app node scripts/administrator.ts take <email>
docker compose exec app node scripts/administrator.ts                 # who has it
```

For anyone else the address of the Reports does not exist, also for the Administrator without a session: sign in first.

Once a day `jobs` writes to the email of each account with the mark, in its language, if any reported Post waits. The email says how many there are and leads to the list. If it does not leave, or it would leave new people without codes, it is for the next day.

### Accounts that nobody uses

Once a day `jobs` deletes the accounts that nobody has used for 24 months, after an email that leaves at least 30 days before. An account stays if its email did not leave, or if Techie has not been running on 30 days since then, so a computer that was off, or whose clock jumps, deletes nothing.

An email has left when the mail server takes it. If the address does not exist, `jobs` is not told. At most `WARNINGS_PER_DAY` leave in a day, and none when it would leave new people without codes.

It also forgets when the deleted Posts were published, and the Reports of Posts that no longer exist, once they are a day old, sends the Administrator a summary of the Reports if any waits, and deletes the connections of AIs that nobody has used for 90 days, the programs that nobody has connected in a month, and expired access.
