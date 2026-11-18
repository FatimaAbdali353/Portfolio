# AI assistant (MCP server)

Lets an AI application such as Claude work with the portfolio through the **Model Context Protocol** (remote, Streamable HTTP, stateless). The code is in
`apps/mcp-server` (tools and sign-in) and is mounted by the API (`apps/api`) at the **root** of the API address, next to `/api`:

| Address                                   | What                                                              |
| ----------------------------------------- | ----------------------------------------------------------------- |
| `/mcp`                                    | The MCP endpoint (needs `Authorization: Bearer <access token>`)   |
| `/.well-known/oauth-protected-resource`   | Says which server signs assistants in (RFC 9728)                  |
| `/.well-known/oauth-authorization-server` | Sign-in server description (RFC 8414)                             |
| `/oauth/register`                         | An application introduces itself (dynamic registration, RFC 7591) |
| `/oauth/authorize`                        | Sends the browser to the dashboard, where YOU approve             |
| `/oauth/token`, `/oauth/revoke`           | Exchange a code for tokens, refresh, revoke                       |

## What it can and cannot do

- **Can:** read content (including drafts), read the rules for each kind of item, and **suggest** changes (`propose_changes`, up to 20 per suggestion).
- **Cannot, by design:** publish, trash, restore, delete, upload files, change settings directly, or see passwords or keys. There is no such tool.
- A suggestion is only stored. You review it on the dashboard's **AI assistant** page; **Approve** saves each change as a **draft** (history shows the
  source as "AI assistant"), and you still publish yourself. **Reject** changes nothing. At most 20 suggestions can wait at once, and they are kept 90 days.
- Tools: `get_site_overview`, `list_content`, `get_content`, `get_content_rules`, `list_proposals` (read) and `propose_changes` (suggest).

## Sign-in (OAuth 2.1 with PKCE)

1. The AI application registers (`/oauth/register`): a name and 1 to 5 redirect addresses. Only `https` addresses or `http` on `localhost` are accepted.
   At most 25 applications can be registered.
2. It opens `/oauth/authorize` in your browser with a PKCE challenge (S256 only). That sends you to the dashboard's approval page
   (`/authorize`), which needs your normal administrator sign-in. It shows the application's name and where the browser will return.
3. When you approve, a one-time code (valid 60 seconds, usable once) is sent to the application's registered address. A code used twice cancels
   everything it produced.
4. The application exchanges the code plus its PKCE verifier for an **access token** (1 hour) and a **refresh token** (30 days, works once, replaced on
   every refresh). Tokens and codes are stored only as SHA-256 hashes.
5. You can **disconnect** an application at any time (dashboard > AI assistant); its tokens stop working immediately.

Scopes: `content:read` (read) and `content:propose` (suggest). If an application asks for none, it gets both. A read-only token never sees the
`propose_changes` tool.

## Setup (one time)

- **Database:** run `supabase/migrations/20261117000007_oauth_mcp.sql` in the Supabase SQL editor of each environment (it adds the three sign-in tables and
  extends the daily clean-up). It has **not** been applied for you.
- **Settings:** `API_PUBLIC_URL` (the API's public address, so the sign-in description is right behind a proxy) and `ADMIN_APP_URL` (the dashboard's address).
  Without `API_PUBLIC_URL` the address is taken from the request.
- **Connect:** in the AI application add a remote MCP server with `<API address>/mcp`. In development that is `http://localhost:8787/mcp`.
  To try it without an AI application: `npx @modelcontextprotocol/inspector`, choose "Streamable HTTP", use that address and sign in.

## Safety notes

- The protocol endpoints use tokens, never cookies, so they answer cross-origin requests (`Access-Control-Allow-Origin: *`) without credentials.
- Rate limits: registration 10 per hour, sign-in start 60 per minute, tokens 30 per minute, MCP calls 120 per minute (per IP, in memory).
- The endpoint is stateless (no session is kept between requests), so it works on serverless hosting.
- Not built: MCP "resources" and "prompts", and per-tool permissions beyond the two scopes.
