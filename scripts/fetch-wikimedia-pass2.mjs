import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('public/images/dishes');
const HERO_DIR = path.resolve('public/images');
const UA = 'CaptionCookRestaurantDemo/1.0 (https://captioncook.demo; dev@captioncook.demo)';

const TARGETS = [
  { file: path.join(HERO_DIR, 'hero-tandoori.jpg'), queries: ['Tandoori chicken', 'Indian kebab platter'] },
  { file: path.join(HERO_DIR, 'hero-combo.jpg'), queries: ['Indian thali', 'South Indian meal'] },
  { file: path.join(OUT_DIR, 'egg-biryani.jpg'), queries: ['Egg biryani', 'Biryani egg'] },
  { file: path.join(OUT_DIR, 'veg-biryani.jpg'), queries: ['Veg biryani', 'Vegetable biryani'] },
  { file: path.join(OUT_DIR, 'chicken-fry-piece-biryani.jpg'), queries: ['Chicken biryani', 'Hyderabadi biryani'] },
  { file: path.join(OUT_DIR, 'chicken-lollipop.jpg'), queries: ['Chicken lollipop', 'Fried chicken wings'] },
  { file: path.join(OUT_DIR, 'paneer-65.jpg'), queries: ['Paneer 65', 'Paneer fry'] },
  { file: path.join(OUT_DIR, 'pepper-chicken.jpg'), queries: ['Pepper chicken', 'Chicken fry'] },
  { file: path.join(OUT_DIR, 'veg-spring-rolls.jpg'), queries: ['Spring rolls', 'Fried spring roll'] },
  { file: path.join(OUT_DIR, 'paneer-tikka.jpg'), queries: ['Paneer tikka'] },
  { file: path.join(OUT_DIR, 'malai-kebab.jpg'), queries: ['Malai tikka', 'Chicken kebab'] },
  { file: path.join(OUT_DIR, 'garlic-naan.jpg'), queries: ['Garlic naan', 'Naan bread'] },
  { file: path.join(OUT_DIR, 'chicken-tikka-masala.jpg'), queries: ['Chicken tikka masala'] },
  { file: path.join(OUT_DIR, 'kadai-paneer.jpg'), queries: ['Kadai paneer', 'Paneer masala'] },
  { file: path.join(OUT_DIR, 'veg-hakka-noodles.jpg'), queries: ['Hakka noodles', 'Chow mein'] },
  { file: path.join(OUT_DIR, 'chicken-noodles.jpg'), queries: ['Chicken noodles', 'Chicken chow mein'] },
  { file: path.join(OUT_DIR, 'schezwan-noodles.jpg'), queries: ['Spicy noodles', 'Stir fry noodles'] },
  { file: path.join(OUT_DIR, 'kaju-paneer.jpg'), queries: ['Paneer curry', 'Shahi paneer'] },
  { file: path.join(OUT_DIR, 'natukodi-pulusu.jpg'), queries: ['Chicken curry', 'Indian chicken curry'] },
  { file: path.join(OUT_DIR, 'gongura-mutton.jpg'), queries: ['Mutton curry', 'Lamb curry'] },
  { file: path.join(OUT_DIR, 'gulab-jamun.jpg'), queries: ['Gulab jamun'] },
  { file: path.join(OUT_DIR, 'double-ka-meetha.jpg'), queries: ['Double ka meetha', 'Shahi tukda'] },
  { file: path.join(OUT_DIR, 'chocolate-brownie.jpg'), queries: ['Chocolate brownie', 'Brownie ice cream'] },
  { file: path.join(OUT_DIR, 'mango-lassi.jpg'), queries: ['Mango lassi'] },
  { file: path.join(OUT_DIR, 'fresh-lime-soda.jpg'), queries: ['Lime soda', 'Mojito mint'] },
];

const BAD_WORDS = /logo|icon|map|chart|diagram|flag|stamp|poster|menu|banner|pdf|svg|book|portrait|person|chef|wiki|drawing|sketch|label/i;

async function searchImage(query) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6');
  url.searchParams.set('gsrlimit', '15');
  url.searchParams.set('gsrsearch', query);
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|mime');
  url.searchParams.set('iiurlwidth', '1200');
  url.searchParams.set('format', 'json');

  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const scored = pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info) return null;
      if (!['image/jpeg', 'image/webp', 'image/png'].includes(info.mime || '')) return null;
      if (BAD_WORDS.test(p.title || '')) return null;
      const w = info.width || 0;
      const h = info.height || 0;
      if (w < 500 || h < 350) return null;
      const ratio = w / h;
      if (ratio < 0.65 || ratio > 2.3) return null;
      return {
        title: p.title,
        url: info.thumburl || info.url,
        score: (ratio >= 1.0 && ratio <= 1.8 ? 25 : 0) + Math.min(w, 1600) / 100,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  return scored[0] || null;
}

async function main() {
  let ok = 0;
  const failed = [];
  for (const t of TARGETS) {
    const exists = await fs.access(t.file).then(() => true).catch(() => false);
    if (exists) continue;
    let hit = null;
    for (const q of t.queries) {
      hit = await searchImage(q);
      if (hit) break;
    }
    if (!hit) {
      failed.push(path.basename(t.file));
      continue;
    }
    try {
      const imgRes = await fetch(hit.url, { headers: { 'User-Agent': UA } });
      if (!imgRes.ok) {
        failed.push(path.basename(t.file));
        continue;
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 10000) {
        failed.push(path.basename(t.file));
        continue;
      }
      await fs.writeFile(t.file, buf);
      ok++;
      await new Promise((r) => setTimeout(r, 120));
    } catch {
      failed.push(path.basename(t.file));
    }
  }
  console.log(`PASS2 DONE: ok=${ok}, failed=${failed.length}`, failed);
}

main();
