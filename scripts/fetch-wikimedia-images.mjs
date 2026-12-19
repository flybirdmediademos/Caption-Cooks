import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('public/images/dishes');
const HERO_DIR = path.resolve('public/images');
const UA = 'CaptionCookRestaurantDemo/1.0 (https://captioncook.demo; dev@captioncook.demo)';

const TARGETS = [
  // Extra hero banners
  { file: path.join(HERO_DIR, 'hero-tandoori.jpg'), query: 'tandoori chicken platter grilled restaurant food photo' },
  { file: path.join(HERO_DIR, 'hero-combo.jpg'), query: 'indian thali feast dinner spread restaurant' },

  // Biryani
  { file: path.join(OUT_DIR, 'egg-biryani.jpg'), query: 'egg biryani indian food' },
  { file: path.join(OUT_DIR, 'veg-biryani.jpg'), query: 'vegetable biryani hyderabadi' },
  { file: path.join(OUT_DIR, 'prawns-biryani.jpg'), query: 'prawn biryani shrimp rice' },
  { file: path.join(OUT_DIR, 'chicken-fry-piece-biryani.jpg'), query: 'chicken fry biryani andhra' },

  // Starters
  { file: path.join(OUT_DIR, 'chicken-lollipop.jpg'), query: 'chicken lollipop indian starter' },
  { file: path.join(OUT_DIR, 'paneer-65.jpg'), query: 'paneer 65 starter indian' },
  { file: path.join(OUT_DIR, 'crispy-corn.jpg'), query: 'crispy corn indian starter' },
  { file: path.join(OUT_DIR, 'pepper-chicken.jpg'), query: 'pepper chicken fry south indian' },

  // Chinese
  { file: path.join(OUT_DIR, 'chicken-manchurian.jpg'), query: 'chicken manchurian indian chinese' },
  { file: path.join(OUT_DIR, 'chilli-paneer.jpg'), query: 'chilli paneer indo chinese' },
  { file: path.join(OUT_DIR, 'veg-spring-rolls.jpg'), query: 'spring rolls fried appetizer' },

  // Tandoori
  { file: path.join(OUT_DIR, 'tandoori-chicken.jpg'), query: 'tandoori chicken roasted plate' },
  { file: path.join(OUT_DIR, 'paneer-tikka.jpg'), query: 'paneer tikka skewers grilled' },
  { file: path.join(OUT_DIR, 'chicken-tikka.jpg'), query: 'chicken tikka grilled skewers' },
  { file: path.join(OUT_DIR, 'malai-kebab.jpg'), query: 'chicken malai tikka kebab' },
  { file: path.join(OUT_DIR, 'seekh-kebab.jpg'), query: 'mutton seekh kebab grilled' },

  // Breads
  { file: path.join(OUT_DIR, 'garlic-naan.jpg'), query: 'garlic naan indian bread' },
  { file: path.join(OUT_DIR, 'butter-naan.jpg'), query: 'butter naan bread indian' },
  { file: path.join(OUT_DIR, 'tandoori-roti.jpg'), query: 'tandoori roti indian flatbread' },
  { file: path.join(OUT_DIR, 'cheese-naan.jpg'), query: 'cheese naan bread indian' },

  // Indian Curries
  { file: path.join(OUT_DIR, 'chicken-tikka-masala.jpg'), query: 'chicken tikka masala curry bowl' },
  { file: path.join(OUT_DIR, 'kadai-chicken.jpg'), query: 'kadai chicken curry indian' },
  { file: path.join(OUT_DIR, 'mutton-rogan-josh.jpg'), query: 'rogan josh mutton lamb curry' },
  { file: path.join(OUT_DIR, 'dal-makhani.jpg'), query: 'dal makhani creamy lentils' },
  { file: path.join(OUT_DIR, 'palak-paneer.jpg'), query: 'palak paneer spinach curry' },
  { file: path.join(OUT_DIR, 'kadai-paneer.jpg'), query: 'kadai paneer curry' },

  // Fried Rice & Noodles
  { file: path.join(OUT_DIR, 'veg-fried-rice.jpg'), query: 'vegetable fried rice bowl' },
  { file: path.join(OUT_DIR, 'egg-fried-rice.jpg'), query: 'egg fried rice bowl' },
  { file: path.join(OUT_DIR, 'schezwan-fried-rice.jpg'), query: 'schezwan fried rice spicy' },
  { file: path.join(OUT_DIR, 'veg-hakka-noodles.jpg'), query: 'hakka noodles vegetables' },
  { file: path.join(OUT_DIR, 'chicken-noodles.jpg'), query: 'chicken chow mein noodles' },
  { file: path.join(OUT_DIR, 'schezwan-noodles.jpg'), query: 'schezwan noodles spicy' },

  // Veg & Non-Veg Specials
  { file: path.join(OUT_DIR, 'kaju-paneer.jpg'), query: 'kaju paneer curry cashew' },
  { file: path.join(OUT_DIR, 'veg-kolhapuri.jpg'), query: 'veg kolhapuri mixed curry' },
  { file: path.join(OUT_DIR, 'natukodi-pulusu.jpg'), query: 'telangana chicken curry spicy' },
  { file: path.join(OUT_DIR, 'gongura-mutton.jpg'), query: 'mutton curry spicy south indian' },

  // Desserts
  { file: path.join(OUT_DIR, 'gulab-jamun.jpg'), query: 'gulab jamun indian dessert' },
  { file: path.join(OUT_DIR, 'double-ka-meetha.jpg'), query: 'double ka meetha hyderabadi dessert' },
  { file: path.join(OUT_DIR, 'rasmalai.jpg'), query: 'rasmalai indian sweet' },
  { file: path.join(OUT_DIR, 'chocolate-brownie.jpg'), query: 'chocolate brownie ice cream dessert' },

  // Beverages
  { file: path.join(OUT_DIR, 'mango-lassi.jpg'), query: 'mango lassi glass drink' },
  { file: path.join(OUT_DIR, 'fresh-lime-soda.jpg'), query: 'mint lime soda mojito glass' },
  { file: path.join(OUT_DIR, 'masala-chai.jpg'), query: 'masala chai indian tea cup' },
  { file: path.join(OUT_DIR, 'cold-coffee.jpg'), query: 'iced cold coffee glass cafe' },
];

