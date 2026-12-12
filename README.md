# Malik-Nexus-Exports

Static editorial B2B website for **Malik Nexus Exports SMC Pvt Ltd** (Karachi, Pakistan), built with Astro and TypeScript (`output: 'static'`).

## Local Development

```bash
npm install
npm run dev
```

To build locally:

```bash
npm run build
```

## Environment Variables

| Variable | Description |
| --- | --- |
| `PUBLIC_SHOW_DRAFTS` | Set to `true` for staging previews showing draft operational claims; unset or `false` for public production builds. |

## Vercel Deployment (Static)

- **Framework Preset:** `Astro`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `npm install`

Leave `PUBLIC_SHOW_DRAFTS` unset (or set to `false`) in Production environment variables on Vercel.
