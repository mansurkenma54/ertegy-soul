# Architecture at the start of the launch upgrade

1. Vercel serves static HTML and CSS with plain browser JavaScript.
2. The three-step wizard collects characters, a topic, a story language, an age group, and a page count.
3. The browser sends its brief to the same-origin Node function at /api/generate.
4. The function validates and bounds the brief, then calls Claude Sonnet 4.6 with a server-side key.
5. Claude returns structured JSON with a title, prose, illustration descriptions, emoji, and a moral.
6. The reader assembles SVG scenery and bends each leaf using a chain of CSS 3D strips.
7. Narration uses the device's Web Speech API, and a WAV file supplies the page-turn sound.
8. Favorites are stored locally. Links carry an encoded, read-only story with the brief omitted.
9. The manifest and service worker make the reader and sample books available offline.
10. GitHub pushes to main trigger Vercel production deployments.
