# Google Search Console sitemap automation

This repository contains a GitHub Actions workflow that submits the production sitemap through the official Search Console Sitemaps API.

## Existing Google Cloud setup detected

The Firebase Hosting deployment workflow already references the repository secret `FIREBASE_SERVICE_ACCOUNT_MM_BAZAAR`. The sitemap workflow reuses this existing service-account JSON secret, so a second private key secret should not be necessary if it is a valid service-account key.

The OpenSEO project also reports that Google Search Console is connected for `https://mm-bazaar.web.app/`. That OAuth connection is separate from the GitHub Actions service-account authentication.

## One-time checks in Google

1. In Google Cloud Console, open the Firebase project `mm-bazaar`.
2. Check that **Google Search Console API** is enabled. If not, enable only that API.
3. In the existing Firebase service account's details, identify its service-account email. Do not download or share its private key in chat.
4. In Google Search Console, select the URL-prefix property `https://mm-bazaar.web.app/` and add that service-account email as a user with **Full** permission.
5. The service account must be allowed to use the Search Console API for this property.

## What the workflow does

- Runs when `public/sitemap.xml` changes on `main`, or when manually started from the Actions tab.
- Waits until Firebase Hosting serves the exact sitemap from the commit, preventing submission of an unpublished version.
- Authenticates using the existing `FIREBASE_SERVICE_ACCOUNT_MM_BAZAAR` GitHub secret and the scope `https://www.googleapis.com/auth/webmasters`.
- Calls the official Sitemaps API PUT endpoint for:
  - Property: `https://mm-bazaar.web.app/`
  - Sitemap: `https://mm-bazaar.web.app/sitemap.xml`
- Fails visibly if Google rejects the request. A successful API response confirms submission, not crawling or indexing.

## Cost and safety

The Search Console API has no per-submission fee. Do not enable paid services for this integration.

The workflow never deletes an existing sitemap, never changes product data, and never requests indexing for individual product URLs. The existing `robots.txt` sitemap declaration remains in place as an independent discovery method.

## Manual run

After confirming the one-time Google API and Search Console permission checks above, open **GitHub → Actions → Submit sitemap to Google Search Console → Run workflow**. Review the run log for Google's API response.
