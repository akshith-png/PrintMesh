# PrintMesh multi-agent handoff

This file is the shared handoff for every AI working on PrintMesh. Read it before changing code. Update the progress log after each completed task, including the commit, files changed, tests, and anything the user must verify. Never remove deferred verification items.

## Repository layout

- `apps/web`: Next.js web application (customer, merchant, owner portals, API routes).
- `apps/web/src/app/api`: server API routes.
- `apps/web/src/lib`: Supabase clients, auth helpers, environment validation.
- `database/migrations` and `supabase/migrations`: ordered SQL migrations.
- `services`: agent/printing services.
- `docs`: setup and operational documentation.

## Important architecture

- Supabase Auth handles owner and merchant sessions.
- `requireOwner()` protects owner APIs using `PRINTMESH_OWNER_EMAILS`.
- Merchant membership is resolved through `merchant_users.merchant_id`.
- Customer store URLs use `merchants.public_id`: `/s/<public_id>`.
- Store images are stored in Supabase Storage bucket `store-images`; `merchants.image_url` stores the object path. Browser rendering uses the same-origin `/api/store-images/[...path]` proxy.
- Print jobs are created through `/api/jobs`, tracked at `/track/[jobId]`, and cancellable while queued through `/api/jobs/[jobId]/cancel`.

## Working rules

1. Make one focused change at a time and stop at a verification checkpoint.
2. Preserve unrelated user changes and untracked instruction files.
3. Use `apply_patch` for edits.
4. Run the narrowest relevant ESLint/typecheck/build check.
5. Commit and push only the focused change.
6. Report exact commit, cause, fix, tests, and required user verification.
7. Owner-panel errors may expose exact database/server messages; customer and merchant-facing errors should remain safe and friendly.
8. Do not cascade-delete print history. Archive stores with related jobs.

## Deferred verification checklist (do not remove)

- `4de36f5`: verify Next.js security upgrade on Vercel.
- `5c71c85`: verify owner store-edit error details.
- `a416fd5`: verify exact owner API/database errors.
- `1dc79a9`: verify Delete store flow.
- Verify availability/printer failure messages.
- Final owner → merchant → customer → print → tracking smoke test.

## Current known notes

- `a4bc3c5` added Archive/Unarchive store controls; these use lifecycle state and preserve history.
- `c42aaf7` replaced broken browser PDF preview with a clear “PDF ready to print” fallback; image previews still render and support B&W filtering.
- Production build passed on Next.js `16.4.6`.
- ESLint has existing image optimization warnings; do not treat them as functional failures.

## Progress log

| Date | AI/commit | Work and verification |
|---|---|---|
| 2026-11-27 | Codex / `a4bc3c5` | Added owner Archive/Unarchive controls; pushed. User reported lifecycle behavior acceptable for beta. |
| 2026-11-27 | Codex / `c42aaf7` | Added graceful PDF preview fallback; focused ESLint passed with existing `<img>` warning. |
| 2026-11-27 | Codex / `503041d` | Exposed exact Supabase delete error in owner panel. |
| 2026-11-27 | Codex / `4de36f5` | Upgraded Next.js security patch; production build and TypeScript passed. |
| 2026-11-29 | Codex / pending | Added customer portrait/landscape selection, orientation-aware image/PDF fallback preview, API validation, and Supabase migration/RPC support. ESLint passed with the existing `<img>` warning; TypeScript passed. User should verify both orientations and that submitted jobs retain the selected orientation; downstream agent print mapping remains next work. |
| 2026-11-29 | Codex / pending | Replaced paper/color/orientation dropdowns with clickable checked choices and added legacy-RPC fallback so submissions still work before migration `012_orientation.sql` is applied. Focused ESLint and TypeScript passed. User should verify controls and submit; run the orientation migration in Supabase to persist orientation. |
| 2026-11-29 | Codex / pending | Improved responsive customer print controls with transparent unselected choices and violet selected states, plus mobile spacing/sizing. Focused ESLint and TypeScript passed. User should verify desktop/mobile appearance and apply migration `012_orientation.sql` in Supabase for stored orientation. |
| 2026-11-29 | Codex / pending | Compacted the customer print mobile layout by roughly 20% with smaller card padding, heading, option controls, and submit button. User should verify phone layout. |
| 2026-11-29 | Codex / pending | Added smooth automatic scroll to the preview after upload plus drag-and-drop file selection and guidance text. Focused ESLint and TypeScript passed with the existing `<img>` warning. User should verify upload auto-scroll and drag/drop; next upload-source work remains. |
| 2026-11-29 | Codex / pending | Added a camera/photo upload source using the device capture picker alongside file selection and drag/drop. Focused ESLint and TypeScript passed with the existing `<img>` warning. User should verify the camera button on a phone; desktop may simply open its file chooser. |

