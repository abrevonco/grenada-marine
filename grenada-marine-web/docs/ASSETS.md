# Image & asset register

All photographs are referenced through `content/images.ts`; replace an image there
and every page updates. Files live in `public/images/yard/` (WebP, ≤2400 px,
re-encoded from the originals) and are served through `next/image`.

| Key | File | Original on grenadamarine.com | Notes |
|---|---|---|---|
| `yardAerial` | yard-aerial.webp | 2024/01/287358_10150289051077408_310545517_o.jpg | Signature image. Facebook-origin export. |
| `travelift` | travelift-haul-out.webp | 2024/01/18768525-…-o-65b189f4d67bb.webp | **Watermark "© Samira Sab…"** (truncated in source). Credit shown on site; full name and permission to confirm. |
| `storageSquall` | storage-yard-squall.webp | 2024/01/395180520-…-scaled.webp | |
| `dockSailboat` | sailboat-alongside-dock.webp | 2024/01/23916755-…-o-65b189f9a4e82.webp | |
| `marinaDock` | marina-dock.webp | 2024/01/352398168-…-65b172dbc80d3.webp | |
| `waterfront` | waterfront-panorama.webp | 2024/01/400088715-…-scaled.webp | |
| `catamaran` | catamaran-alongside.webp | 2024/01/314970677_….jpg | Only 1028 px wide. |
| `pressureWash` | hull-pressure-wash.webp | 2024/01/333382842_….jpg | Only 960 px wide — replace with higher resolution. |
| `harbourApproach` | harbour-approach.webp | 2024/08/view-from-water-2024-07-16-….webp | Small "L" mark bottom-right (likely camera/app). |
| `jasonAndLaura` | jason-and-laura.webp | 2024/01/laura-and-jason-65b01771d90ec.webp | 546 px wide; used small. |
| Logo mark | public/brand/logo-mark.png | 2024/12/logo_only.png | Recoloured via CSS mask. **Need official vector logo/wordmark**; the wordmark is currently set in Manrope. The original is lime-green/blue — the monochrome rendition is a design proposal to approve. |

Documents: `public/documents/grenada-marine-rate-sheet-2025.pdf`,
`public/documents/grenada-marine-terms-of-service.pdf` (copies of the published PDFs).

## Rights

These images were published by Grenada Marine on its own website, and most appear
to originate from its Facebook page. Re-use assumes the business holds the rights.
**Please confirm**, in particular for the watermarked haul-out photograph.

Not used: Unsplash stock images and theme demo images found in the old media
library; tiles with baked-in text badges; low-resolution duplicates.
No AI-generated imagery is used anywhere.

## Photography still needed

The site is designed so these can drop in via `content/images.ts`:

- Workshops (mechanical, glass, paint shed, metal shop, joinery) — service pages
  03, 04 and 07 currently use typographic heroes because no photo exists
- Laura's restaurant and the beach
- The team / yard crew at work (with consent)
- Equipment close-ups (Travelift, stacker, Hostar, cradles, tie-downs)
- Hurricane-season tie-down detail
- Higher-resolution originals of `pressureWash` and `catamaran`
- Instagram (@grenada_marine) could not be accessed without login — worth reviewing
