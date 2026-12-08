# Idea Review

Open-source app for comparing GPT, Claude, Gemini, and Grok through OpenRouter. Optional web research uses one user-edited Exa query per round. Hono serves the API on Cloudflare Workers; React provides the workspace UI.

## Demo

https://github.com/user-attachments/assets/d93d926e-c7e2-47a2-bf78-099e95f2798b

[Download WebM](docs/assets/idea-review-demo.webm) · [MP4 fallback](docs/assets/idea-review-demo.mp4). Uses synthetic demo data.

The code is public under the [MIT License](./LICENSE). Each deployment has one pre-created account. Public signup stays disabled.

## Requirements

- Node.js 22.12 or newer
- A Cloudflare account with Workers and D1 access for deployment
- An OpenRouter API key
- An Exa API key for optional web research

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars
# Replace the example values with your local API keys.
npm run db:local
npm run admin:create -- --local
npm run dev
```

Open the local URL printed by Vite. The admin command asks for an email and hidden password; it creates an account only when the selected database has no users. Use `npm run admin:reset -- --local` to change the local account password and revoke its sessions. Keep `.dev.vars` out of version control.

After signing in, open **Settings** to change the OpenRouter model IDs or enable zero-data-retention routing. The initial IDs are defined in `DEFAULT_MODELS` in `worker/index.ts`.

## Cloudflare setup

1. Sign in to the Cloudflare account with `npx wrangler login`.
2. Create the D1 database:

   ```sh
   npx wrangler d1 create idea-review
   ```

   Copy the returned database ID into the `database_id` field in `wrangler.jsonc`. The checked-in ID belongs to the hosted demo; use your own ID for a separate deployment.

3. Apply the D1 schema with `npm run db:remote`.
4. Create the private account with `npm run admin:create`. This prompts for an email and hidden password. Public signup is disabled. Run `npm run admin:reset` later to change the password and revoke sessions.
5. Add API keys as Worker secrets. Enter your OpenRouter key when prompted. Add the Exa key if you want research enabled:

   ```sh
   npx wrangler secret put OPENROUTER_API_KEY
   npx wrangler secret put EXA_API_KEY
   ```

6. Deploy with `npm run deploy`.

After deployment, sign in and use **Settings** to configure OpenRouter model IDs and privacy routing. Keep API keys in Worker secrets; do not put them in `wrangler.jsonc` or commit them.

OpenRouter keys should have a monthly limit. The suggested starting limit is $20; OpenRouter notes that requests already in flight may exceed a key limit. Exa usage is charged separately.

## Data and privacy

Ideas, unsent idea forms and prompts, rounds, answers, model IDs, costs, research links, notes, and decisions live in D1. Drafts autosave per account and idea; a prompt is removed from drafts once its round is saved. Passwords use PBKDF2-SHA-256 hashes. Session cookies are HTTP-only, secure, and same-site. Provider API keys stay in Worker secrets.

OpenRouter requests deny provider data collection by default. Optional zero-retention routing can reduce available endpoints. Exa search is opt-in, and its query box requires text typed or reviewed by the user.

## Contributing

Issues and pull requests are welcome. Keep provider keys and `.dev.vars` out of commits. Run `npm run build` before submitting a change.
