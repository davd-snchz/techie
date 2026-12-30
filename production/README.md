# Techie in production

One computer with Docker runs everything in [`compose.yaml`](compose.yaml): `app`, `jobs`, `db`, `migrate` and, if wanted, `tunnel`, `backup` and `alerts`. The versions are the images that GitHub Actions stores in `ghcr.io/davd-snchz/techie`, one for each commit of `main` that passed every check.

## Deploy a version

```sh
git pull
./deploy <commit>    # its 40 characters: git rev-parse origin/main
```

It downloads the version, makes a backup if it brings a migration, applies its migrations, starts it and waits until `/health` answers, which includes the database. Then it starts its `jobs`, and `backup`, which makes a copy at once.

| If | Then |
|---|---|
| The version cannot be downloaded, or a migration fails | It stops. The version that was running goes on, and the failed migration leaves nothing behind |
| The new version does not answer within a minute, or its `jobs` do not start | The previous one starts again, over the database already migrated, and its `jobs` too if it has them |
| The backup before a migration fails | It stops before migrating, and nothing changes. If Backblaze does not answer, that takes 15 minutes of trying |
| Techie answers but the tunnel does not connect, the copy after it fails or the alerts do not leave | The new version stays, and the command ends with an error |

- A version may ask for something new in `.env`. If it is missing, Compose says its name and nothing changes: write it as [`.env.example`](.env.example) says, and deploy again.
- Every migration must work with the version before it. Actions checks it against the version just before, so do not skip a version that carries a migration.
- Without [backups](#the-backups), it says so at the end and migrates with no copy. Without [alerts](#the-alerts), or if the [logs](#the-logs) are kept for more than 14 days, it says so too.
- To go back by hand, deploy the earlier commit without changing this folder, whose `deploy` knows which versions have `jobs`. The migrations are not undone.

## Install it on a new computer

1. Install Git and Docker with Compose, for an x86-64 processor, and make Docker start with the computer: `sudo systemctl enable --now docker`.
2. Clone the repo into a folder only for production, apart from any copy used to develop, and enter `production/`.
3. Write the secrets: `cp .env.example .env`, `chmod 600 .env`, and fill it in as it says.
4. Let Docker download the images, which are private: create a [classic token](https://github.com/settings/tokens) with only `read:packages`, and give it to `docker login ghcr.io --username davd-snchz`.
5. Prepare the logs, the email, Google if wanted, who answers for the data and the way in, below.
6. Deploy a version, and open <https://techie.davdsanchz.es/health>. It must say `"healthy":true`, and the version.

This installs an empty Techie. To bring back one that existed, see [Recover it](#recover-it).

### The logs

All the services write in the journal of the computer, which can delete what is old. It has to be told to, once:

```sh
sudo mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nMaxRetentionSec=14day\nMaxFileSec=1day\n' | sudo tee /etc/systemd/journald.conf.d/14-days.conf
sudo systemctl restart systemd-journald
```

The journal is one for the whole computer, so the rest of it is also kept 14 days. It deletes whole files, and the second line makes one each day: without it they would stay much longer.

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

The privacy page names who is responsible for the data of people and where to write to them. In `.env`, write `CONTROLLER_NAME` and `CONTACT_EMAIL`, an address of Techie and not of a person. Resend only sends, so that address needs a mailbox, or a service that forwards it to one. Write to it once and see that it arrives. The page also says which companies the message goes through, Cloudflare and Gmail today: with another mailbox, change `mailbox` and `outsideEurope`, in `Privacy` of both files of `messages/`.

### The way in

Techie does not know what stands in front of it. The address `https://techie.davdsanchz.es` must never change, because each Connected AI keeps it.

- **Cloudflare Tunnel.** In the Cloudflare dashboard, create a tunnel for Techie alone and give it the public hostname `techie.davdsanchz.es` with the service `http://app:3000`. That also creates the DNS record. Put its token in `.env` as `TUNNEL_TOKEN`, add `tunnel` to `COMPOSE_PROFILES`, and deploy.
  If the tunnel runs outside of this folder, give it `--protocol http2` too, as [`compose.yaml`](compose.yaml) says.
- **Anything else**, such as Caddy on the same computer: leave both out of `.env`, and send the visits to `127.0.0.1:3220`.

Techie limits the codes that each visitor asks for, so it must know their IP, and it only believes the header `VISITOR_IP_HEADER` when it comes from `TRUSTED_PROXY`. The tunnel needs nothing. Anything else needs both lines in `.env`: Caddy on the same computer writes `X-Forwarded-For`, and arrives from the address that `docker network inspect techie-production_entrance` calls `Gateway`. If they are wrong, all visitors share the limit of one.

### The backups

Optional, but without them losing the computer loses everything. Each hour that the computer is on, `backup` sends an encrypted copy to [Backblaze B2](https://www.backblaze.com/cloud-storage), made with [restic](https://restic.net): the database, `.env`, `compose.yaml`, `compose.override.yaml` if there is one, and which version was running. Up to 10 GB cost nothing, and Techie needs far less.

1. Create a Backblaze account with B2, in the region **EU Central**, which cannot be changed later. Turn on its two-factor sign-in, and make sure that you can enter without this computer. In **Caps & Alerts**, put a low cap of dollars a day on the storage, so that nobody can make it expensive.
2. In **Application Keys**, generate the master key. Copy it: it is only shown once.
3. Create the bucket, and a key that only reaches it and deletes nothing for good. The website cannot make that key, so this uses the official program, in a container that forgets the master key when it ends:

   ```sh
   docker run --rm -it --entrypoint sh backblazeit/b2:5.0.4
   b2 account authorize    # asks for the master key
   b2 bucket create --lifecycle-rule '{"daysFromHidingToDeleting": 4, "daysFromUploadingToHiding": null, "fileNamePrefix": ""}' <bucket> allPrivate
   b2 key create --bucket <bucket> techie-backup listBuckets,listFiles,readBuckets,readFiles,writeFiles
   exit
   ```

   The name of the bucket must be one that nobody in Backblaze has. The last command writes the `keyID` and the `applicationKey`.

   The rule is what deletes for good, 4 days later, what the copies no longer need. **Without it Backblaze keeps for ever what people delete.** With a bucket that already existed, such as one made on the website, see whether it has it, and give it if not. This replaces the rules that it had:

   ```sh
   b2 bucket get <bucket>    # "lifecycleRules" must have "daysFromHidingToDeleting": 4 and "fileNamePrefix": ""
   b2 bucket update --lifecycle-rule '{"daysFromHidingToDeleting": 4, "daysFromUploadingToHiding": null, "fileNamePrefix": ""}' <bucket> allPrivate
   ```

   The second needs the master key, and each rehearsal looks at the rule again.
4. Create the password of the copies: `openssl rand -hex 32`. **Keep it in the password manager, with the value of `BACKUP_REPOSITORY`.** Without the password nobody can read the copies, not even Backblaze.
5. In `.env`, write `BACKUP_REPOSITORY=s3:https://<endpoint>/<bucket>`, with the endpoint that the website shows in the bucket, `BACKUP_KEY_ID`, `BACKUP_KEY` and `BACKUP_PASSWORD`, and add `backup` to `COMPOSE_PROFILES`.
6. Prepare the bucket, only this once: `docker compose run --rm backup setup`.
7. Deploy, also if it is the same version: `./deploy "$(cat .version)"`. It ends with the first copy. From then on the privacy page says that Backblaze keeps the backups.
8. [Rehearse](#look-after-the-backups) a restore.

### The alerts

Optional, but without them nobody says that Techie has stopped. `alerts` tells [Healthchecks.io](https://healthchecks.io) each hour that all goes well, or at once that something does not, and it writes to David. It also writes when nobody tells it anything, so an alert arrives with the whole computer off. Its free plan has 20 checks, and this uses 6.

| Check | It writes when |
|---|---|
| `app` | Techie, or the address that people open, does not answer for 5 minutes with the computer on. Or nobody has said anything for a week |
| `backup` | A backup fails, or 3 days go by without one, also if the computer is off |
| `rehearsal` | The last good rehearsal is more than three months old, or there is none |
| `disk` | Less than 10 GB are left. `DISK_FREE_GB` changes it |
| `errors` | A page, an email, a daily job or what an AI asks for fails. Once, and again only after a whole day without errors |
| `security` | What is on `main` or what runs has a known flaw with a correction, or no scan is made in 8 days |

It writes once when something starts to go wrong, and once when it is well again. While it goes on it says nothing more, unless you ask for reminders in **Account Settings**, **Email Reports**. What leaves this computer are the sentences written in [`alerts.sh`](alerts/alerts.sh), and nothing of Techie or of its errors.

1. Create an account in Healthchecks.io, with two-factor sign-in, and a project called Techie. The email of the account is where it writes: see in **Integrations** that it is there and confirmed.
2. In the **Settings** of the project, create the ping key and a read-write API key.
3. In `.env`, write `ALERTS_URL=https://hc-ping.com/<ping key>` and add `alerts` to `COMPOSE_PROFILES`.
4. Create the 6 checks: `docker compose run --rm --build alerts setup`. It asks for the API key, which is not kept. Then delete that key in the website.
5. In the repo on GitHub, under **Settings**, **Secrets and variables**, **Actions**, create the secret `ALERTS_URL` with the same value. The weekly scan uses it.
6. Deploy, also if it is the same version: `./deploy "$(cat .version)"`. It ends with an error if a check does not exist or the key is wrong.
7. Set all of them off, as below, and run the scan: `gh workflow run images.yml`.

To stop having them, take `ALERTS_URL` and `alerts` out of `.env`, deploy, and pause the checks in the website. Without backups, pause `backup` and `rehearsal`.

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

The logs stay 14 days, also those of what no longer exists, such as each `migrate`. Nothing in them says who anyone is or what they wrote: no emails, codes, tokens or text of Opportunities. `docker compose logs` only has those of the containers of now. The ones of before a deploy: `journalctl CONTAINER_NAME=techie-production-app-1`.

### Try the alerts

```sh
docker compose exec alerts alerts try
```

It sets off the 6 at once, waits for you to see the emails, and then says that all is well. In less than an hour each one says again how things really are, except `security`, which waits for the next scan: if it was already on, run the scan after the test. To set one off for real:

| Check | How |
|---|---|
| `app` | `docker compose stop app`, and wait 5 minutes. To start it: `./deploy "$(cat .version)"` |
| `disk` | `DISK_FREE_GB=999999` in `.env`, and deploy. Then take it out, and deploy |
| `errors` | `docker compose exec app touch signs/error` |
| `rehearsal` | It goes off by itself until the first rehearsal |
| `backup` | A wrong `BACKUP_KEY` in `.env`, and deploy. It may take 15 minutes |

### Look after the backups

| Command | What it does |
|---|---|
| `docker compose run --rm backup rehearse` | Reads all the copies, restores the last one into a temporary database that is deleted afterwards, and says whether it worked. It does not touch the real one. It also fails if the copy has no accounts, or if the bucket does not have its rule |
| `docker compose run --rm backup list` | Which copies there are |
| `docker compose run --rm backup now` | Makes one now, which the hourly ones do not replace |
| `docker compose logs backup` | When each copy was made, and why one failed |

Rehearse before launching, every three months, and before moving to another computer.

- **What is kept**: the last copy of each of 24 hours, 7 days and 4 weeks, and the ones made by `now` or before a migration. None for more than 22 days. Backblaze keeps for 4 more days what is deleted there.
- **After a long time off**, the copies of before are not deleted by their age until there are new ones of three different days, in case the computer comes back damaged. Until then those of the line above stay however old they are, and what people had deleted stays in them.
- **What people delete**, or their whole account, is therefore gone from the copies in about 4 weeks, as the privacy page says. While the computer is off nothing is deleted from them, so it takes longer. If you change these times, change the page.
- **If a copy fails**, it is tried again every 10 minutes. After more than two hours without a good one, `docker compose ps` says that `backup` is `unhealthy`.
- **After changing `.env` or `compose.override.yaml`**, deploy: the copies have them as they were in the last deploy.
- **To stop having backups**, `docker compose stop backup`, and first delete the bucket on the website, with all its files. Then take the four values and `backup` out of `.env`, and deploy. The other way round, the privacy page would no longer name Backblaze while it still has the data of people, and nothing would delete it.

### The Administrator

Whoever has this mark sees the Reports in Settings, and can delete a reported Post, dismiss its Reports or block its author, and unblock them there. Nobody blocks an account with the mark, and a blocked account is not given it. Only this command changes it, and it works at once. The account must exist, so sign up first:

```sh
docker compose exec app node scripts/administrator.ts give <email>
docker compose exec app node scripts/administrator.ts take <email>
docker compose exec app node scripts/administrator.ts                 # who has it
```

For anyone else the address of the Reports does not exist, also for the Administrator without a session: sign in first.

Once a day `jobs` writes to the email of each account with the mark, in its language, if any reported Post waits. The email says how many there are and leads to the list. If it does not leave, or it would leave new people without codes, it is for the next day.

### Updates

| What | How soon |
|---|---|
| A critical flaw that can be used from outside | The day you see it. If it cannot be, `docker compose stop tunnel` until it is corrected |
| Any other flaw | Within a week |
| Ordinary versions | Once a month |

- **Flaws in what npm brings** arrive at once: GitHub writes, and Dependabot opens a pull request with the correction.
- **Flaws in the images** come from the scan of each Monday, `.github/workflows/images.yml`, which looks at what is on `main` and at what is running, as `/health` says. If Techie does not answer, the alert stays as it was. It counts only what already has a correction: high and critical in the image of Techie, and only critical in the others, which nobody reaches from outside. **Actions** is public, so there it only says how many flaws each image has. To see which ones, here, from the root of the repo: `docker pull ghcr.io/davd-snchz/techie:<commit>`, and `scripts/scan-images.sh ghcr.io/davd-snchz/techie:<commit>`.
- **To correct one in an image**: merge the pull request of Dependabot, if there is one. If it is in something of Alpine, **Re-run all jobs** in the last run of Checks on `main` makes the image again with what Alpine has corrected. Then deploy, at once: the new image has the same name, so the next scan looks at it and says that all is well, also if the old one is still running.
- **One that does not reach Techie** goes in `.github/trivy/ignore.yaml`, with why and until when. Otherwise it hides the next one, because the alert is already on.
- **Ordinary versions** come from Dependabot on the first day of each month: npm, the actions, and all the images together, those of the Compose files included. After merging, deploy: `backup` and `alerts` are built here, from this folder, so `git pull` first.
- **Another major version of Postgres or of Node** is changed by hand. Postgres needs its data moved.
- GitHub stops the weekly scan after 60 days without changes in the repo. The alert `security` says so, and it is turned on again in **Actions**.

On GitHub this needs, once, in **Settings**, **Advanced Security**: **Dependabot alerts** and **Dependabot security updates**. And in your own notifications, **Dependabot alerts** by email.

### Accounts that nobody uses

Once a day `jobs` deletes the accounts that nobody has used for 24 months, after an email that leaves at least 30 days before. An account stays if its email did not leave, or if Techie has not been running on 30 days since then, so a computer that was off, or whose clock jumps, deletes nothing.

An email has left when the mail server takes it. If the address does not exist, `jobs` is not told. At most `WARNINGS_PER_DAY` leave in a day, and none when it would leave new people without codes.

It also forgets when the deleted Posts were published, and the Reports of Posts that no longer exist, once they are a day old, sends the Administrator a summary of the Reports if any waits, and deletes the connections of AIs that nobody has used for 90 days, the programs that nobody has connected in a month, and expired access.

## Recover it

It needs the value of `BACKUP_REPOSITORY`, the password of the copies, and a key of Backblaze. If the one in `.env` is lost, create another as in [The backups](#the-backups).

### On a new computer

1. **If the old one was stolen**, first delete its key in Backblaze, under **Application Keys**, and create another. Do the same with everything else its `.env` had: the key of Resend, the token of the tunnel, the client of Google and the ping key of the alerts, which is also a secret of the repo. **If it still works**, stop Techie there: two at once would both be Techie.
2. Do the steps 1, 2 and 4 of [Install it on a new computer](#install-it-on-a-new-computer), and enter `production/`. Do not write any `.env`.
3. `./recover`. It asks for the four values, and brings back `.env`, `compose.override.yaml` and the database.
4. If the old one was stolen, write the new values in `.env`, with another `AUTH_SECRET`, which closes every session. The keys that sign the access of the AIs are encrypted with the old one, so delete them, or no AI could go on. Techie makes others by itself:

   ```sh
   docker compose exec db psql -U techie -d techie -c 'delete from jwks'
   ```
5. Read `compose.override.yaml`, if there is one: the networks that it names must exist here.
6. `./deploy "$(cat .version)"`, open `/health`, and sign in.

What changed after the last copy is lost, an hour at most if the computer was on. Whoever deleted something in that time finds it again.

### On the same computer, going back to an earlier copy

For a database that is damaged. The present one is set aside, not deleted:

```sh
docker compose run --rm backup list              # choose a copy, by its ID
docker compose stop app jobs backup
docker compose exec db psql -U techie -d postgres -c 'alter database techie rename to techie_before'
docker compose exec db createdb -U techie techie
./recover <ID>
./deploy "$(cat .version)"
```

The version may be an earlier one than now: to go back before a migration, deploy the version from before it. What people deleted after that copy comes back, so do not choose an older one than needed. When all is well, delete the one set aside, which has people's data and is not in the copies: `docker compose exec db dropdb -U techie techie_before`.

### If someone deleted the copies

The key in `.env` can only hide files, and Backblaze keeps them for 4 days more. Delete that key at once, create another, and bring the files as they were at a moment before, in UTC:

```sh
mkdir saved
read -r AWS_ACCESS_KEY_ID; read -rs AWS_SECRET_ACCESS_KEY; export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY    # the keyID and the applicationKey
docker run --rm --user "$(id -u):$(id -g)" -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -v "$PWD/saved:/saved" \
  rclone/rclone:1.76.1 copy --s3-version-at '2027-01-31 10:00:00' ":s3,provider=Other,env_auth,endpoint='https://<endpoint>':<bucket>" /saved
```

`saved` is then the whole repository, still encrypted. Copy it the same way to a new bucket, from `/saved` and without `--s3-version-at`, and use that one from then on.