| 2026-12-05 | Antigravity / `ef8578f` | `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/globals.css`: added multi-file customer upload queue with file selection, camera/drag-drop append, preview switching, up/down reorder, remove, and sequential `/api/jobs` submission. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify queuing multiple files, switching preview, reordering, removing, and submitting; next roadmap item is 2 (Preview/page basics). |

| 2026-12-05 | Antigravity / `73f3f94` | `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 2 (Preview/page basics) with lightweight PDF page-count detection, Prev/Next page navigation, All/Custom page-range selection and validation, per-file print settings with "Apply to all files", and live file/page totals. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify PDF page detection/navigation, custom page ranges, per-file settings, and totals; next roadmap item is 3 (Order review). |
| 2026-12-05 | Codex / pending | Adjusted customer preview auto-scroll to align at the lower edge and continue 220px downward so settings and submit controls are easier to reach after upload. Preserve concurrent Antigravity changes; verify upload scroll position. |
| 2026-12-05 | Codex / pending | Increased the post-upload auto-scroll continuation from 220px to 680px for systems using large mouse-wheel line steps. |

| 2026-12-05 | Antigravity / `4ae72cb` | `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 3 (Order review) with a pre-submission review step summarizing queued files, selected pages, copies, paper size, color mode, orientation, duplex, and total pages, plus Edit order and Confirm & submit actions. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify Review order -> Edit order -> Confirm & submit; next roadmap item is 4 (Merchant queue polish). |

| 2026-12-05 | Antigravity / `230f899` | `apps/web/src/app/merchant/page.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 4 (Merchant queue polish) by replacing the jobs table with responsive job cards showing filename, public ID, paper size, copies, color/duplex mode, file size, and tracking link, plus a Station Health banner summarizing online agents and available printers. Focused ESLint (0 errors, 0 warnings) and `tsc --noEmit` passed. User should verify `/merchant` on desktop and mobile; next roadmap item is 5 (Owner operations polish). |

| 2026-12-05 | Antigravity / `b353c2f` | `apps/web/src/app/globals.css`: polished `.choice-button` controls to smooth pill/oval shape (`border-radius: 999px`) with an indigo-to-cyan gradient and soft glow when selected (`aria-pressed="true"`), preserving layout and positions. `tsc --noEmit` passed. User should verify `/s/[merchantId]` button appearance on desktop and mobile; next roadmap item remains 5 (Owner operations polish). |

| 2026-12-05 | Antigravity / `267d7c8` | `apps/web/src/app/admin/page.tsx`, `apps/web/src/app/admin/AdminStoreDirectory.tsx`, `apps/web/src/app/admin/stores/[storeId]/page.tsx`, `apps/web/src/app/admin/stores/[storeId]/StoreStatusForm.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 5 (Owner operations polish) with store search/filter/sort on `/admin`, archive-first deletion guidance and clearer image replacement UI on `/admin/stores/[storeId]`, and collapsible before/after JSON audit details. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify `/admin` search/filter/sort and `/admin/stores/[storeId]` audit details/guidance; next roadmap item is 6 (Pricing/payments). |

