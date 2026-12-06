# Block provider data collection by default

OpenRouter requests will deny provider data collection by default. Product ideas may be sensitive, and sending them to a provider that retains or trains on them cannot be undone. This can make a selected model unavailable; the app must report that failure instead of relaxing the setting. Zero data retention remains an optional stricter setting.
