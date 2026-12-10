# Jaarmo

React / Vite storefront and admin catalog.

## Development

Use Node.js 22 or newer. Run npm ci and npm ci --prefix server, configure the backend connections below, then run `npm run start:auth` and `npm run dev` in separate development terminals. The production Docker deployment runs the API and built storefront together in one Jaarmo container.
Run npm run lint, npm test, and npm run build to validate changes.

## Admin authentication

Admin login is verified by the Node.js API against PostgreSQL. Passwords are salted and hashed with scrypt. Opaque session token hashes and rate limits are stored in Redis under the Jaarmo namespace; session cookies are HttpOnly. Credential changes increment the account version so all other sessions become invalid. No admin credentials belong in Vite variables or the browser bundle.

Copy `.env.example` to `.env.production`, configure PostgreSQL, Redis and MinIO connections and initial `ADMIN_USERNAME` / `ADMIN_PASSWORD`, then run `docker compose --env-file .env.production up -d --build`. Bootstrap credentials only initialize an empty database. The `auth-data` volume is mounted read-only at `/legacy` solely to migrate the previous SQLite account hash, preserving any changed password. PostgreSQL is authoritative after migration; SQLite is no longer written.

After signing in, use **Account credentials** in the Admin header to change the username and password. Enter the current password and a new password of at least 12 characters. Changes take effect immediately, invalidate other sessions, and survive container restarts. Editing bootstrap environment variables does not overwrite an existing account.

For local development, supply the backend environment variables (for example, `node --env-file=.env.production server/index.mjs`) and use `COOKIE_SECURE=false`. Vite proxies `/api` to port 3001. The production container serves both the built storefront and API on port 3001; Traefik routes to that single container. The compose file expects existing, reachable PostgreSQL, Redis and MinIO services and a pre-created private bucket.

Application logs are JSON lines. Each request logs its ID, method, path (without query parameters), status and duration; failures add a safe error code and, for provider calls, provider, stage, upstream HTTP status/code or network cause. No request bodies, payment details, credentials, authorization headers or tokens are logged. Match an API response's `X-Request-Id` (also included in server error JSON) with `docker logs -f jaarmo` to investigate it. For example, a Digipay OAuth rejection is logged as provider `digipay`, stage `oauth_token`, with the upstream status.

## Shared storage

PostgreSQL stores the admin account, catalog collections, categories, recipes, language settings, translation overrides, inquiries and orders. Catalog writes use revisions to reject stale edits. Customer records are only readable/deletable with a valid admin session; the public submission endpoint validates inputs and calculates custom jar prices from the server catalog. Catalog and language snapshots refresh across browsers every 15 seconds.

### Orders and inquiries

In the VPS database `jaarmo`, the `public` schema contains:

| Table | Stored fields |
| --- | --- |
| `orders` | Customer name/phone/email, address, status, currency, total amount/weight, order type, notes and timestamps |
| `order_items` | Order foreign key, product/packaging references, name/size snapshots, quantity, unit price, packaging/ingredient amounts and line total |
| `order_item_ingredients` | Line-item foreign key, ingredient name/reference snapshots, grams, price per gram and line amount |
| `inquiries` | Contact requests, customer details, inquiry type, status, notes and timestamps |
| `submission_references` | Shared unique receipt IDs, record kind/source and retry fingerprints; no customer payload |
| `schema_migrations` | Applied schema versions |

Money uses `NUMERIC(20,4)`, while ingredient weights and per-gram prices support six decimal places. Server pricing uses decimal arithmetic and rounds ingredient line amounts to four places before summing. API `totalAmount` and item monetary amounts are decimal strings; the existing Admin UI also receives the compatible numeric `totalPrice`. Currency is explicit (`IRR` for new storefront orders). JSONB on an order only holds optional customization such as its label. Catalog collections and language settings remain separate versioned documents.

Foreign keys link orders, line items and ingredients. Deleting a receipt cascades to its child rows. Unique constraints prevent duplicate positions/receipt IDs; check constraints reject negative amounts and invalid statuses. Deferred database checks enforce that a newly calculated order's total, line totals, weights and ingredient amounts agree at transaction commit. Historical snapshots are marked `historical`; unknown old component prices remain null rather than being inferred from today's catalog. Status/date and customer-phone indexes support Admin lookups.

