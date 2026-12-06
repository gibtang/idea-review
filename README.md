# Idea Review

Open-source app for comparing GPT, Claude, Gemini, and Grok through OpenRouter. Optional web research uses one user-edited Exa query per round. Hono serves the API on Cloudflare Workers; React provides the workspace UI.

## Demo

[Watch the app walkthrough (MP4)](docs/assets/idea-review-demo.mp4). Uses synthetic demo data.

The code is public under the [MIT License](./LICENSE). Each deployment has one pre-created account. Public signup stays disabled.

## Requirements

- Node.js 22.12 or newer
- A Cloudflare account for deployment
- An OpenRouter API key
- An Exa API key for optional research

## Local development

```sh
npm install
npm run db:local
npm run admin:create -- --local
npm run dev
```

The local admin command asks for the account email and hidden password. It creates the one account only when the selected database has no user. Use `npm run admin:reset -- --local` to reset that account's password and revoke sessions.

Copy `.dev.vars.example` to `.dev.vars` and add local API keys. Keep `.dev.vars` out of version control.

## Cloudflare setup

1. Create a D1 database named `idea-review` and copy its ID into `wrangler.jsonc`.
2. Sign in with `npx wrangler login`.
3. Apply migrations with `npm run db:remote`.
4. Create the account with `npm run admin:create`. To reset it later, run `npm run admin:reset`.
5. Add provider keys as Worker secrets:

   ```sh
   npx wrangler secret put OPENROUTER_API_KEY
   npx wrangler secret put EXA_API_KEY
   ```

6. Deploy with `npm run deploy`.

OpenRouter keys should have a monthly limit. The suggested starting limit is $20; OpenRouter notes that requests already in flight may exceed a key limit. Exa usage is charged separately.

## Data and privacy

Ideas, unsent idea forms and prompts, rounds, answers, model IDs, costs, research links, notes, and decisions live in D1. Drafts autosave per account and idea; a prompt is removed from drafts once its round is saved. Passwords use PBKDF2-SHA-256 hashes. Session cookies are HTTP-only, secure, and same-site. Provider API keys stay in Worker secrets.

OpenRouter requests deny provider data collection by default. Optional zero-retention routing can reduce available endpoints. Exa search is opt-in, and its query box requires text typed or reviewed by the user.

## Contributing

Issues and pull requests are welcome. Keep provider keys and `.dev.vars` out of commits. Run `npm run build` before submitting a change.
