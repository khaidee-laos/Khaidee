// Generates one tiny static HTML page per product (p/<id>.html) and per shop (s/<id>.html).
// Each page carries Open Graph tags with that item's own name, price and photo, so Facebook /
// LINE / WhatsApp show the real product image. People who open the page are redirected
// straight into the app (?product=<id>); link-preview bots don't run JS, so they stay and read the tags.
import { mkdir, writeFile, rm, readFile } from 'node:fs/promises';

const SITE = (process.env.SITE_URL || 'https://khaidee-laos.github.io').replace(/\/$/, '');
const SB_URL = 'https://fzxetdumhymqkfisefnq.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6eGV0ZHVtaHltcWtmaXNlZm5xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxMjA4OTUsImV4cCI6MjEwMTY5Njg5NX0.07r-mPOPD93_chRlmxIX7LfKU6U51TV0CUjCv2eZFhc';
const H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };

const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const money = n => '₭ ' + Number(n || 0).toLocaleString('en-US');

async function getJson(path, opts) {
  if (process.env.MOCK_DIR) return JSON.parse(await readFile(`${process.env.MOCK_DIR}/${path.split('?')[0].split('/').pop()}.json`, 'utf8'));
  const r = await fetch(SB_URL + path, opts);
  if (!r.ok) throw new Error(`${path} -> ${r.status} ${await r.text()}`);
  return r.json();
}

function page({ url, title, desc, image, appUrl }) {
  return `<!DOCTYPE html>
<html lang="lo"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="KhaiDee ຂາຍດີ">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(appUrl)}">
<script>location.replace(${JSON.stringify(appUrl)});</script>
</head><body style="font-family:sans-serif;text-align:center;padding:40px">
<p><a href="${esc(appUrl)}">${esc(title)}</a></p>
</body></html>
`;
}

const fallbackImage = `${SITE}/og-image.png`;
const firstImage = imgs => (Array.isArray(imgs) && imgs.find(u => typeof u === 'string' && /^https?:\/\//.test(u))) || fallbackImage;

// ---- products ----
const products = await getJson('/rest/v1/products?select=id,name_lo,name_en,name_zh,price,images&is_active=eq.true&order=id.asc', { headers: H });
await rm('p', { recursive: true, force: true });
await mkdir('p', { recursive: true });
for (const p of products) {
  const title = p.name_lo || p.name_en || 'KhaiDee';
  const desc = `${money(p.price)} · KhaiDee ຂາຍດີ — ຊື້ງ່າຍ ໄດ້ໄວ ສົ່ງທົ່ວ ສປປ ລາວ`;
  await writeFile(`p/${p.id}.html`, page({
    url: `${SITE}/p/${p.id}.html`, title, desc, image: firstImage(p.images), appUrl: `${SITE}/?product=${p.id}`
  }));
}
console.log(`products: ${products.length} pages`);

// ---- shops (best effort: uses the same public RPC the app uses) ----
try {
  const shops = await getJson('/rest/v1/rpc/sellers_list_public', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: '{}' });
  await rm('s', { recursive: true, force: true });
  await mkdir('s', { recursive: true });
  for (const s of shops) {
    const title = s.store_name || 'KhaiDee';
    await writeFile(`s/${s.id}.html`, page({
      url: `${SITE}/s/${s.id}.html`, title, desc: `${title} — KhaiDee ຂາຍດີ`,
      image: (s.logo_url && /^https?:\/\//.test(s.logo_url)) ? s.logo_url : fallbackImage, appUrl: `${SITE}/?shop=${s.id}`
    }));
  }
  console.log(`shops: ${shops.length} pages`);
} catch (e) { console.warn('shop pages skipped:', e.message); }