const BAD_WORDS = /logo|icon|map|chart|diagram|flag|stamp|poster|menu|banner|pdf|svg|book|portrait|person|chef|restaurant exterior|street|building|wiki/i;

async function searchImage(query) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6');
  url.searchParams.set('gsrlimit', '12');
  url.searchParams.set('gsrsearch', `${query} filetype:bitmap`);
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
  url.searchParams.set('iiurlwidth', '1200');
  url.searchParams.set('format', 'json');

  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${query}`);
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const scored = pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info) return null;
      const mime = info.mime || '';
      if (!['image/jpeg', 'image/webp', 'image/png'].includes(mime)) return null;
      if (BAD_WORDS.test(p.title || '')) return null;
      const w = info.width || 0;
      const h = info.height || 0;
      if (w < 600 || h < 400) return null;
      const ratio = w / h;
      if (ratio < 0.7 || ratio > 2.2) return null;
      const pickUrl = info.thumburl || info.url;
      if (!pickUrl) return null;
      return { title: p.title, url: pickUrl, w, h, score: (ratio >= 1.1 && ratio <= 1.7 ? 20 : 0) + Math.min(w, 1600) / 100 };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  return scored[0] || null;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const results = { ok: [], skipped: [], failed: [] };

  for (const t of TARGETS) {
    try {
      const exists = await fs.access(t.file).then(() => true).catch(() => false);
      if (exists) {
        results.skipped.push(path.basename(t.file));
        continue;
      }
      const hit = await searchImage(t.query);
      if (!hit) {
        results.failed.push({ file: path.basename(t.file), reason: 'no match' });
        continue;
      }
      const imgRes = await fetch(hit.url, { headers: { 'User-Agent': UA } });
      if (!imgRes.ok) {
        results.failed.push({ file: path.basename(t.file), reason: `dl HTTP ${imgRes.status}` });
        continue;
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 15000) {
        results.failed.push({ file: path.basename(t.file), reason: 'too small' });
        continue;
      }
      await fs.writeFile(t.file, buf);
      results.ok.push({ file: path.basename(t.file), source: hit.title, bytes: buf.length });
      // polite small delay
      await new Promise((r) => setTimeout(r, 150));
    } catch (err) {
      results.failed.push({ file: path.basename(t.file), reason: err.message });
    }
  }

  console.log(`DONE: ok=${results.ok.length}, skipped=${results.skipped.length}, failed=${results.failed.length}`);
  if (results.failed.length) console.log('FAILED:', JSON.stringify(results.failed, null, 2));
}

main();
