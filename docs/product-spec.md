# Idea Review — product specification

Status: approved; implementation available in the workspace.

## Purpose

One person uses the app to examine a product idea with several language models, refine it over multiple rounds, record a decision, and export the complete work as Markdown.

## Core workflow

1. Sign in with the pre-created email and password. There is no public signup or social login.
2. Create an idea from text. An editable product-review template is optional.
3. Select one to four of GPT, Claude, Gemini, and Grok. Each named choice maps to an editable OpenRouter model ID. The initial IDs favor balanced cost and quality.
4. Submit one shared prompt to the selected models in parallel. Each request is independent, and its progress, answer, cost, or error appears separately.
5. Read answers, collect useful passages into a working draft, and add notes.
6. Submit a follow-up prompt to any subset of the models. A returning model sees its own earlier conversation. A newly selected model sees the original idea and current prompt. Other models' answers appear in a prompt only when the user adds them.
7. Record a decision to pursue, pause, or drop the idea, with a reason and next step.
8. Download one Markdown file for the idea.

The app may return specifications, build plans, and code as text. It does not execute generated code or deploy it. The first version accepts text, not file uploads.

## Optional web research

Research is off by default. When enabled for a round, the user enters or edits a search query before sending it. The app never derives and sends the full idea to Exa automatically. It calls the user's Exa API once and presents a research set of linked sources. The same set goes to every selected model in that round. The query and sources are saved with the round and included in the Markdown export. If Exa fails, the app reports the failure instead of silently running an ungrounded round.

Exa states that it may use query data to improve and train its services. The query field must make that disclosure clear. See [Exa's privacy policy](https://exa.ai/privacy-policy).

## History and export

Submitted prompts, research sets, model answers, and failed attempts remain in round order. Successful answers survive another model's failure. The user can retry only the failed model; the failed attempt remains visible. Working-draft notes are editable and have no revision history.

The Markdown file includes the original idea, prompts, exact model IDs, timestamps, research query and source links when used, full responses, failures, costs, current notes, and the final decision. It excludes API keys, passwords, and raw provider payloads.

## Access, hosting, and spend

Cloudflare Workers hosts the app and server API. Cloudflare D1 stores the account and idea history. OpenRouter and Exa keys stay in Worker secrets, never in browser code. The user can change the password while signed in; a lost password is reset with an admin command.

OpenRouter requests deny provider data collection by default. Optional zero-retention routing may make a model unavailable; the app reports that error and never weakens the setting automatically. A dedicated OpenRouter key starts with a $20 monthly credit limit, and the app shows actual model costs. OpenRouter warns that in-flight requests can exceed the key limit. Exa usage is billed separately.

## Acceptance scenarios

- One selected model returns an answer; four selected models return four separate answers to the same prompt.
- A later round can target only one model without sending the prompt to the other three.
- Adding a model later does not disclose other models' earlier answers unless the user includes them.
- One failed model does not erase successful answers; retrying it preserves both attempts.
- A researched round uses one reviewed Exa query and one shared research set.
- Export reproduces the saved round order and identifies the model behind every answer.

## Reference decisions

- [Host on Cloudflare Workers](adr/0001-host-on-cloudflare-workers.md)
- [Store idea history in D1](adr/0002-store-idea-history-in-d1.md)
- [Block provider data collection](adr/0003-block-provider-data-collection.md)
- [Use one Exa search per researched round](adr/0004-use-one-exa-search-per-researched-round.md)
