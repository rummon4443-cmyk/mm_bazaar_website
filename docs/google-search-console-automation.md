# Google Search Console sitemap automation

This repository contains a GitHub Actions workflow that submits the production sitemap through the official Search Console Sitemaps API.

## One-time Google setup

1. In Google Cloud Console, select or create a project.
2. Enable **Google Search Console API** for that project.
3. Create a service account and create a JSON key for it.
4. Open Google Search Console and select the URL-prefix property:
   `https://mm-bazaar.web.app/`
5. Add the service-account email as a user with **Full** permission (or Owner if required by the account's policy). The API identity must have access to this exact property.
6. In GitHub, open this repository's **Settings → Secrets and variables → Actions → New repository secret**.
7. Create the secret named exactly `GSC_SERVICE_ACCOUNT_JSON` and paste the complete service-account JSON key as its value. Never commit the key or send it in chat.

## What the workflow does

- Runs when `public/sitemap.xml` changes on `main`, or when manually started from the Actions tab.
- Waits until Firebase Hosting serves the exact sitemap from the commit, preventing submission of an unpublished version.
- Authenticates with the least relevant Search Console API scope, `https://www.googleapis.com/auth/webmasters`.
- Calls the official Sitemaps API PUT endpoint for:
  - Property: `https://mm-bazaar.web.app/`
  - Sitemap: `https://mm-bazaar.web.app/sitemap.xml`
- Fails visibly if Google rejects the request. A successful API response confirms submission, not crawling or indexing.

## Cost and safety

The Search Console API has no per-submission fee. Google Cloud may ask for billing details for unrelated products, but this workflow uses the Search Console API only. Do not enable paid services for this integration.

The workflow never deletes an existing sitemap, never changes product data, and never requests indexing for individual product URLs. The existing `robots.txt` sitemap declaration remains in place as an independent discovery method.

## Manual run

After adding the secret, open **GitHub → Actions → Submit sitemap to Google Search Console → Run workflow**. A missing secret is reported as a setup notice and the API call is skipped.
