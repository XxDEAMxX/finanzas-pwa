import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import { writeSeedBackup } from './seed.mjs';
const SHOTS = '/tmp/ruta-shots';
const seedPath = `${SHOTS}/seed-backup.json`;
await writeSeedBackup(seedPath);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 2, locale: 'es-CO', timezoneId: 'America/Bogota' });
await context.addInitScript(() => {
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
  Object.defineProperty(navigator, 'canShare', { value: (data) => !!(data && data.files && data.files.length > 0), configurable: true });
  Object.defineProperty(navigator, 'share', {
    value: async (data) => {
      if (window.__shareMode === 'cancel') {
        const err = new DOMException('Cancelado', 'AbortError');
        throw err;
      }
      window.__shared = { title: data.title, files: (data.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })) };
    },
    configurable: true,
  });
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const hasText = async (sel, expected, timeout = 8000) => {
  const start = Date.now(); let last = '';
  while (Date.now() - start < timeout) {
    const loc = page.locator(sel).first();
    if (await loc.count()) { last = (await loc.textContent())?.replace(/\s+/g, ' ').trim() ?? ''; if (last.includes(expected)) return; }
    await page.waitForTimeout(100);
  }
  assert.fail(`${sel}: no contiene "${expected}" en "${last}"`);
};
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
await page.locator('.bottom-nav .bnav-item', { hasText: 'Ajustes' }).click();
await page.waitForSelector('.settings-stack');

// Standalone detectado
await hasText('.installed-banner', 'Ya estás usando Ruta como app instalada');
await page.setInputFiles('input[type=file]', seedPath);
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Restaurar copia' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await page.waitForTimeout(3400);

// Exportar Excel -> hoja lista con Compartir
await page.getByRole('button', { name: /Exportar a Excel/i }).click();
await page.waitForSelector('.export-ready-sheet', { timeout: 15000 });
const shareBtn = page.locator('.export-ready-sheet').getByRole('button', { name: /Compartir y guardar/i });
await shareBtn.waitFor();
await page.waitForTimeout(350);
await page.screenshot({ path: `${SHOTS}/ios-export-share.png` });

// Cancelar el compartir: la hoja debe seguir abierta
await page.evaluate(() => { window.__shareMode = 'cancel'; });
await shareBtn.click();
await page.waitForTimeout(500);
assert.equal(await page.locator('.export-ready-sheet').count(), 1, 'hoja sigue abierta tras cancelar');
assert.equal(await page.evaluate(() => window.__shared), undefined);

// Compartir con éxito
await page.evaluate(() => { window.__shareMode = 'ok'; });
await shareBtn.click();
await page.waitForSelector('.export-ready-sheet', { state: 'detached', timeout: 5000 });
await hasText('.toast-text', 'Excel compartido');
const sharedXlsx = await page.evaluate(() => window.__shared);
console.log('xlsx compartido:', sharedXlsx);
assert.equal(sharedXlsx.files.length, 1);
assert.match(sharedXlsx.files[0].name, /^Ruta_Finanzas_\d{4}-\d{2}-\d{2}\.xlsx$/);
assert.equal(sharedXlsx.files[0].type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
assert.ok(sharedXlsx.files[0].size > 8000);
await page.waitForTimeout(3400);

// Compartir copia JSON
await page.evaluate(() => { window.__shared = undefined; });
await page.getByRole('button', { name: /Crear copia/i }).click();
await hasText('.toast-text', 'Copia de seguridad compartida');
const sharedJson = await page.evaluate(() => window.__shared);
console.log('json compartido:', sharedJson.files[0]);
assert.match(sharedJson.files[0].name, /^Ruta_Respaldo_\d{4}-\d{2}-\d{2}\.json$/);
assert.equal(sharedJson.files[0].type, 'application/json');
assert.ok(sharedJson.files[0].size > 1000);

console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
console.log('✅ iOS SHARE OK');
