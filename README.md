# Ertegy Soul

Personalized children's fairy tales starring the people you choose. The browser loads a buildless HTML, CSS, and JavaScript site. The Vercel Node function calls Anthropic's Messages API with Claude Sonnet 4.6.

## Run locally

1. Install Node.js 22 or newer and the Vercel CLI (`npm install -g vercel`).
2. Run `vercel link` in this folder and select your project.
3. Copy `.env.example` to `.env.local` and enter your Anthropic API key in that file.
4. Run `vercel dev` and open the local URL printed in the terminal. The four sample books work even if the key is absent.
5. Run `npm test` to check the API contract with mocked Claude responses.

## Deploy

1. Push this folder to GitHub and link it with `vercel link`.
2. Run `vercel env add ANTHROPIC_API_KEY production` and enter the Anthropic key in the terminal, or add it as a sensitive Production variable in the Vercel dashboard.
3. Run `vercel git connect` to enable automatic Git deployments, then `vercel --prod`. Add the variable to Preview or Development separately if needed.
4. Open the production URL, write a short story with a fictional first name, and turn to the final page to check the moral.

## Reader and privacy

- Desktop uses a two-page spread. Mobile uses one illustrated page. Turn with a click, drag, swipe, Previous/Next, or the arrow keys while focus is in the reader.
- Narration uses voices installed or exposed by the device. Kazakh and Russian voice availability varies by browser and operating system.
- Print / PDF opens your browser's print dialog. Choose Save as PDF to make a PDF.
- Favorites live in browser storage. Export or import them as JSON to back them up or move them. Share links embed the story, character names, and avatars in the URL fragment. Anyone who receives the link can open it. Page edits use the original copy and its character brief.
- The story brief goes to Anthropic. Enter a first name or nickname and general personality traits. Avoid sensitive details. The Anthropic credential stays on the server.
- The rate limiter allows 12 requests per IP every 15 minutes on each warm function instance. Vercel can spin up independent instances, so the limit is best-effort.
- Child-safety rules are sent in the server's system prompt. The function checks structure and screens for several unsafe terms. Generated stories can still benefit from an adult preview.
- On supported browsers, install Ertegy Soul from the browser menu. The cached reader and sample books work offline after the first successful visit.

[Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Vercel CLI environment variables](https://vercel.com/docs/cli/env)
