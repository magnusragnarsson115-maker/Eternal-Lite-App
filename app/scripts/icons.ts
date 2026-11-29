/**
 * Generuje ikony PNG aplikacji (PWA): ogólna z web/public/icon.svg i trzy wejścia z web/src/assets/apps/*.svg (źródło,
 * importowane też w interfejsie) — kopia SVG trafia do web/public/apps/ dla manifestów i favicon. Użycie: npx tsx scripts/icons.ts
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }).catch(() => chromium.launch());
const render = async (svgPath: string, out: (size: number) => string) => {
  const svg = fs.readFileSync(svgPath, 'utf8');
  for (const size of [192, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: out(size), omitBackground: true });
    await page.close();
  }
};
await render('web/public/icon.svg', (s) => `web/public/icon-${s}.png`);
for (const app of ['pacjent', 'placowka', 'lekarz']) {
  fs.copyFileSync(`web/src/assets/apps/${app}.svg`, `web/public/apps/${app}.svg`);
  await render(`web/src/assets/apps/${app}.svg`, (s) => `web/public/apps/${app}-${s}.png`);
}
await browser.close();
console.log('ok');