| 2026-12-05 | Antigravity / `2e358e2` | `apps/web/src/lib/pricing.ts`, `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 6 (Pricing/payments) with configurable env-based pricing (`NEXT_PUBLIC_CURRENCY_SYMBOL`, `NEXT_PUBLIC_PRICE_BW_A4`, `NEXT_PUBLIC_PRICE_COLOR_A4`, `NEXT_PUBLIC_TAX_PERCENT`), live estimated total in the form, subtotal + GST tax breakdown in Order Review, and a Pay at counter placeholder (online payment disabled as coming soon). Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify pricing/tax math and Order Review display; next roadmap item is 7 (Privacy/retention). |

| 2026-12-05 | Antigravity / `ebae35f` | `supabase/migrations/013_merchant_pricing.sql`, `apps/web/src/lib/pricing.ts`, `apps/web/src/app/api/merchant/pricing/route.ts`, `apps/web/src/app/merchant/MerchantPricingForm.tsx`, `apps/web/src/app/merchant/page.tsx`, `apps/web/src/app/s/[merchantId]/page.tsx`: added editable per-merchant pricing (`bwPerPage`, `colorPerPage`, `a3Multiplier`, `taxPercent`) on `/merchant` and live store-specific pricing lookup on `/s/[merchantId]`, with safe fallback to env defaults until `013_merchant_pricing.sql` is applied in Supabase. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User must run `supabase/migrations/013_merchant_pricing.sql` in Supabase SQL Editor and verify editing rates on `/merchant` updates `/s/[merchantId]`; next roadmap item is 7 (Privacy/retention). |

| 2026-12-05 | Antigravity / `7eb786e` | `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/api/jobs/[jobId]/cancel/route.ts`, `apps/web/src/app/api/jobs/[jobId]/route.ts`, `apps/web/src/app/track/[jobId]/page.tsx`, `apps/web/src/app/globals.css`: implemented roadmap item 7 (Privacy/retention) with a private/temporary storage upload notice on `/s/[merchantId]`, automatic `print-files` Storage object purge on customer cancellation, and live retention/access status on `/track/[jobId]`. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify the upload privacy notice, tracking retention status, and cancelling a queued job within 14s; next roadmap item is 8 (PWA/mobile kiosk). |

| 2026-12-05 | Antigravity / `3484234` | `apps/web/src/app/manifest.ts`, `apps/web/src/app/icon.svg`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/InstallAppBanner.tsx`, `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/api/jobs/[jobId]/route.ts`, `apps/web/src/app/api/jobs/[jobId]/cancel/route.ts`, `apps/web/src/app/globals.css`: simplified privacy/deletion copy ("deleted automatically" instead of "purged") and implemented roadmap item 8 (PWA/mobile kiosk) with web app manifest, SVG icon, viewport/Apple web-app metadata, `beforeinstallprompt` install banner on `/s/[merchantId]`, `touch-action: manipulation`, safe-area padding, and 44px mobile touch targets. Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify plain-language privacy copy, mobile touch targets, and PWA install prompt; next roadmap item is 9 (AI Print Assistant - later, separate service). |

| 2026-12-05 | Antigravity / `be60a52` | `apps/web/src/app/s/[merchantId]/page.tsx`, `apps/web/src/app/api/jobs/[jobId]/route.ts`: updated upload and tracking privacy copy to "File privacy" ("Your files are private to this print shop, never shared, and automatically deleted after printing or cancellation."). Focused ESLint (0 errors, existing `<img>` warning) and `tsc --noEmit` passed. User should verify `/s/[merchantId]` and `/track/[jobId]` copy; remaining roadmap item is 9 (AI Print Assistant - later, separate service). |

## Required handoff entry format

Append a row to the progress log:

`YYYY-MM-DD | AI/name + commit | changed files/behavior; tests; user verification needed; remaining work`

## Post-beta product roadmap (planned; do not implement until beta sign-off)

The next major phase improves PrintMesh's customer and merchant experience while preserving the current working beta. Use original PrintMesh branding, copy, colors, icons, and layout decisions; do not clone Svindo's exact visual design, text, assets, or interaction styling.

### Reference capabilities observed in the Svindo demo

- Guided kiosk-style upload flow.
- Camera scan, gallery/photo upload, PDF documents, and general file picker.
- Quick uniform settings or per-file settings.
- Paper-size selection with unavailable options explained.
- Page preview, page navigation, and custom page selection.
- Copies controls with clear document/page totals.
- B&W/color and single/double-sided controls.
- Order summary before submission.
- Pricing breakdown, tax/GST details, and total payable.
- Online payment and pay-at-counter choices.
- Optional customer name/mobile capture.
- Sample/demo document for testing.
- PWA/install prompt and mobile-first kiosk presentation.
- Privacy messaging and automatic temporary-file cleanup.
- Customer orders/history surface.