`POST /api/orders` and `POST /api/inquiries` create the respective records. Their GET and DELETE endpoints require an admin session. The old `/api/leads` route remains a compatibility adapter for cached clients, but reads/writes only the relational tables. Browser imports use the same transactional persistence path. A failed item/ingredient write rolls back the entire order, and repeated identical receipt IDs return the existing receipt rather than creating duplicate orders.

Startup applies versioned SQL in `server/migrations/` under a transaction and migration lock. `001_relational_orders` converts existing `jaarmo_leads` rows and renames the source to `jaarmo_leads_legacy` as an archive. IDs, timestamps and historical prices are retained (old floating-point artifacts are quantized to the declared decimal precision); the original payload is retained in the archive. The migration marker prevents repeated conversion or resurrection of deleted records. A migration failure rolls back both schema and data changes. Take a PostgreSQL dump before applying a deployment with a new migration.

To inspect orders directly:

```sql
SELECT id, customer_name, customer_phone, status, currency, total_amount, created_at
FROM public.orders
ORDER BY created_at DESC;

SELECT * FROM public.order_items WHERE order_id = 'ORDER_ID';
SELECT * FROM public.inquiries ORDER BY created_at DESC;
```

MinIO stores uploaded images in a private dedicated bucket. Uploads require an admin session and are limited to PNG, JPEG, WebP and GIF with matching file signatures (5 MB maximum). Public product image URLs use /api/images/:key; the API reads the object using bucket-scoped credentials. Existing external image URLs and static brand assets remain supported. Uploaded images no longer live as base64 strings in browser storage.

The only ongoing browser-local setting is the visitor's selected language. After signing in on a browser with old records, click **Import browser records** to merge them into PostgreSQL and move embedded images into MinIO. Imports preserve existing shared records and retain the original local data as a backup. They are idempotent per browser; historic order prices are preserved. Records in other browsers must be imported from those browsers.

On the existing VPS, deploy/docker-compose.vps.yml is installed at /root/jaarmo.ir/docker-compose.yml. It runs one Jaarmo container and reuses the existing Traefik network and PostgreSQL/Redis/MinIO containers. The provisioning script creates a dedicated database owner and private bucket/account without reconfiguring those shared services. Back up the Jaarmo PostgreSQL database, MinIO bucket, and protected runtime env file together. Redis sessions are disposable; losing them signs users out but does not lose business data.

Integration tests run in random temporary PostgreSQL schemas and Redis namespaces and clean up their own MinIO objects. Run them from the API image with the VPS connection env and network: node --test server/tests/integration.test.mjs. They cover real PostgreSQL writes and conflicts, SQLite account migration, Redis sessions and revocation, MinIO upload/retrieval, browser import, persistence, and server-side prices.

## Brand files

- Home page background: upload from Admin > Appearance (`/admin/appearance`). Images are saved in MinIO and the setting is shared in PostgreSQL; no rebuild is needed. Reset uses public/images/hero-bg.png (or hero-bg.jpg / hero-bg.webp).
- Logo: public/images/logo.png (or logo.webp / logo.jpg / logo.jpeg / logo.svg).
- Optional hero illustration: public/images/hero-illustration.png.

Logo and illustration changes still use files and require rebuild/redeploy.

## Catalog

Add products with their own details, comma-separated tags, a primary image and up to 12 extra gallery images in Admin > Products. Product tags and gallery images appear on `/build`; customers can browse those images before checkout. During ready-made product checkout, customers can add a custom label inscription and optionally upload label artwork. Custom label artwork is stored privately and appears in the Admin order view.
Add ingredients at `/admin/nuts` and packaging at `/admin/jars` to enable `/build`. Admin tabs have direct routes: `/admin/orders`, `/admin/products`, `/admin/nuts`, `/admin/jars`, `/admin/leads`, `/admin/languages`, and `/admin/appearance`. Back/forward and refresh retain the selected tab. Catalog snapshots refresh every 15 seconds and when returning to the browser.
There are no seeded products, ingredients, packaging, or recipes. Putting an image in a folder does not create a product. The old product manifest has been removed.

