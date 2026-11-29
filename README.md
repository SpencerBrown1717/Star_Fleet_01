# Starports

The starports.ai site: one page, built with Astro and the shared Katmai / BoxBox design system.

```
npm install
npm run dev      # local dev
npm run build    # static build into dist/
npm run check    # no-browser checks: every word of the first site, links, house rules, CSP
npm run preview  # serve dist/ with vercel.json headers
npm test         # Playwright smoke tests (desktop, phone, reduced motion)
```

- Copy lives in `src/content/home.ts`. `legacy/index.html` is the first site, kept so `npm run check` can prove no words were dropped. It is not deployed.
- Design tokens are in `src/styles/tokens.css`. Glacier is reserved for the path to orbit; amber for labels; the iris gradient only on primary buttons.
- 3D: `src/scripts/globe.ts` (hero globe) and `src/scripts/diorama.ts` (the scroll scene), both on a small line renderer in `src/scripts/engine3d.ts`. No libraries. With reduced motion or no script, the page shows still cards and drawings instead.
- `vercel.json` holds a strict Content-Security-Policy. If you change the inline motion script in `src/layouts/Base.astro`, `npm run check` prints the new hash to add.
- House rules: no em dashes, American spelling, LOIs referenced generically, contact@starports.ai.
