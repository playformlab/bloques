# Bloques — Pattern Block Studio

A minimal, calm printable web studio for creating bilingual (English & Spanish) pattern block illustrations for young children.

## Features
- **Custom tile colours:** Match any wooden or plastic pattern block brand (defaults to the 155-piece set: red hexagon, yellow trapezoid, orange triangle, green wide rhombus, turquoise thin rhombus, purple square) with brand presets and optional piece-count box limits.
- **89 single-rating illustrations (`★1`–`★5`):** Animals, Vehicles, Plants, Foods, Under the Sea, Sky, Beach, Mountain, Home & Shapes, **ABC** (`A–Z`, `Ñ`, lowercase `h`), and **Numbers** (`0–10`).
- **Browse & curate:** Favourites filter, Previous/Next browsing (`←`/`→`), Difficulty filter (`1–5`), inline Category/Word/Rating editor, and Remove/Restore (persisted locally in `localStorage`).
- **True 1:1 printable exports:** Vector PDF (exact mm scale, Spanish accents supported), 300-DPI PNG, direct Print, optional 1:1 `25 mm` calibration bar, Colour / Outlines / Silhouette styles, and magnetic drag-and-snap tile editing.
- **Hybrid AI creation:** Works 100% offline, plus optional BYOK AI API (Gemini / OpenAI / Claude) and a no-API Copy-Paste AI Bridge.

## Run Locally
```bash
npm install
npm run dev
```

## Build & Deploy to GitHub Pages
```bash
npm run build         # Standard bundle in dist/
npm run build:single  # Single offline HTML file in dist-single/index.html
```
Push to the `main` branch and enable **Settings → Pages → Source: GitHub Actions** to publish automatically using `.github/workflows/deploy.yml`.
