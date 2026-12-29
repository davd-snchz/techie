# The lab of issue #25

Throwaway code: this branch is never merged. It tries Better Auth and MCP inside the Next.js app, with Postgres and Mailpit.

| Command | What it does |
|---|---|
| `npm ci` | Once, before the others |
| `npm run lab` | Starts the lab and says every address. Run it again after changing `.env.lab` |
| `npm run lab:stop` | Stops it and forgets its data |
| `npm run lab:check` | The scripted checks, in another lab with a **pretend** Google that is removed at the end. Needs `npx playwright install chromium` |

The first `npm run lab` writes `.env.lab`, which git ignores. The ports are there: 3310 for the app, 8126 for the emails and 55432 for Postgres. All of them only listen on `127.0.0.1`.

## What only David can try

1. Choose an HTTPS address, for example `https://techie-lab.example.com`, with **no Cloudflare Access or bot challenge** in front. Claude calls it from its own servers, on port 443.
2. Run `npm run lab` once, and in `.env.lab` write `PUBLIC_URL=https://techie-lab.example.com`, with no final slash.
3. Point the public address to `http://localhost:3310` (`APP_PORT`), the whole site and not only `/mcp`. From a `cloudflared` inside a container, `localhost` is the container: it needs host networking, or run `cloudflared` outside Docker.
4. In Google Cloud, create an OAuth client of type **Web application**. If the consent screen is in testing, add your account as a test user.
   - Authorized redirect URI, exactly: `https://techie-lab.example.com/api/auth/callback/google`
   - Without a public address, Google also takes `http://localhost:3310/api/auth/callback/google`.
5. Write `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.lab` and run `npm run lab` again.
6. **Google.** Open `<PUBLIC_URL>/lab/sign-in` in a private window and press "Continue with Google".
   - It must ask for a Public Name and the age, with the name empty. Close the window there, and start again: it must ask again.
   - Finish, sign out, and enter with Google once more: it must go straight in.
7. **Emailed code.** The emails do not leave the computer: read them at <http://localhost:8126>.
8. **Claude on the web.** Settings, Connectors, add a custom connector with `<PUBLIC_URL>/mcp`, and leave the client ID and secret empty.
   - The consent page must say that access is sent to `claude.ai`.
   - Ask in a chat: "Use the who_am_i tool of the lab". It must answer your Public Name.
   - Try the same on the phone, with no new connection.
9. **Which way it registered.** `<PUBLIC_URL>/lab/me` lists it. An address that starts with `https://claude.ai/` means Client ID Metadata Document; random letters mean Dynamic Client Registration.
10. **Disconnect.** Press it on `/lab/me` and ask Claude for the tool again: it must fail and offer to connect.
11. Leave a connection more than one hour and ask again: the access must have renewed itself.
12. Write the result on issue #25, `npm run lab:stop`, and remove the public address, the Google client and the connector.

To see which protocol each client uses: `docker compose -p techie-lab logs app | grep LAB`.

Claude Code needs no public address:

```sh
claude mcp add --transport http techie-lab http://localhost:3310/mcp
claude mcp login techie-lab
```

This only works while `PUBLIC_URL` is empty: the address in the token must be the one the client uses.
