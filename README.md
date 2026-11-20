# Jaarmo

React / Vite storefront and admin catalog.

## Development

Use Node.js 22 or newer. Run npm install, then npm run dev.
Run npm run lint, npm test, and npm run build to validate changes.

## Brand files

- Home page background: public/images/hero-bg.png (or hero-bg.jpg / hero-bg.webp).
- Logo: public/images/logo.png (or logo.webp / logo.jpg / logo.jpeg / logo.svg).
- Optional hero illustration: public/images/hero-illustration.png.

Replace these files and rebuild/redeploy. Brand assets are read from files; there is no admin logo override.

## Catalog

Add products with their own details and image uploads or image URLs in Admin > Products.
Add ingredients and packaging in their admin tabs to enable /build.
There are no seeded products, ingredients, packaging, or recipes. Putting an image in a folder does not create a product. The old product manifest has been removed.

Catalog and orders currently use browser localStorage: changes are specific to that browser and origin, and are not a shared backend. Existing saved records are preserved.

## Fonts and languages

Place Persian font files in public/fonts/persian/. Use DanaFaNum-Regular.woff2 and DanaFaNum-Bold.woff2 (optionally Medium and DemiBold), or DanaFaNum-Variable.woff2. WOFF files are also supported. Restart development or rebuild production after adding them. The font applies to Persian and Arabic throughout the storefront and admin. System fonts are used until files are supplied; no external font service is required.

Language support lives in src/language/ and retains Persian, English, and Arabic.

## Language Manager

Admin > Language Manager replaces Brand & Settings. Set the default language, enable Persian/English/Arabic, search interface resource keys, filter missing translations, edit a value and press Save, or reset to the bundled translation. Empty or missing interface values display their resource key. Bundled defaults live in src/language/resources.json.

Product, ingredient, and packaging forms use language tabs. Shared fields (price, image, capacity) are entered once. Localized fields (name, description, etc.) are stored in translations by language code. Each record has a default language; missing catalog fields fall back to that language field by field. A name in the record's default language is required. Disabling a language preserves its translations.

Existing English/Persian catalog records migrate automatically on read, retaining IDs, prices and images. Historical order snapshots remain intact. Order filters are generated from actual orders; manual inquiry choices come from the catalog.

Language settings and translation overrides currently use browser localStorage, like the catalog. They apply to the current browser/origin; this app does not yet provide shared database persistence.
