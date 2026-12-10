# Local SEO PDF print maps

The client PDF report (`/seo/report?printing=true`) shows each Local SEO keyword's first and latest scan. A scan with a stored `print_map` (a Stadia Maps image in Firebase Storage, made by the backend's `seo_local/print_map_image.py`) shows its dots on that map. A keyword shows maps only when every scan it prints has one; otherwise it keeps the plain grid. One credit line, "Map © Stadia Maps © OpenMapTiles © OpenStreetMap contributors", sits under the legend when any map shows.

## Sub-features

- `on-map`: a keyword whose scans all have `print_map` draws an SVG `<image>` per scan, with the dots placed by `mapLayout`.
- `plain`: a keyword without `print_map` keeps the plain grid.
- `credit`: the credit line shows once, only when a map shows.

## How to get to it (user POV)

The agency turns on the Local SEO report and exports the PDF report; the report email attaches the same PDF.

## Seed and drive

- Seed: `seeds/local-seo-print-maps.py <backend checkout>`. Runs the local-ai-answers seed, picks the scans the PDF shows with the backend's own `report_scans`, and stores `print_map` on all but "panel upgrade".
- Recipe: `recipes/local-seo-print-maps.cjs`. Firebase Storage is a production host, so the recipe serves each `print_map` URL with a Stadia static image of the same view (free from localhost, no key).
- Needs: no vendor. The backend makes no Stadia call in this drive.

## Known gaps

- `perfExportReady` stays false on the emulator because the SEO Performance data is not seeded, so the drive cannot show that the print dialog waits for the map images.
