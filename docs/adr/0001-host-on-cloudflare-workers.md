# Host the app on Cloudflare Workers

The app will run on Cloudflare Workers because the owner wants Cloudflare hosting. Workers can serve the web app, handle server requests, and hold the OpenRouter key as a secret. This keeps the app on one hosting platform, while tying deployment and server code to Cloudflare's runtime.
