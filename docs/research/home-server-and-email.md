# Home server exposure, email and backups

Research for [issue #7](https://github.com/davd-snchz/techie/issues/7). Checked on 2026-12-28. Prices exclude VAT unless stated. Lines marked _Inference_ are reasoning, not something a source says.

## Exposing the server

| | Cloudflare Tunnel | Open ports and reverse proxy | Relay server |
| --- | --- | --- | --- |
| Cost | Free | Free | From €5.49/month |
| Works behind carrier-grade NAT | Yes | No | Yes |
| IP address changes | Not a problem | Needs dynamic DNS | Not a problem |
| Hides the home IP | Yes | No | Yes, from visitors |
| HTTPS | Handled by Cloudflare | Caddy, automatic | Caddy, automatic |
| Who can read the traffic | Cloudflare and Techie | Techie only | Techie only, if the relay passes TLS through |
| Quiet streaming reply is cut after | 125 s | Proxy setting | Proxy setting |
| To maintain | One container | Router, firewall, proxy | A second public machine |

### Cloudflare Tunnel

- A small program, `cloudflared`, opens outgoing connections only. No open ports and no public IP are needed, and it is [available on all plans](https://developers.cloudflare.com/tunnel/). The free Zero Trust plan is ["$0 forever"](https://www.cloudflare.com/plans/zero-trust-services/) and includes tunnels. Its 50-user limit concerns Zero Trust users; _Inference:_ it does not count visitors to a public site.
- It needs outgoing port [7844, TCP and UDP](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/), and runs as an official [Docker image](https://developers.cloudflare.com/tunnel/setup/).
- The [domain must be on Cloudflare](https://developers.cloudflare.com/tunnel/setup/). Keeping DNS elsewhere and adding only a CNAME needs a [Business or Enterprise plan](https://developers.cloudflare.com/dns/zone-setups/partial-setup/).
- **Privacy.** Visitor to Cloudflare and Cloudflare to the server are [separately encrypted connections](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/). _Inference:_ Cloudflare can therefore read sign-in codes, sessions and MCP tokens in transit.
- **Terms.** Cloudflare may suspend or end a free service [at any time, for any reason](https://www.cloudflare.com/terms/), with no uptime promise. That page announces a new agreement from 15 January 2027, not reviewed here. Serving video or a disproportionate share of images and large files through the free CDN is [restricted](https://www.cloudflare.com/service-specific-terms-application-services/); Techie is mostly text.
- **Portability.** The tunnel sits outside the app. _Inference:_ leaving it means changing DNS and adding a reverse proxy, with no change to Techie's code, provided the app does not rely on Cloudflare headers or Access.

### Open ports and a reverse proxy

- Needs a public IPv4 address. Behind carrier-grade NAT, port forwarding depends on [the provider's cooperation](https://datatracker.ietf.org/doc/html/rfc6269).
- IPv6 alone is not enough for MCP: Claude connectors are [IPv4-only](https://claude.com/docs/connectors/building/troubleshooting).
- A changing IP needs a script or a tool such as `ddclient` to [update DNS](https://developers.cloudflare.com/dns/manage-dns-records/how-to/managing-dynamic-ip-addresses/). _Inference:_ expect short outages on each change.
- [Caddy](https://caddyserver.com/docs/automatic-https) obtains and renews certificates by itself. It needs port 80 or 443 reachable, or DNS credentials for the DNS challenge, plus storage that survives restarts.
- Let's Encrypt certificates get shorter: [64 days from 10 February 2027 and 45 days from 16 February 2028](https://letsencrypt.org/2025/12/02/from-90-to-45). Renewal must be automatic.
- DNS shows the home IP to everyone, which reveals the provider and rough location and allows direct attacks on the home line (_Inference_).
- Putting Cloudflare's free proxy in front hides the IP from DNS, but [old DNS records and mail records can still reveal it](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/), and the firewall must accept only Cloudflare. If Cloudflare is used at all, the tunnel is simpler.

### Relay server

- A small rented server holds the public address, and the home server connects out to it with WireGuard. A [25-second keepalive](https://www.wireguard.com/quickstart/) keeps the link open through NAT.
- **To keep the relay from reading traffic,** it can forward raw port 443 and let Caddy at home hold the certificate. nginx can pass the visitor's real address with the [PROXY protocol](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html); the home proxy must be set to accept it from the relay only.
- **Price.** Hetzner's smallest plan, CPX02 (1 vCPU, 1 GB), is [€5.49 a month in Helsinki and €6.49 in Germany](https://www.hetzner.com/cloud/regular-performance/), including IPv4 and 20 TB of traffic. The page shows many plans as unavailable at times.
- **Free alternative.** Oracle offers [Always Free servers with 10 TB of outgoing data](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), but may reclaim ones it considers idle: processor and network both under 20% over 7 days, plus memory on ARM. _Inference:_ a quiet relay fits that description, so it is a poor base.
- The relay needs its own updates and firewall. _Inference:_ at this price the whole app might fit on a slightly larger server, which would remove the home server, and its power and connection risks, altogether.

### Ruled out

- **Tailscale Funnel:** only [`ts.net` names](https://tailscale.com/docs/features/tailscale-funnel), fixed bandwidth limits, still in beta.
- **Cloudflare Quick Tunnels:** for testing only, with [no support for Server-Sent Events](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/).

### Blocking in Spain

Since February 2025, Spanish providers have blocked IP addresses during football matches under a court order. [OONI measured](https://ooni.org/post/2026-laliga-collateral), between January and June 2026, 2,218 blocked Cloudflare addresses linked to about 501,000 domains, across Telefónica, Orange, Vodafone, MásMóvil and Digi, among others. Blocks start shortly before kick-off and end shortly after the match.

A site behind Cloudflare shares addresses with others, so Techie could be unreachable for some users in Spain at those times. OONI also counts Amazon, Akamai and Microsoft addresses. It does not mention Hetzner, which does not prove it is unaffected. _Inference:_ a relay with its own address is less exposed, and claude.ai, which connects from Anthropic's network, would not be cut off by a Spanish provider when the entry point is Cloudflare.

### MCP and streaming

- **Protocol.** In the current MCP revision, 2026-07-28, each message is one POST, answered by [plain JSON or by a stream](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http). The old standing GET stream and sessions are gone. Long streams exist only for optional change notifications. Broken streams cannot be resumed.
- **What Techie needs.** Its tools are short database operations, so plain JSON is enough (_Inference_). Claude does not yet support [resource subscriptions](https://claude.com/docs/connectors/building), and it stops a tool call after 240 seconds on claude.ai and Desktop.
- **If something does stream,** the specification advises the header `X-Accel-Buffering: no` and a periodic comment line to keep the connection open.

| Route | Behaviour |
| --- | --- |
| Cloudflare Tunnel | [Buffers replies](https://developers.cloudflare.com/tunnel/troubleshooting/) unless the type is `text/event-stream`. Returns [error 524 after 125 s](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/) without a response; only Enterprise can raise it. This limit [also applies to tunnels](https://developers.cloudflare.com/fundamentals/reference/connection-limits/). |
| Caddy | [Sends event streams immediately](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy), with no stream time limit by default. |
| nginx | [Buffers by default and cuts after 60 s of silence](https://nginx.org/en/docs/http/ngx_http_proxy_module.html). Both can be changed, and it honours `X-Accel-Buffering`. |
| Raw relay (nginx stream) | Does not interpret HTTP. [Cuts after 10 minutes of silence](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html). |

_Inference:_ a comment line every 15 to 30 seconds satisfies all of them. That a stream lasts beyond 125 seconds when bytes keep flowing follows from how a read timeout works, but Cloudflare's page does not say so for streams; test it.

**Firewalls in front of MCP.** Claude's servers call Techie, not the user's device. If a firewall or bot rule blocks them, [allow Anthropic's published addresses or exempt the MCP and OAuth paths](https://claude.com/docs/connectors/building/troubleshooting). On Cloudflare, check that the [Agent policy](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/) is "Allow", its default for new domains. An interactive challenge on those paths would also break MCP clients (_Inference_).

### Basic safety on any route

- Publish only the web entry point. Docker opens published ports on [all addresses by default](https://docs.docker.com/engine/network/port-publishing/), so Postgres should publish none.
- Validate the `Origin` header on the MCP endpoint, as the [specification requires](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).
- Trust forwarded visitor addresses only from the known proxy; otherwise limits on sign-in attempts can be dodged.
- Keep administration (SSH) off the public route.

## Sending email

One sign-in code is one email, so 100 a day means about 100 email sign-ins a day. Google sign-ins use none.

| Provider | Free tier | Next step | Points to weigh |
| --- | --- | --- | --- |
| [Resend](https://resend.com/pricing) | 100/day, 3,000/month, 3 domains | $20/month for 50,000 | Over the limit it [rejects with error 429 and does not queue](https://resend.com/docs/knowledge-base/account-quotas-and-limits). Can send from Ireland, but [stores account data in the US](https://resend.com/docs/dashboard/domains/regions). |
| [Brevo](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) | 300/day | Not verified | Every free email carries "Sent with Brevo". Up to 1,000 extra emails wait in a queue, too late for a code. Account needs approval. |
| [Mailjet](https://www.mailjet.com/pricing/) | 200/day, 6,000/month | $8.10/month, billed yearly, for 8,000 | Free campaigns carry its logo; unclear for codes. |
| [Mailgun](https://www.mailgun.com/pricing/) | 100/day, 3,000/month, 1 domain | $15/month for 10,000 | Keeps logs for 1 day only. |
| [Postmark](https://postmarkapp.com/pricing) | 100/**month** | $15/month for 10,000 | Free tier is only enough for testing. New accounts are [reviewed by hand](https://postmarkapp.com/support/article/1084-how-does-the-account-approval-process-work). |
| [Amazon SES](https://aws.amazon.com/ses/pricing/) | Only credits for new AWS customers | $0.16 per 1,000 (Essentials), no fixed fee | Starts [restricted to verified recipients and 200/day](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html); leaving that needs a request, answered within 96 hours. |
| [Cloudflare Email Service](https://developers.cloudflare.com/email-service/platform/pricing/) | Only to verified addresses | [Workers Paid, from $5/month](https://developers.cloudflare.com/workers/platform/pricing/), 3,000 included | More dependence on Cloudflare. |

### DNS records

- **What Gmail requires.** [All senders](https://support.google.com/a/answer/81126?hl=en) need SPF or DKIM, TLS, valid reverse DNS and a spam rate below 0.3%. The provider handles TLS and reverse DNS for its own servers (_Inference_). From 5,000 messages a day, SPF, DKIM and DMARC are all required. Set up all three from the start.
- **What each provider asks for.** Exact values appear in its dashboard after adding the domain:
  - Resend: DKIM and SPF through [TXT and MX or CNAME records](https://resend.com/docs/add-a-domain), by default under `send.`.
  - Brevo: a verification TXT, DKIM (one TXT or two CNAMEs) and [DMARC](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC).
  - Mailgun: [SPF, DKIM, a tracking CNAME and MX](https://documentation.mailgun.com/docs/mailgun/user-manual/domains/domains-verify). MX is for receiving; do not replace existing mail records with it.
  - Postmark: [DKIM and a Return-Path CNAME](https://postmarkapp.com/support/article/how-do-i-verify-a-domain).
- **On Cloudflare DNS,** email CNAMEs must be "DNS only", not proxied, or [verification fails](https://resend.com/docs/add-a-domain).
- **Use a subdomain** such as `auth.example.com`. Resend [recommends it](https://resend.com/docs/dashboard/domains/introduction) to keep reputations apart, and it leaves the main domain's email untouched.

### Switching providers

- Resend ([SMTP settings](https://resend.com/docs/send-with-smtp)), Brevo, Mailjet, Mailgun, Postmark and SES accept standard SMTP. Keep host, port, user, password and sender in configuration, and avoid provider templates.
- Prepare a second provider's DNS records in advance. DNS can take up to 72 hours to verify, too long during an outage. DKIM records from several providers can coexist when their selectors differ; a domain must have only one SPF record, so give each provider its own return-path subdomain (_Inference_).
- If a relay server is ever used to send, Hetzner [blocks ports 25 and 465 by default but not 587](https://docs.hetzner.com/cloud/servers/faq/).

### Making codes arrive

These are design suggestions (_Inference_):

- Limit code requests per address, per visitor IP and overall. Otherwise one bot can spend the daily quota and lock out everyone who signs in by email.
- Treat a provider rejection as a visible error, and suggest Google sign-in.
- Turn off open and click tracking, and send short plain emails.
- Alert David at around 80% of the daily quota.

## Backing up Postgres

### Method

| | `pg_dump` on a schedule | Continuous archiving |
| --- | --- | --- |
| Data at risk | Since the last dump | About a minute with [`archive_timeout`](https://www.postgresql.org/docs/current/continuous-archiving.html) set that way |
| Restores to | Newer Postgres versions and [other processor types](https://www.postgresql.org/docs/current/backup-dump.html) | The same major version and a compatible machine |
| Scope | One database | The whole server only |
| Effort | Low | High: base backups plus an unbroken chain of logs |

`pg_dump` suits Techie: the data is small and must be portable. It takes a [consistent snapshot without blocking](https://www.postgresql.org/docs/current/backup-dump.html) the app. Points to respect:

- It does not include roles. Save them with [`pg_dumpall --globals-only`](https://www.postgresql.org/docs/current/backup-dump.html), treating that file as secret, or recreate the role at the destination and restore with `--no-owner`.
- It [refuses to dump a server newer than itself](https://www.postgresql.org/docs/current/app-pgdump.html), and loading into an older major version is not guaranteed. Run it from the same Postgres image as the database.

### Encrypting and storing

- [restic](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html) encrypts before upload and works with S3-compatible storage. **Losing its password means losing the backups**, so keep it off the server too, for example in a password manager.
- Use [`--stdin-from-command`](https://restic.readthedocs.io/en/stable/040_backup.html), not a pipe. With a pipe, a failed dump can be saved as a successful empty backup.
- Keep, for example, 7 daily, 4 weekly and 6 monthly copies with [`forget` and `prune`](https://restic.readthedocs.io/en/stable/060_forget.html).

| Storage | Free | Beyond that | Downloading |
| --- | --- | --- | --- |
| [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) | 10 GB | $6.95/TB a month | Free up to 3 times the stored amount |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | 10 GB | $0.0185/GB a month; $0.015 until 15 March 2027 for subscriptions started before 1 January 2027 | Free |

R2 needs a [subscription through a checkout](https://developers.cloudflare.com/r2/get-started/), even for the free amount.

Also back up, encrypted, what the database does not hold: the Compose file, environment settings, signing keys, and tunnel or WireGuard credentials. _Inference:_ a key stored on the server that can delete backups lets an intruder delete them too, so use a restricted key or a second copy.

### Restoring elsewhere

1. Install Docker on the new machine and copy the Compose file and secrets.
2. Start only Postgres, on the same or a newer major version.
3. Fetch the latest copy with `restic restore` or `restic dump`.
4. Create the role and an empty database from `template0`, then run `pg_restore --no-owner --exit-on-error`.
5. Run [`ANALYZE`](https://www.postgresql.org/docs/current/backup-dump.html), start the app, and compare row counts.
6. Point the entrance at the new machine. With the tunnel, run `cloudflared` there with the same token and stop the old one first, so that two copies of the database never receive traffic.

A backup counts only once restored. Practise this before launch and every few months, run [`restic check --read-data-subset`](https://restic.readthedocs.io/en/stable/045_working_with_repos.html) regularly, and send an alert when a nightly backup does not finish.

## Not verified

- David's server, connection and domain: nothing was probed, hence the checklist.
- Behaviour of real MCP calls through each route. Conclusions come from documentation; no test was run.
- Connection limits of AI clients other than Claude.
- Brevo: its help pages refused direct reading, so its figures come from search extracts of those pages. Its paid price was not found.
- Mailjet: whether free transactional emails carry its logo. Its pages conflict or refused reading.
- Postmark: the approval process comes from a search extract of its own page.
- SMTP support in Brevo and Mailjet is stated on their pages; for Mailgun, Postmark and SES it is from general knowledge.
- Restoring continuous archives only to the same major version: the page read calls them "extremely server-version-specific" without giving the exact rule.
- Whether email deliverability differs between providers. Only their own marketing claims were found.
- Hetzner's exposure to the blocks in Spain.
