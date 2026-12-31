# Arnold Irrigation MCP

Staff and admins can connect an MCP client to the same operations they can use in the admin portal. The MCP server runs on the Next.js app and uses OAuth 2.1 with PKCE. Sign in with the same email and password as the website. Patron accounts cannot authorize MCP access.

## Connect URLs

| Environment | MCP URL |
|---|---|
| Local | `http://localhost:3000/api/mcp` |
| Sandbox | `https://development.dy2hpp2anstzb.amplifyapp.com/api/mcp` |
| Production | `https://main.dy2hpp2anstzb.amplifyapp.com/api/mcp` |

Unauthenticated requests receive `401` with a `WWW-Authenticate` header that points at `/.well-known/oauth-protected-resource/api/mcp`. Compatible clients then open the browser login at `/oauth/authorize`.

## Cursor

1. Open Cursor Settings → MCP.
2. Add a remote server with the MCP URL for the environment you want.
3. Complete the browser login with an `ADMIN` or `STAFF` account.
4. Confirm the `whoami` tool returns your role and feature keys.

Tools are filtered to the signed-in user's role and assigned features. A staff user without the Assessments feature will not see invoice tools. Admin-only operations such as user management, feature assignment, audit purge, and sandbox refresh stay admin-only.

## Environment variable

`APP_PUBLIC_URL` must be the public origin of that environment, with no trailing slash. It is used for OAuth metadata and as the access-token audience.

Set it in all four Amplify places: Console environment variables, `next.config.js` `env`, `amplify.yml` echo into `.env.production`, and a redeploy.

## Uploads

Presign tools still exist for the same S3 flow as the website. Upload tools accept base64 file content, PUT the file to S3, and record the document or return the public image URL.

## Destructive operations

Deletes, audit purge, and sandbox refresh keep the same API guards as the admin portal. Sandbox refresh still requires `confirm: "REFRESH"`.

## Snowpack

Staff with the Snowpack feature can query stored NRCS SNOTEL data for the Upper Deschutes-Crooked basin:

- `get_snowpack_summary` — current or dated basin snow water, precipitation, and snow depth versus median
- `get_snotel_daily` — stored daily station values
- `get_snowpack_history` — same month-day comparison across water years
- `refresh_snotel_data` — download recent AWDB REST API values into the database

Load the full period of record with `npm run db:import-snotel` after `prisma db push`.
