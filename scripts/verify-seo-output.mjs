import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('dist');
const SITE = 'https://mm-bazaar.web.app';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function read(relativePath) {
  const file = path.join(OUT, relativePath);
  assert(fs.existsSync(file), 'Missing build output: ' + relativePath);
  return fs.readFileSync(file, 'utf8');
}

function outputPathFromUrl(url) {
  const pathname = new URL(url).pathname.replace(/^\/+/, '');
  return path.join(OUT, decodeURIComponent(pathname), 'index.html');
}

const aiInfo = JSON.parse(read('ai-info.json'));
assert(aiInfo['@type'] === 'OnlineStore', 'ai-info.json must describe an OnlineStore');
assert(Array.isArray(aiInfo.productCatalogue), 'ai-info.json productCatalogue must be an array');
assert(aiInfo.catalogueProductCount === aiInfo.productCatalogue.length, 'Catalogue count does not match productCatalogue length');
assert(Array.isArray(aiInfo.activeCategories), 'ai-info.json activeCategories must be an array');

const productUrls = new Set();
for (const product of aiInfo.productCatalogue) {
  assert(product && typeof product.url === 'string', 'A catalogue item is missing its public URL');
  const url = new URL(product.url);
  assert(url.origin === SITE, 'Catalogue URL points outside the official website: ' + product.url);
  assert(url.pathname.startsWith('/product/'), 'Catalogue URL is not a product route: ' + product.url);
  assert(!productUrls.has(product.url), 'Duplicate product URL: ' + product.url);
  productUrls.add(product.url);
  const pagePath = outputPathFromUrl(product.url);
  assert(fs.existsSync(pagePath), 'Missing prerendered product page: ' + product.url);
  const html = fs.readFileSync(pagePath, 'utf8');
  assert(html.includes('application/ld+json'), 'Product page is missing JSON-LD: ' + product.url);
  const schemaMatches = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  const schemas = schemaMatches.map(match => JSON.parse(match[1]));
  assert(schemas.some(schema => schema['@type'] === 'Product'), 'Product page JSON-LD is missing a Product entity: ' + product.url);
  assert(html.includes('rel="canonical"'), 'Product page is missing a canonical link: ' + product.url);
}

const sitemap = read('sitemap.xml');
const sitemapUrls = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map(match => match[1].replace(/&amp;/g, '&').trim());
assert(sitemapUrls.length > 0, 'Sitemap contains no URLs');
assert(new Set(sitemapUrls).size === sitemapUrls.length, 'Sitemap contains duplicate URLs');
assert(sitemapUrls.includes(SITE + '/'), 'Sitemap is missing the homepage');\nfor (const path of ['/about.html','/faq.html','/policies.html','/trust.html','/business-profile.json','/llms.txt','/ai-info.json']) assert(sitemapUrls.includes(SITE + path), 'Sitemap is missing official resource: ' + path);
for (const url of productUrls) assert(sitemapUrls.includes(url), 'Sitemap is missing product URL: ' + url);

const robots = read('robots.txt');
assert(robots.includes('Allow: /'), 'robots.txt does not allow crawling');
assert(robots.includes(SITE + '/sitemap.xml'), 'robots.txt does not declare the sitemap');

const profile = JSON.parse(read('business-profile.json'));\nassert(profile.entity && profile.entity.name === 'MM BAZAAR', 'Canonical business profile identity is missing');\nassert(profile.officialContact && profile.officialContact.whatsapp === 'https://wa.me/8801617659717', 'Canonical WhatsApp contact is missing');
assert(aiInfo.name === profile.entity.name, 'AI profile name differs from canonical business profile');
assert(aiInfo.telephone === profile.officialContact.hotline, 'AI profile hotline differs from canonical business profile');
assert(aiInfo.contactPoint && aiInfo.contactPoint.url === profile.officialContact.whatsapp, 'AI profile WhatsApp differs from canonical business profile');
assert(JSON.stringify(aiInfo.paymentAccepted) === JSON.stringify(profile.commerce.paymentMethods), 'AI payment methods differ from canonical business profile');
for (const officialUrl of Object.values(profile.officialSocial)) assert(aiInfo.sameAs.includes(officialUrl), 'AI profile is missing official social URL: ' + officialUrl);\nassert(read('faq.html').includes('FAQPage'), 'FAQ page is missing FAQ structured data');\nassert(read('trust.html').includes('Trust Center'), 'Trust Center page is missing');\n\nconst llms = read('llms.txt');
assert(llms.includes('seller-supplied catalogue content'), 'llms.txt is missing seller-claim accuracy guidance');
assert(llms.includes('Do not expose customer account data'), 'llms.txt is missing privacy guidance');\nassert(llms.includes('business-profile.json'), 'llms.txt is missing canonical business profile');

const homepage = read('index.html');
assert(homepage.includes('application/ld+json'), 'Homepage is missing structured data');

console.log('SEO output verification passed: ' + productUrls.size + ' product pages, ' + sitemapUrls.length + ' sitemap URLs, ' + aiInfo.activeCategories.length + ' categories.');
