# Sign-in and the MCP server live inside the web app

Techie needs sign-in with Google and emailed codes, an OAuth server that a Connected AI can sign in to, and the MCP server itself. All of them run inside the one Next.js app, with Better Auth and the same Postgres, because they share accounts and rules, one person maintains them, and a separate identity server costs far more memory. The price is that Better Auth's frequent security updates are Techie's to apply, and that a flaw in the web app also reaches sign-in.

## Considered Options

- **A separate identity server** (Keycloak, Logto): isolates sign-in, but Keycloak plans for about 1250 MB of memory and Logto recommends 8 GiB.
- **node-oidc-provider inside the app**: a solid protocol library, but accounts, Google, codes and sessions would be ours to write. It is the fallback if Better Auth's OAuth server disappoints.
- **The MCP server in its own container**: gains nothing at this size, and would need a second way to reach the same rules and data.

## Consequences

The public address is part of the contract with every Connected AI: changing it means each person must connect again. Moving to another host must keep the domain and the `/mcp` path.
