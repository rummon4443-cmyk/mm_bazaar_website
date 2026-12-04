# Product category visual audit

The `audit-product-categories` Supabase Edge Function is deployed with JWT verification enabled.

## Required secret

Before running the audit, add `GEMINI_API_KEY` in:

Supabase Dashboard → Project Settings → Edge Functions → Secrets

Use a Google AI Studio API key. Never place this key in the Android app, website bundle, GitHub source, or chat.

## Run from Admin App

Open Products → “ছবি দিয়ে AI ক্যাটাগরি যাচাই”. Each run processes up to five active, unlocked products. Repeat until the remaining count reaches zero. The function checks the product image and text against the active category list.

A product is auto-assigned only when the image and text category IDs agree and both confidence scores are at least 0.90. Unclear or conflicting results are removed from the incorrect category and sent to the admin review queue. Manually locked categories are never overwritten.

## Image source safety

The function only downloads HTTPS images from the supplier image hosts currently used by the catalog (`resellhat.com` subdomains and `i.ibb.co`), rejects redirects, and limits images to 5 MB.