### PrintMesh capabilities to preserve

- Owner portal: authenticated store management, store images, lifecycle, archive/unarchive, delete where safe, audit history.
- Merchant portal: dashboard, availability toggle, password change, logout, printer discovery/selection, QR/customer link.
- Customer portal: store directory, store images, file upload, preview, B&W/color, paper size, copies, duplex, print submission.
- Tracking: live status, timeline, five-second/14-second cancellation window, cancellation status.
- Supabase Auth, Storage, database migrations, same-origin image proxy, and Windows agent integration.

### Revised implementation order (simple pre-beta features first)

The user has authorized implementing non-AI Svindo-style basics before public beta. Keep the current working flows intact and deliver one checkpoint at a time.

0. **Orientation and sheet-aware preview:** portrait/landscape control, preview layout, selected paper size and orientation carried into the job record and downstream settings.
1. **Customer upload sources:** guided file-source choices, drag/drop, queue/remove/reorder while preserving the existing file input fallback.
2. **Preview/page basics:** reliable PDF/image preview, page navigation, page selection, per-file settings, and clear totals.
3. **Order review:** summary of files, pages, copies, paper, color, duplex, orientation, and confirmation before submission.
4. **Merchant queue polish:** clearer job cards, details, printer/agent health, and responsive layout.
5. **Owner operations polish:** search/filter/sort stores, archive-first deletion guidance, audit details, image management.
6. **Pricing/payments:** configurable pricing, tax display, counter-payment placeholder, provider integration later.
7. **Privacy/retention:** upload notice, temporary-file lifecycle, purge status, and access controls.
8. **PWA/mobile kiosk:** installable flow, camera/mobile improvements, accessibility/touch review.
9. **AI Print Assistant (later):** clarity/crop/rotation/contrast/blank-page analysis with corrected preview and safe fallback.

### Original post-beta priority reference

1. **Customer flow foundation:** guided upload stepper, file-type cards, drag/drop, camera/gallery/file-source choices, document queue, remove/reorder files.
2. **Preview and page controls:** reliable PDF/image page previews, page navigation, page ranges/custom selection, per-file settings, clear totals.
3. **Order review:** final summary of files, pages, copies, paper, color, duplex, estimated turnaround, and confirmation before submission.
4. **Merchant operations polish:** improved dashboard hierarchy, job queue cards, job detail actions, printer/agent health, clearer availability state, responsive mobile layout.
5. **Owner operations polish:** dashboard metrics, search/filter/sort stores, archive-first deletion guidance, audit detail drawer, image management.
6. **Payments and pricing:** configurable owner pricing, tax display, pay-at-counter placeholder, payment provider integration only after legal/operational review.
7. **Privacy and retention:** explicit upload notice, temporary-file lifecycle, purge status, download/access controls, retention configuration.
8. **PWA/mobile kiosk:** installable customer experience, offline-safe shell, mobile camera flow, accessibility and touch-target review.
9. **AI Print Assistant (later, separate service):** clarity/crop/rotation/contrast/blank-page analysis, corrected preview, accept/reject corrections, safe fallback to original file.

Each item must be implemented as a separate checkpoint, tested, committed, pushed, and added to this roadmap's progress log before starting the next item.

## Complete operating handoff

### Before touching code

1. Read this file completely, then inspect `git status --short`.
2. Preserve untracked `apps/web/AGENTS.md` and `apps/web/CLAUDE.md` unless the user explicitly asks otherwise.
3. Work on one checkpoint only. Do not investigate unrelated code or run the entire suite repeatedly.
4. Make the smallest safe change, run focused ESLint/TypeScript checks, commit, push, and stop for user verification.
5. Update this file after every completed checkpoint with files, behavior, tests, commit, verification request, and remaining work.

### Route and data map

