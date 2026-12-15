# CLAUDE.md: Prospect demo site

This repo is a **concept/demo website** built for a potential client. It is hosted on
GitHub Pages so the prospect can view it at a shareable link. Read this file fully
before making changes.

## Project facts (fill these in for each prospect)

- **Business name:** CrimeWatch (product concept, no existing business website found)
- **Industry / what they do:** Public-safety information explorer: makes South African Police Service (SAPS) published crime statistics easy to explore, compare and download
- **Location / service area:** South Africa (national + 9 provinces)
- **Phone / email to display:** none found; CTA uses a clearly marked `[Contact email placeholder]` mailto
- **Brand colors:** none published; chosen palette (sober, newsroom-like): ink `#0b121c` mastheads/footer, slate `#1d3557` buttons/links, brass accent `#b8913f` (`#d9b86a` on dark), cool greys. Headings Source Serif 4, body Inter. Charts use the validated data-viz reference palette (light + dark steps in `css/styles.css`)
- **Tone:** serious, factual, trustworthy; no alarmism, no playful flourishes
- **Key goal of the site:** let people explore SAPS crime stats (by province, category, period), see trends and download reports
- **Data:** `js/data.js` holds OFFICIAL SAPS figures: the four 2025/26 quarterly "WEB" Excel releases (sheet "RAW Data", Province + National rows) summed into financial years 2021/22 to 2025/26, 44 crime series. Provinces were checked to sum exactly to national. Earlier years are as restated in those releases. Rates use Stats SA Census 2022 population (fixed base). To add a year: take the next year's four quarterly workbooks from saps.gov.za/services/crimestats.php and repeat the sum.
- **Pages:** index (home), explore, provinces, trends, compare, reports, about, 404. Every page has the same header, drawer menu (hamburger at all widths, `js/main.js`) and footer. When changing those, change them on ALL pages. `js/app.js` renders only the sections a page contains and keeps filter choices across pages (localStorage `cw-filters`). `404.html` has `<base href="/crimewatch-demo/">`, so update it if the repo or domain changes. Asset URLs carry `?v=N`: bump N whenever CSS/JS change.
- **Map:** `js/geo.js` is geoBoundaries ZAF ADM1 (simplified), CC BY 3.0 IGO, source OCHA ROSEA / Municipal Demarcation Board, projected to SVG paths. Keep the footer credit.

## Tech rules

- Plain **HTML, CSS and vanilla JavaScript only**. No frameworks, no npm, no build step.
  The site must work by opening `index.html` directly and on GitHub Pages as-is.
- All paths must be **relative** (`css/styles.css`, not `/css/styles.css`), because
  GitHub Pages serves project sites from a subfolder (`username.github.io/repo-name/`).
- Theme the site through the CSS custom properties at the top of `css/styles.css`
  (`--color-*`, `--font-*`). Don't hard-code colors elsewhere.
- Keep `.nojekyll` in the root so GitHub Pages serves files untouched.
- Images go in `assets/img/`. Use compressed `.webp` or `.jpg`, max ~300 KB each,
  and always set `width`, `height`, `alt` and `loading="lazy"` (except the hero image).
- No external dependencies except Google Fonts (already wired up in `index.html`).

## Design and quality bar

- **Mobile-first.** Check every section at 375px wide before calling it done.
- Accessible: semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1`,
  logical heading order, visible focus states, color contrast at WCAG AA or better,
  and the mobile menu must work with keyboard and screen readers.
- Fast: no heavy animation libraries; respect `prefers-reduced-motion`.
- Make it look specific to this business. Avoid generic stock-template layouts:
  pick a layout, imagery style and typography that suit the brand.

## Honesty rules (important)

- This is a **demo**. Keep the "Concept preview" banner and the `noindex` meta tag
  and `robots.txt` until the client signs and the site goes live.
- **Never invent** reviews, testimonials, awards, prices, staff names, certifications
  or statistics. Use clearly marked placeholders (e.g. `[Customer review here]`) or
  only real, public information the business has published.
- Only use the business's logo or photos if they're publicly available and it's
  clear this is a concept for them; otherwise use neutral placeholder images.

## Contact form

The contact section uses `mailto:` and `tel:` links by default (no backend on
GitHub Pages). If a working form is wanted later, use a hosted form service
(e.g. Formspree or Netlify Forms) and note it in the README.

## Git workflow

- Commit in small, descriptive steps (e.g. "Add services section with 6 cards").
- Push to `main`; GitHub Pages deploys from `main` / root.
- Before pushing, re-check: relative paths, no console errors, mobile layout, banner present.

## Going live (when a client signs)

1. Remove the demo banner (`.demo-banner` in `index.html`).
2. Remove `<meta name="robots" content="noindex, nofollow">` and update `robots.txt`
   to allow crawling, and add a `sitemap.xml`.
3. Replace all placeholders with real, client-approved content.
4. Set the canonical URL, Open Graph tags and favicon for the real domain.
5. Move hosting if desired (Netlify / Vercel / Cloudflare Pages connect to this repo).
