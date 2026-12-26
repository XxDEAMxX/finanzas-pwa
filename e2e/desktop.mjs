import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { writeSeedBackup } from './seed.mjs';
const SHOTS = '/tmp/ruta-shots';
const seedPath = `${SHOTS}/seed-backup.json`;
await writeSeedBackup(seedPath);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO', timezoneId: 'America/Bogota' });
const page = await context.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.sidebar');
assert.equal(await page.locator('.bottom-nav').isVisible(), false);
assert.equal(await page.locator('.mobile-top').isVisible(), false);
await page.screenshot({ path: `${SHOTS}/desktop-welcome.png` });

// Importar copia
await page.locator('.side-nav-item', { hasText: 'Ajustes' }).click();
await page.waitForSelector('.settings-stack');
await page.setInputFiles('input[type=file]', seedPath);
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Restaurar copia' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await page.waitForSelector('.toast-text', { hasText: 'Copia restaurada' }).catch(() => {});
await page.waitForTimeout(3400);
await page.locator('.side-nav-item', { hasText: 'Inicio' }).click();
await page.waitForSelector('.hero-card');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/desktop-dashboard-top.png` });

const dims = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  innerW: window.innerWidth,
  scrollH: document.documentElement.scrollHeight,
  sidebarW: document.querySelector('.sidebar').getBoundingClientRect().width,
  mainLeft: document.querySelector('.main-content').getBoundingClientRect().left,
}));
console.log('dimensions:', dims);
assert.ok(dims.scrollW <= dims.innerW + 1, 'sin scroll horizontal en escritorio');

// Scroll y capturas
await page.evaluate(() => window.scrollTo(0, 560));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/desktop-dashboard-mid.png` });
await page.evaluate(() => window.scrollTo(0, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/desktop-dashboard-bottom.png` });

// Movimientos
await page.locator('.side-nav-item', { hasText: 'Movimientos' }).click();
await page.waitForSelector('.mov-list');
await page.waitForTimeout(350);
await page.screenshot({ path: `${SHOTS}/desktop-movements.png` });

// Análisis
await page.locator('.side-nav-item', { hasText: 'Análisis' }).click();
await page.waitForSelector('.kpi-grid');
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/desktop-insights-top.png` });
await page.evaluate(() => window.scrollTo(0, 520));
await page.waitForTimeout(350);
await page.screenshot({ path: `${SHOTS}/desktop-insights-bottom.png` });

// Ajustes
await page.locator('.side-nav-item', { hasText: 'Ajustes' }).click();
await page.waitForSelector('.settings-stack');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/desktop-settings.png` });
await page.evaluate(() => window.scrollTo(0, 700));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/desktop-settings-2.png` });

// Exportación en escritorio: debe descargar directo
await page.evaluate(() => window.scrollTo(0, 0));
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.getByRole('button', { name: /Exportar a Excel/i }).click(),
]);
const p = `${SHOTS}/Ruta_Finanzas_desktop.xlsx`;
await download.saveAs(p);
console.log('download:', download.suggestedFilename());
assert.ok(download.suggestedFilename().endsWith('.xlsx'));
assert.equal(await page.locator('.export-ready-sheet').count(), 0, 'en escritorio descarga directa');

// Modal de escritorio (nuevo movimiento)
await page.locator('.sidebar-new').click();
await page.waitForSelector('.quick-add-sheet');
await page.screenshot({ path: `${SHOTS}/desktop-quick-add.png` });
await page.locator('.quick-option-expense').click();
await page.waitForSelector('.tx-sheet');
await page.waitForTimeout(450);
await page.screenshot({ path: `${SHOTS}/desktop-tx-sheet.png` });
await page.keyboard.press('Escape');
await page.waitForSelector('.tx-sheet', { state: 'detached' });

console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
console.log('✅ DESKTOP OK');