Catalog and orders are shared through PostgreSQL. Existing browser records can be imported from Admin without deleting the local backup.

## Fonts and languages

Place Persian font files in public/fonts/persian/. Use DanaFaNum-Regular.woff2 and DanaFaNum-Bold.woff2 (optionally Medium and DemiBold), or DanaFaNum-Variable.woff2. WOFF files are also supported. Restart development or rebuild production after adding them. The font applies to Persian and Arabic throughout the storefront and admin. System fonts are used until files are supplied; no external font service is required.

Language support lives in src/language/ and retains Persian, English, and Arabic.

## Language Manager

Admin > Language Manager replaces Brand & Settings. Set the default language, enable Persian/English/Arabic, search interface resource keys, filter missing translations, edit a value and press Save, or reset to the bundled translation. Empty or missing interface values display their resource key. Bundled defaults live in src/language/resources.json.

Product, ingredient, and packaging forms use language tabs. Shared fields (price, image, capacity) are entered once. Localized fields (name, description, etc.) are stored in translations by language code. Each record has a default language; missing catalog fields fall back to that language field by field. A name in the record's default language is required. Disabling a language preserves its translations.

Existing English/Persian catalog records migrate automatically on read, retaining IDs, prices and images. Historical order snapshots remain intact. Order filters are generated from actual orders; manual inquiry choices come from the catalog.

Language settings and translation overrides are shared through PostgreSQL; the selected viewing language remains a personal browser preference.

## Showroom purchases

The showroom displays product images and localized ingredients without prices. `/build` lists the same admin-managed products for direct purchase, alongside the custom mix builder. A product must have a positive price to enable its purchase button. Showroom orders use the current server catalog price and retain their product reference and price snapshot. Their `catalog` pricing source distinguishes a fixed product price from calculated ingredient/packaging totals; component weights and prices are not invented. Migration `002_catalog_orders` adds this pricing source and verifies order/item totals.

Social media profiles are managed at Admin > Appearance > Social media links. Supply full HTTPS URLs; blank fields hide the respective footer icon. The builder opens with Products, including the Jaarmo Mix card. Packaging and ingredients appear only after selecting Mix.

## Customer accounts and payment accounting

Customer access is at `/account`. Orders now require SMS-verified customer sessions and are linked to customer IDs, rather than trusting a phone number submitted in a form. Existing orders remain available to Admin; they are not automatically disclosed to new accounts based only on matching a historical, unverified phone field.

Admin opens at `/admin/dashboard` with routes for Customers, Payments & receipts, Orders and Settings. Configure SMS.ir and payment methods at `/admin/settings`. The login template defaults to `156966` with placeholder `OTP`. Credentials are write-only in the UI: leave a secret field blank to retain its saved value. Enable each provider only after completing its configuration. The Settings page shows which methods are ready. Payment methods are initially disabled; customer SMS login needs an active SMS.ir key.

`COMMERCE_ENCRYPTION_KEY` must be a persistent, random 32-byte key encoded as 64 hex characters (generate with `openssl rand -hex 32`). Store it only in the protected backend runtime environment and back it up with PostgreSQL and MinIO. It encrypts credentials and in-flight payment credential snapshots with AES-256-GCM and keys OTP hashes. Do not rotate or lose it without re-encrypting saved settings/payment snapshots. Provider credentials, sessions, OTP challenges and receipt keys are excluded from `/api/state`.

Catalog prices are **toman (IRT)** by default. New orders retain their currency and payments snapshot the exact rial amount once. Historic orders retain their existing currency; they are not automatically reinterpreted. Fixed product prices and custom ingredient pricing continue to come from the server catalog. Payment status is independent of fulfillment status. Collected revenue includes only verified gateway payments and approved card transfers. The payment ledger can be exported as CSV from Admin (latest 500 records in the selected status view).

Card transfers show the configured bank/card/holder and amount. Customers upload PNG, JPEG or WebP receipts up to 5 MB. Receipt objects use a private `receipts/` prefix and are served only to the owning customer or an authenticated admin, with no-store caching. A receipt submission changes the payment to `review`; only Admin approval changes it to `paid`. Rejection requires a note, is retained in history, and allows a fresh payment attempt. Decisions are atomic and audited. Orders with payment history cannot be deleted through the legacy deletion endpoint because the payment records retain their order reference.