- `/`: public landing page.
- `/customer`: public store directory; reads active merchants and renders image proxy URLs.
- `/s/[merchantId]`: customer upload/settings/submission page. `merchantId` is normally `merchants.public_id`; `/api/jobs` canonicalizes it to the UUID.
- `/track/[jobId]`: customer tracking page; queued cancellation is handled by `/api/jobs/[jobId]/cancel`.
- `/merchant/login`, `/merchant`: merchant auth/dashboard, availability, jobs, printers, QR link, password/logout.
- `/owner/login`, `/owner`, `/admin/stores`, `/admin/stores/[storeId]`: owner authentication and store administration.
- `/api/jobs`: validates upload/settings, stores print file, calls `create_customer_print_job`, returns tracking ID.
- `/api/store-images/[...path]`: same-origin proxy for Supabase Storage images.
- Supabase tables: `merchants`, `merchant_users`, `print_jobs`, `print_files`, `print_job_events`, `printers`, `owner_audit_logs`.
- Supabase Storage buckets: `store-images` for merchant images and `print-files` for customer documents.
- Windows agent: claims jobs, selects a registered printer, prints locally, and reports status; real hardware is not required for web-flow verification.

### Environment and deployment

Required web environment values include Supabase URL/key, `NEXT_PUBLIC_SITE_URL`, and `PRINTMESH_OWNER_EMAILS`. Vercel builds `apps/web`; Supabase SQL migrations are not automatically applied by a Git push. When a migration is required, run only its SQL contents in the Supabase SQL Editor and confirm success before relying on the new schema/RPC.

### Known caveats and safety rules

- `012_orientation.sql` adds `print_jobs.orientation` and the orientation-aware RPC. Until applied in Supabase, `/api/jobs` has a legacy RPC fallback so printing can work, but orientation is not persisted.
- `013_merchant_pricing.sql` adds `merchants.pricing` (`jsonb`) for per-merchant rates (`bwPerPage`, `colorPerPage`, `a3Multiplier`, `taxPercent`). Until applied in Supabase, `/api/merchant/pricing` and `/s/[merchantId]` fall back to default env rates; saving on `/merchant` prompts to run `013_merchant_pricing.sql`.
- Beta payment model (user decision): keep **Pay at counter** + **Online payment (Soon)** UI; for beta, shopkeepers collect payment directly after printing, and payment gateway integration is deferred to a post-beta build.
- Browser PDF preview is intentionally a clear “PDF ready to print” fallback; image previews support B&W filtering. Do not promise browser PDF rendering until a reliable renderer is added.
- Owner panels may show exact database/server errors for debugging; customer and merchant errors must remain safe and understandable.
- Do not hard-delete stores with print history. Archive/unarchive is the safe lifecycle behavior; foreign-key errors such as `print_jobs_merchant_id_fkey` are expected protection.
- Keep the 24-hour browser auth session window and the 14-second print cancellation window unless the user explicitly changes them.
- Existing ESLint `<img>` optimization warnings are non-blocking unless behavior is affected.

### Verification still required

The user has deferred these checks and they must remain visible until explicitly confirmed: security-upgrade deployment (`4de36f5`), owner exact-error behavior (`5c71c85`, `a416fd5`), delete/archive flow (`1dc79a9`), availability/printer failure messaging, orientation migration plus stored orientation, camera upload on a phone, auto-scroll/drag-drop, and the final owner → merchant → customer → print → tracking smoke test.

## Reusable prompt for the next AI

> You are working on the PrintMesh repository. Before doing anything, read `AGENTS.md` completely and inspect `git status --short`. Treat it as the authoritative shared handoff. Identify the single current checkpoint and do not start later roadmap work until the user verifies the current one. Preserve unrelated changes and the untracked instruction files. Make the smallest implementation, run focused tests, commit and push only that change, then update `AGENTS.md` with the exact files, cause, fix, tests, commit, verification steps, and remaining work. Never loop on investigation, never rewrite unrelated features, and never remove deferred verification items. For database changes, clearly tell the user which SQL migration must be run manually in Supabase. For owner-only diagnostics, exact server/database errors are allowed; keep public customer/merchant errors safe. Stop after the checkpoint and report the result.

## Documentation checkpoint

This handoff was consolidated on 2026-12-04. Future AIs must append to the progress log rather than replacing historical entries or roadmap decisions.

