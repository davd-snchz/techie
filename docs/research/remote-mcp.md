# Remote MCP with sign-in

Research for [issue #8](https://github.com/davd-snchz/techie/issues/8). Read on 2026-12-28.

Specification read: **MCP 2026-07-28**, the revision that [`/specification/latest`](https://modelcontextprotocol.io/specification/latest) redirects to. Nothing was run against a real client: every statement comes from documentation unless it is marked **Inference** or **Unverified**.

## Summary

- Techie needs one public HTTPS endpoint that speaks Streamable HTTP, plus an OAuth 2.1 authorization server that signs people in with their Techie account.
- The latest revision removed sessions and the `initialize` handshake, but clients are mid-transition. Techie should **serve both the new and the old protocol** from the same URL. The official SDK does that by default.
- For client registration, support **Client ID Metadata Documents (CIMD) and also Dynamic Client Registration (DCR)**. The specification prefers the first and deprecates the second, but the Gemini, Mistral and Perplexity docs only describe DCR or manual credentials.
- **Claude is the best-covered client.** Custom connectors work on every plan (Free allows one). The server can be used from web, desktop, mobile and Claude Code.
- **ChatGPT is the weak point.** Custom servers are clearly documented for Business, Enterprise and Edu. OpenAI's own pages disagree about Plus and Pro, and Free is not offered. A server can only be added on the web.
- **A plain token is a partial fallback.** It works in Claude, Claude Code, Codex, VS Code, Cursor, Mistral and Perplexity. It does not work in ChatGPT.
- **Screenshots need nothing from Techie.** The AI reads the image and calls the tool with text fields. All the chat clients accept images, but no vendor documents the full path from screenshot to custom tool, so it needs a hands-on test.

## Open choices for David

1. **How to reach ChatGPT users.**
   - *Custom server only*: no review, but excludes Free and possibly Plus and Pro.
   - *Publish a plugin in OpenAI's directory*: the directory is open to all plans, but it needs a verified identity, a review, and a test account that works without an emailed code.
   - *Leave ChatGPT best-effort in v1*: cheapest; the limits are explained on the connect page.
2. **Whether to offer a plain token as well as OAuth.**
   - *OAuth only*: one path to build and explain, and access is per person and revocable.
   - *OAuth plus personal tokens*: helps developer tools and scripts, but adds a page to create and revoke tokens, and long-lived secrets that people paste around.
3. **Whether to enable DCR.**
   - *CIMD only*: cleaner and safer. Loses clients that only know DCR.
   - *CIMD plus DCR*: widest reach. Anyone on the internet can register a client, so it needs rate limits, minimal default scopes and clean-up.
4. **Where the authorization server lives.** Inside the app through its sign-in library, or as a separate container. See [Authorization server options](#authorization-server-options). This belongs with issues #6 and #9.
5. **Whether to list Techie in Claude's directory later.** Not needed to connect. It makes Techie easier to find, and submitting needs a paid Claude plan.

The evidence leans towards OAuth with CIMD and DCR, both protocol generations, and tokens left for later. That is a suggestion, not a decision.

## What the specification requires

### Transport

- A single endpoint path that accepts POST, such as `/mcp`. Each message is its own POST, answered with JSON or with a stream for that request. [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- The server **must** validate the `Origin` header and answer 403 when it is present and invalid. [Same page](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- Revision 2026-07-28 removed sessions, `Mcp-Session-Id`, the `initialize` handshake and the GET stream. Servers must implement `server/discover`. [Key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- The older HTTP+SSE transport is deprecated. [Key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- A client that only speaks the old protocol fails against a server that only speaks the new one. A server that speaks both works with everyone. [Compatibility matrix](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)

### Authorization

Authorization is optional in MCP. HTTP servers that use it **should** follow the specification, which then sets these requirements ([Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)):

| Part | Requirement |
| --- | --- |
| MCP server | Must publish Protected Resource Metadata (RFC 9728) naming its authorization server |
| MCP server | Must answer 401 to missing, invalid or expired tokens |
| MCP server | Must check that each token was issued for this server, and must not accept tokens in the URL query |
| Authorization server | Must implement OAuth 2.1 and publish discovery metadata (RFC 8414 or OpenID Connect Discovery) |
| Authorization server | Should return `iss` in the authorization response, and must advertise it if it does |
| Both sides | PKCE. Clients must refuse to continue if `code_challenge_methods_supported` is missing from the metadata ([Security considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)) |
| Authorization server | Must rotate refresh tokens for public clients, and must use HTTPS ([Security considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)) |

The authorization server can be hosted with the MCP server or be a separate service. [Authorization, Roles](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

Google cannot be the authorization server that clients see: the token has to be issued for Techie. Google and the emailed code are how a person signs in *to Techie's* authorization server, which then issues its own token. **Inference** from the audience rule above.

### Client registration

The specification gives clients this order of preference ([Client registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)):

1. **Pre-registered** client ID, if they have one.
2. **CIMD**: the client ID is an HTTPS URL, and the authorization server fetches the client's details from it. Recommended when the two sides do not know each other. The server must validate the redirect address against the document, and should protect itself against being made to fetch internal addresses.
3. **DCR**: the client registers itself through an endpoint. **Deprecated** in 2026-07-28, and it stays in the specification for at least twelve months after that release.
4. **Ask the person** to type a client ID.

## Clients by capability and plan

"Token" means a fixed bearer token or API key sent in a header. "Screenshot" means the client accepts images in the conversation.

| Client | Plans that can add a custom server | Where it is added and used | Registration | Token | Screenshot |
| --- | --- | --- | --- | --- | --- |
| Claude web and desktop | Free (one connector), Pro, Max, Ultra. On Team and Enterprise an Owner adds it [[1]](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | Added and used in both | CIMD, DCR, own client [[2]](https://claude.com/docs/connectors/building/authentication) | Yes, all plans [[3]](https://claude.com/docs/connectors/custom/add-unlisted) | Yes [[4]](https://support.claude.com/en/articles/8241126-upload-files-to-claude) |
| Claude on iOS and Android | Same account and plans | Used on mobile. Adding on mobile is in beta; web and desktop are the main path [[5]](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) | Same as web | Same as web | Yes, camera or photos [[4]](https://support.claude.com/en/articles/8241126-upload-files-to-claude) |
| Claude Code | No plan limit stated for servers added directly | `claude mcp add`, or inherited from the claude.ai account [[6]](https://code.claude.com/docs/en/mcp) | CIMD, DCR, own client [[6]](https://code.claude.com/docs/en/mcp) | Yes, `--header` [[6]](https://code.claude.com/docs/en/mcp) | Yes, paste, drag or path [[7]](https://code.claude.com/docs/en/common-workflows) |
| ChatGPT web | Business (admins and owners), Enterprise and Edu [[8]](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt). **Plus and Pro: conflicting sources**, see below. Free: no | Added on web only [[8]](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt) | CIMD, DCR, own client [[9]](https://developers.openai.com/plugins/build/auth) | **No** [[9]](https://developers.openai.com/plugins/build/auth) | Yes, all plans [[10]](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq) |
| ChatGPT on mobile | Cannot add [[8]](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt) | Directory plugins work on mobile [[11]](https://learn.chatgpt.com/docs/plugins). Using a custom one added on web: **unverified** | Same as web | **No** | Yes, all plans [[10]](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq) |
| Codex (desktop app, CLI, IDE) | Listed for Plus and Pro [[12]](https://learn.chatgpt.com/docs/pricing). Other plans not checked | Settings or `config.toml` [[13]](https://learn.chatgpt.com/docs/extend/mcp) | CIMD, DCR [[13]](https://learn.chatgpt.com/docs/extend/mcp) | Yes [[13]](https://learn.chatgpt.com/docs/extend/mcp) | Not checked |
| Gemini app | Personal accounts, 18 or over, **in the US**, in English. Plan not stated [[14]](https://support.google.com/gemini/answer/17209137?hl=en) | Added on web, used on web and mobile [[14]](https://support.google.com/gemini/answer/17209137?hl=en) | DCR, or type the credentials [[14]](https://support.google.com/gemini/answer/17209137?hl=en) | Not mentioned | Yes [[15]](https://support.google.com/gemini/answer/14903178?hl=en) |
| Mistral Vibe (formerly Le Chat) | Free, Pro and Max account owners; the administrator on Team [[16]](https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors) | Added on web. Mobile use not checked | DCR [[16]](https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors) | Yes [[16]](https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors) | Not checked |
| Perplexity | Own account, or an organization's administrator. Minimum plan not stated [[17]](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) | Added on web; connectors also show in the iOS, Android and Mac apps [[17]](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) | DCR, or type the credentials [[17]](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) | Yes, as an API key [[17]](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) | Not checked |
| Grok | All users; on Business and Enterprise an admin adds it [[18]](https://docs.x.ai/grok/connectors) | Added on grok.com. Mobile use not checked | OAuth supported, method not stated [[19]](https://docs.x.ai/grok/connectors/custom-mcp-tunneling) | API keys are mentioned [[19]](https://docs.x.ai/grok/connectors/custom-mcp-tunneling) | Yes, web and mobile [[20]](https://docs.x.ai/grok/faq) |
| VS Code with Copilot | Copilot Free is enough, according to the MCP SDK docs [[21]](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/get-started/real-host.md) | Desktop editor | CIMD, DCR, own client [[22]](https://code.visualstudio.com/api/extension-guides/ai/mcp) | Yes, in headers [[23]](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | Not checked |
| Cursor (its docs now redirect to Grok Build) | Not checked | Desktop and web agents | DCR, own client [[24]](https://docs.grok.com/build/agents-window/mcp.md) | Yes, in headers [[24]](https://docs.grok.com/build/agents-window/mcp.md) | Not checked |

Microsoft Copilot for personal accounts: no documentation of custom MCP servers was found. **Unverified.**

### ChatGPT Plus and Pro: what the sources say

| Source | What it says |
| --- | --- |
| [Help centre, updated 12 days before this reading](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt) | Custom servers are available for Business and Enterprise/Edu on web. Plus and Pro are not mentioned |
| [ChatGPT pricing table](https://chatgpt.com/pricing) | "Developer mode (beta)": Plus, Pro, Business, Enterprise. "Create & share Plugins": Go and above. Free has neither |
| [Developer guide](https://developers.openai.com/api/docs/guides/developer-mode) | Describes adding a server, including write tools, with no plan limit |
| Community posts (weak evidence) | One Plus user reports [custom tools working](https://community.openai.com/t/custom-mcp-on-plus-can-we-clarify-what-s-supported/1433533); a developer says some Plus users [do not have the option](https://community.openai.com/t/missing-add-custom-mcp-for-users/1407745) |

Only a test with a real Plus account can settle this.

## Client details that affect the server

**Claude** ([Authentication for connectors](https://claude.com/docs/connectors/building/authentication))

- Connects from Anthropic's cloud on every surface, so the server must be public on port 443. No other port works. [Help centre](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
- Uses CIMD only if the metadata has both `client_id_metadata_document_supported: true` and `none` in `token_endpoint_auth_methods_supported`. Otherwise it falls back to DCR.
- Redirect address: `https://claude.ai/api/mcp/auth_callback`. Claude Code uses `http://localhost` or `http://127.0.0.1` with a changing port, so the port must be ignored when matching.
- Waits 10 seconds for discovery, registration and token endpoints, and 30 for refreshes.
- `resource` in the metadata must equal the URL the person types, path included.
- Some connections still open with `initialize`, and Anthropic says to keep serving older versions from the same endpoint. [Elicitation guide](https://claude.com/docs/connectors/building/elicitation)

**ChatGPT** ([Authentication](https://developers.openai.com/plugins/build/auth))

- Needs `S256` in `code_challenge_methods_supported`.
- If the server returns `iss` in every authorization response and advertises it, ChatGPT uses one stable redirect address, `https://chatgpt.com/connector_platform_oauth_redirect`. Otherwise the address differs per connection.
- Cannot send custom API keys or use machine-to-machine grants.
- Treats any tool without `readOnlyHint` as a write, and asks for confirmation on writes by default. [Developer guide](https://developers.openai.com/api/docs/guides/developer-mode)

**Both** need refresh tokens to keep people signed in. They request `offline_access` when the authorization server lists it. [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [ChatGPT](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt)

## Does a plain token work?

Yes in most clients, no in ChatGPT, and the Gemini page does not offer it. See the table.

| | OAuth | Personal token |
| --- | --- | --- |
| ChatGPT | Works | Does not work |
| Setup for the person | Paste a URL, sign in, approve | Create a token in Techie, copy it, paste it in the right field |
| Identity | One per person | One per token. On Claude Team and Enterprise everyone would share the token its Owner entered ([Claude docs](https://claude.com/docs/connectors/building/authentication)) |
| Leaks | Short-lived access tokens, renewed automatically | Long-lived secret |
| Work for Techie | Authorization server and consent page | Page to create, name and revoke tokens |

Two points if tokens are added:

- They must travel in a header. Both the specification and Claude's docs rule out tokens in the URL.
- The SDK's `requireBearerAuth` rejects any token without an expiry, so personal tokens need one. [SDK authorization guide](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/authorization.md)

## Can a person hand over a screenshot?

**Inference: yes, wherever the client accepts images and can call the tool.** The model sees the image, extracts the dates, and calls Techie's tool with plain fields. The image itself never needs to reach Techie, which matches the map's decision that the person's AI does the reading.

- Claude (web, desktop, iOS, Android, Claude Code) and ChatGPT (all platforms and plans) document image input. Sources are in the table.
- Sending the image *file* to the server is a different feature. In Claude it does not work for custom connectors. [Claude help centre](https://support.claude.com/en/articles/18534325-send-files-to-connected-apps-and-save-files-from-them) Techie should not depend on it.
- On ChatGPT mobile the open question is the custom server, not the image.
- Reading quality is not guaranteed. OpenAI warns about small, rotated and non-Latin text. [Image FAQ](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq)

For missing dates, revision 2026-07-28 lets a tool ask the person through a form (elicitation). Claude shows these forms in chat on web, desktop and mobile, but only on that revision and only when the call declares support. [Claude elicitation guide](https://claude.com/docs/connectors/building/elicitation) The safe default is to return a result that says what is missing. This is input for issue #13.

## Official TypeScript SDK

| | v2 | v1 |
| --- | --- | --- |
| Packages | `@modelcontextprotocol/server` and `/client`, with adapters for Node, Express, Fastify and Hono | `@modelcontextprotocol/sdk` |
| Version on npm | 2.6.0 (2026-12-17) | 1.32.3 (2026-12-17) |
| Status | Stable line, implements 2026-07-28 | Bug and security fixes for at least six months after 2026-07-27 |
| Runtime | Node 20 or later, Bun, Deno | Node 18 or later |

Sources: [README](https://github.com/modelcontextprotocol/typescript-sdk), [server on npm](https://www.npmjs.com/package/@modelcontextprotocol/server), [v1 on npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk).

- A new project should start on v2: guaranteed v1 support could end in late January 2027.
- `createMcpHandler` serves old clients by default, without sessions. `legacy: 'reject'` turns that off. [Legacy clients](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/legacy-clients.md)
- The SDK covers only the resource-server half: checking tokens and publishing metadata. v2 dropped the authorization server helpers; a frozen, deprecated copy remains for migration. [Authorization guide](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/authorization.md)
- The handler does not check `Host`, `Origin` or tokens by itself. That has to be placed in front. [Serve over HTTP](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/http.md)

### Authorization server options

Three examples that can be self-hosted, not a full survey (issue #6 compares sign-in libraries):

| Option | For | Against |
| --- | --- | --- |
| [Better Auth](https://github.com/better-auth/better-auth/blob/main/docs/content/docs/plugins/mcp.mdx) with its `mcp` and `cimd` plugins (1.7.32) | Lives in the app and its database, TypeScript. Has a profile for MCP 2026-07-28, optional DCR, and ignores the port on native loopback redirects ([client docs](https://github.com/better-auth/better-auth/blob/main/docs/content/docs/plugins/oauth-provider/clients.mdx)) | Its MCP guide sets `legacy: "reject"`, which conflicts with Anthropic's advice. Changing it is **untested** |
| [oidc-provider](https://github.com/panva/node-oidc-provider/blob/main/docs/README.md) (9.16.4) | Dedicated OAuth library for Node | CIMD is marked experimental. Sign-in pages, accounts and storage are ours to build (**inference**) |
| A separate identity server, such as Keycloak | Named by the [SDK's migration notes](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/packages/server-legacy/README.md) as a dedicated provider | One more container to run. Memory use and CIMD support **not checked** |

## Self-hosting notes

- A public domain, a valid certificate and port 443 are enough. Claude, ChatGPT and Grok call from their own clouds, so a server reachable only at home will not work. A tunnel with a public hostname does. [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [Grok](https://docs.x.ai/grok/connectors/custom-mcp-tunneling)
- Discovery, token and MCP routes must not sit behind a bot challenge. Claude's docs warn that a firewall in front of the identity provider can break sign-in even when the MCP server is reachable. [Claude](https://claude.com/docs/connectors/building/authentication) Relevant to issue #7.
- If addresses are filtered, both publish theirs: [Anthropic](https://platform.claude.com/docs/en/api/ip-addresses), [OpenAI](https://developers.openai.com/api/docs/guides/ip-addresses).
- Without sessions there is no state to share, so one container is enough and moving to a cloud host changes nothing in the protocol.
- The proxy must not buffer streams. The specification suggests the `X-Accel-Buffering: no` header. [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- CIMD makes the server fetch addresses supplied by strangers. On a home network that fetch must refuse private addresses. Better Auth's Node transport does. [CIMD docs](https://github.com/better-auth/better-auth/blob/main/docs/content/docs/plugins/cimd.mdx)
- The public URL should be final before launch: `resource` must match it exactly, and Claude users must remove and re-add a connector to change its URL. [Claude](https://claude.com/docs/connectors/custom/add-unlisted)

## Directory listings

| | Claude directory | OpenAI plugin directory |
| --- | --- | --- |
| Needed to connect | No | No, but it is the documented way to reach every plan ([plugins](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)) |
| Who can submit | Any paid Claude plan ([publish](https://claude.com/docs/directory/publish)) | A verified individual or business ([submission](https://developers.openai.com/plugins/deploy/submission)) |
| Review | Automatic scan, sometimes a person ([submission](https://claude.com/docs/connectors/building/submission)) | Five positive and three negative test cases, a video, a test account ([submission](https://developers.openai.com/plugins/deploy/submission)) |

OpenAI requires a test account that works **without emailed codes or magic links**. Techie's planned sign-in is Google or an emailed code, so a listing would need a special way in for reviewers.

## Unverified

- Whether ChatGPT Plus and Pro accounts can add a custom server today, and whether one added on the web works in the ChatGPT mobile apps.
- The full path from screenshot to custom tool on every client. It is inferred from two separately documented features.
- Which protocol revision Gemini, Mistral, Perplexity, Grok and Cursor use. Mistral's own test command still uses `initialize`.
- Whether Gemini, Mistral, Perplexity, Grok and Cursor support CIMD. Their pages do not mention it.
- Gemini and Perplexity plan limits, and whether Gemini is open outside the US. Its help page says US only, which would exclude people in Spain.
- Better Auth with old-protocol clients.

A short test would settle most of this: a throwaway server with one tool, connected from Claude Free, ChatGPT Plus and a phone.