Zarinpal uses its request/verify API, configured live or sandbox. Callback URL: `https://jaarmo.ir/api/payments/callback/zarinpal` (the server adds the payment ID and a random callback token). Codes 100 and 101 are verified success; the browser's callback alone never marks payment complete.

Digipay uses the official UPG flow with consumable basket items, purchase type 11 for the ticket, and Credit/BNPL callback types 5/13 for verification. Credentials required: username, password, client ID and client secret. Callback URL: `https://jaarmo.ir/api/payments/callback/digipay` (server adds transaction parameters). Verification checks provider ID, amount and tracking code against the saved attempt. Marking a paid Digipay order Delivered sends the provider's delivery confirmation. Refund/cancellation of a paid order is deliberately not automated; reconcile with the provider before changing a paid order. This release does not implement a general ledger, tax filings or automated refunds.

An online payment remains pending during a verification outage and can be rechecked by its owner or Admin. Every payment attempt, verification, receipt submission and review has an audit event. There is at most one successful payment per order. Never test real charging or refund flows using production customers; finish provider acceptance tests using merchant-approved test accounts before enabling live methods.

Provider references:
- SMS.ir SDK: https://github.com/IPeCompany/SmsPanelV2.nodejs
- Zarinpal: https://www.zarinpal.com/docs/paymentGateway/connectToGateway
- Digipay UPG: https://www.mydigipay.com/developers/docs/upg/

## Customer account design and saved addresses

The customer area uses the storefront's logo, local fonts, cream/forest/sage palette and rounded controls. `/account` shows the overview; `/account/orders`, `/account/payments` and `/account/addresses` are independently addressable sections. Orders show delivery progress, address snapshots and tracking information. Payment history and receipt review states are separate from delivery states.

Migration `004_customer_addresses` adds customer-owned delivery addresses (recipient, mobile, province/city, full street address, building/unit and 10-digit postal code). Customers can add, edit, remove, and select a default address. Writes lock the customer row to serialize default-address changes; a unique partial index permits one default. Revision checks reject stale edits and deletions. Removing a default promotes another saved address. The address book supports up to 20 addresses per customer and is never included in the public catalog snapshot.

Both fixed-product and custom-mix checkout can select a saved address; an empty delivery field starts with the default address. Returning from address management refreshes the selector. Orders retain their own delivery-address text snapshot, so later address-book edits or deletion do not change an existing shipment.

Checkout uses one shared address → delivery → payment flow for products and custom mixes. New customer orders require an owned saved-address ID and revision; the API snapshots the recipient/address, assigns courier for Tehran city and post for other cities, and records shipping as payable on delivery with no freight charge in gateway totals. The order is created only when the customer chooses a method and continues payment. Existing orders retain their original delivery snapshots.

Customer photos: `/gallery` displays admin-curated photos in alternating continuous marquee rows. `/admin/gallery` supports multiple image uploads, captions, reordering and removal. Gallery metadata uses the revisioned `gallery` shared document and existing private-bucket image upload/delivery; no rebuild is needed for photo changes. The page supports pause and prefers-reduced-motion.

Gallery layout is configured at `/admin/gallery` (1–10 rows, default five). The public page begins directly with photos. Each visit generates a stable random seed for responsive rows with varied image counts, widths, row heights, speeds and starting offsets; polling keeps the same arrangement. Photos may appear in multiple rows; neighbors and loop seams avoid identical photos where possible.

Public headers use mobile hamburger navigation. Language selection lives in footers on the storefront, customer pages, builder and gallery. Ready-made products and Mix use a native horizontal snap carousel on mobile; tablet and desktop retain the product grid.

On mobile below 640px, selecting Mix opens a four-step builder: packaging, ingredients in 10g controls, optional free label, and editable review. A fixed progress header and total/continue footer surround the scrollable active step. The builder preserves selections when moving back, blocks empty/over-capacity checkout, and hands off to the existing authenticated address/payment flow. Desktop uses the full builder.
