# Developing the portfolio

Node.js 20.9 or newer.

```sh
npm install
npm run dev
```

## Languages

The portfolio supports English (default) and Vietnamese through the header language icon toggle. The choice is saved locally in the browser; if browser storage is unavailable, switching still works for the current visit. Saved preferences, including the page title, are restored after hydration, while the initial server-rendered page and metadata remain English.

English copy lives in the components, `content/portfolio.ts` and `content/speech.ts`. Vietnamese translations live in `content/i18n/vi.ts`, keyed by the exact English text; missing translations fall back to English. Keep those keys in sync when editing copy. Technology names and the downloadable CV are shared between languages.

## Page structure

- `components/portfolio.tsx`: hero, page state, skills drawer history. `components/sections.tsx`: AI, work, skills, people, contact. `components/ai-loop.tsx` is the animated diagram of the agent team, `components/work-timeline.tsx` the dated work. `#skills` is the skills section, `#all-skills` opens the drawer.
- `components/character-stage.tsx` and `app/scene.css`: the 3D character. Everything else is styled in `app/globals.css`; `app/motion.css` holds the loop, the timeline and the lines that draw once.
- Dated work in `content/portfolio.ts` has `start` and `end` months, and the timeline chart is computed from them. The chart ends at the build month, updated to the visitor's month after loading.
- `tech` on dated work lists its technologies. They show as tiles inside its bar while that work is active, and as a list inside the entry up to 900 px. Names and colours are in `content/tech.ts`, one-colour logos in `public/tech-icons.svg` (Simple Icons, Devicon). Work without a bar shows no tiles.
- `content/site.ts`: page title, description and the public address.

## Public address

Set `NEXT_PUBLIC_SITE_URL` (for example `https://your-domain`) before building. Without it, the Vercel production address is used if there is one. With neither, canonical and sitemap URLs are left out and share image links point at localhost.

## Fonts and images

Text and headings use Be Vietnam Pro, dates use JetBrains Mono. `next/font` downloads both during the build, so building needs network access; visitors load them from this site. `public/fonts/BeVietnamPro-Black.ttf` (license beside it) is used to draw the share image in `app/opengraph-image.tsx`. That image uses `app/og-character.png`, a transparent capture of the 3D scene: capture it again if the character changes.

## Brand icon and SEO

The face of the 3D character is the site's mark: favicon, app icons, header and README. `art/character/face.png` is the master, a transparent front view of the head. After changing it, run `node scripts/build-icons.mjs` to redraw `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` and `public/icons/`.

Meta tags and structured data (WebSite, ProfilePage, Person) are in `app/layout.tsx`, their text in `content/site.ts`. `docs/readme/banner.png` is the picture at the top of the GitHub README.

Validation: `npm run typecheck` and `npm run build`.
