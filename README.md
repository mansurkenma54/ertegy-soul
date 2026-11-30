# Ertegy Soul

Ertegy Soul makes personalized fairy tales in English, Kazakh, and Russian. It combines a static, installable storybook with Vercel Node functions for Claude story generation, expiring links, and optional media.

[Live site](https://ertegy-soul.vercel.app/) · [Privacy notice](https://ertegy-soul.vercel.app/privacy) · [Original architecture](docs/architecture.md)

## Run locally

1. Install Node.js 22 or newer and the Vercel CLI (`npm install -g vercel`).
2. Run `npm ci` and `vercel link` in the project folder.
3. Copy `.env.example` to `.env.local`. Add an Anthropic API key for live generation. Keep the file local.
4. Run `npm run build` and then `vercel dev`. Open the local URL printed in the terminal. Re-run the build after editing static files when your dev process serves the generated `public` directory.
5. Run `npm test` for API tests. Use `npx playwright install chromium` and `npm run test:browser` for browser tests at 390, 768, and 1440 pixels.

The bundled sample stories and the **Write offline** option work without credentials. Offline stories use original templates in three languages with the chosen character names, theme, setting, and length. The reader labels the result. The API tests simulate Anthropic, including the full 27-case matrix of languages, reading ages, and lengths.

## Deployment and service configuration

1. Link the folder with `vercel link` and connect the GitHub repository using `vercel git connect`. Push `main` to deploy, or run `vercel --prod`.
2. Add `ANTHROPIC_API_KEY` to Production in the Vercel dashboard. A redeployment picks up the variable. Generate a short story with a fictional first name and verify the final moral.
3. For distributed rate limits and expiring shares, attach Upstash Redis in the Vercel Marketplace. The Marketplace provides `KV_REST_API_URL` and `KV_REST_API_TOKEN`. A directly managed Upstash instance can supply `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` instead. Without Redis, the site uses per-instance rate limits and self-contained share links.
4. Bundled paintings and device narration are available without a media API. To enable generated art, set `ENABLE_AI_ILLUSTRATIONS=true` and add `CLOUDFLARE_ACCOUNT_ID` and a [Workers AI API token](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) as `CLOUDFLARE_API_TOKEN` in the server environment. The server sends only a scene category, invented character descriptions, and a shared palette to FLUX. OpenAI remains an optional image provider when Cloudflare is unconfigured. Set `OPENAI_MEDIA_API_KEY` and `ENABLE_AI_TTS=true` for the optional enhanced voice.
5. Vercel Web Analytics runs on the canonical public site and skips shared-story visits. Enable it for new projects in Vercel Analytics or with `vercel project web-analytics`.

## Custom domain

Add your domain under **Project → Settings → Domains** or run `vercel domains add example.com ertegy-soul`. Use the DNS records shown by Vercel, then verify HTTPS. Set `SITE_ORIGIN` to the new canonical origin, including `https://`. Update the canonical and social URLs in `index.html`, the domain in `robots.txt` and `sitemap.xml`, and the analytics hostname in `assets/js/analytics.js`. Redeploy and verify the homepage, privacy page, and one story request. [Vercel domain setup](https://vercel.com/docs/domains)

## Reader and privacy

- Use the arrow keys, tap the book, or drag a page. Screen size controls whether the reader shows one page or a spread.
- The main buttons stay close to the book on mobile. Listening and page settings can be collapsed separately.
- Narration highlights each sentence and can advance pages. Device voices, especially Kazakh voices, depend on what the operating system supplies. Bedtime music is synthesized in the app.
- Print / PDF uses the browser’s print dialog. EPUB includes a cover, table of contents, and illustrated chapters.
- Saved stories, reusable character profiles, and Parent Zone settings live in this browser. The PIN and daily limits apply to this browser. Export your local library before clearing browser data.
- A regular share link carries the story in its URL fragment. A 7-day link stores a read-only copy in Redis. Its removal key stays in the browser that created it. Both links omit the original relationship, age, and personality fields.
- Anthropic receives the brief for writing and reviewing the story. Completed personalized responses can stay in function memory for up to 45 seconds. Logs and analytics omit the story and brief.
- The browser menu can install the PWA. The sample books and local library remain available offline after a successful first visit.
