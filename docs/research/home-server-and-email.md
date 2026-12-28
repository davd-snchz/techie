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
