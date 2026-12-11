import { access, readFile, stat, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const conversions = [
  {
    input: 'public/assets/aistudio/ic_mm_logo_b78c54ca.png',
    output: 'public/assets/aistudio/ic_mm_logo_b78c54ca.webp',
    options: { quality: 84, alphaQuality: 92, effort: 6, smartSubsample: true },
    replacements: [
      ['src/components/Header.tsx', '/assets/aistudio/ic_mm_logo_b78c54ca.png', '/assets/aistudio/ic_mm_logo_b78c54ca.webp'],
      ['src/components/Footer.tsx', '/assets/aistudio/ic_mm_logo_b78c54ca.png', '/assets/aistudio/ic_mm_logo_b78c54ca.webp'],
      ['index.html', 'https://mm-bazaar.web.app/assets/aistudio/ic_mm_logo_b78c54ca.png', 'https://mm-bazaar.web.app/assets/aistudio/ic_mm_logo_b78c54ca.webp'],
    ],
  },
  {
    input: 'src/assets/images/mm_edit_fashion_1796283503813.jpg',
    output: 'src/assets/images/mm_edit_fashion_1796283503813.webp',
    options: { quality: 82, effort: 6, smartSubsample: true },
    replacements: [],
  },
  {
    input: 'src/assets/images/mm_edit_living_1796283504545.jpg',
    output: 'src/assets/images/mm_edit_living_1796283504545.webp',
    options: { quality: 82, effort: 6, smartSubsample: true },
    replacements: [],
  },
  {
    input: 'src/assets/images/mm_hero_flagship_1796283502509.jpg',
    output: 'src/assets/images/mm_hero_flagship_1796283502509.webp',
    options: { quality: 82, effort: 6, smartSubsample: true },
    replacements: [
      ['src/components/HeroShowcase.tsx', '../assets/images/mm_hero_flagship_1796283502509.jpg', '../assets/images/mm_hero_flagship_1796283502509.webp'],
    ],
  },
];

let changed = false;
for (const item of conversions) {
  try {
    await access(item.input);
  } catch {
    try {
      await access(item.output);
      console.log(`Already optimized: ${item.output}`);
      continue;
    } catch {
      throw new Error(`Neither source nor optimized asset exists: ${item.input}`);
    }
  }

  const inputSize = (await stat(item.input)).size;
  const result = await sharp(item.input).rotate().webp(item.options).toFile(item.output);
  if (result.size >= inputSize * 0.98) {
    await rm(item.output, { force: true });
    console.log(`Kept ${item.input}: WebP did not save at least 2%.`);
    continue;
  }

  for (const [path, from, to] of item.replacements) {
    const source = await readFile(path, 'utf8');
    if (!source.includes(from)) throw new Error(`Expected asset reference not found in ${path}: ${from}`);
    await writeFile(path, source.replaceAll(from, to));
  }

  await rm(item.input);
  changed = true;
  const saved = ((1 - result.size / inputSize) * 100).toFixed(1);
  console.log(`${item.input}: ${(inputSize / 1024).toFixed(1)} KB -> ${(result.size / 1024).toFixed(1)} KB WebP (saved ${saved}%).`);
}

if (!changed) console.log('No asset replacements were needed.');
