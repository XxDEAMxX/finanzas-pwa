import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
const context = await browser.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 2, locale: 'es-CO', timezoneId: 'America/Bogota' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const SHOTS = '/tmp/ruta-shots';
await fs.mkdir(SHOTS, { recursive: true });
const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
const metaTheme = () => page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.content);
const storedTheme = () => page.evaluate(() => JSON.parse(localStorage.getItem('ruta:settings:v1')).theme);
const goTab = async (name) => {
  await page.locator('.bottom-nav .bnav-item', { hasText: name }).click();
  await page.waitForTimeout(350);
};
const pickTheme = async (label) => {
  await page.locator('.theme-option', { hasText: label }).click();
  await page.waitForTimeout(320);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
assert.equal(await theme(), 'light');
assert.equal(await metaTheme(), '#14201B');

await goTab('Ajustes');
await page.waitForSelector('.theme-options');
assert.equal(await page.locator('.theme-option').count(), 3, '3 temas disponibles');
assert.equal(await page.locator('.theme-option.is-selected', { hasText: 'Claro' }).count(), 1);

// Cambio inmediato de tema y persistencia local
await pickTheme('Oscuro');
assert.equal(await theme(), 'dark');
assert.equal(await metaTheme(), '#0C1210');
assert.equal(await storedTheme(), 'dark');
assert.equal(await page.locator('.theme-option.is-selected', { hasText: 'Oscuro' }).count(), 1);
assert.equal(await page.locator('.toast').count(), 0, 'el cambio de tema no necesita toast');

await pickTheme('Rosa');
assert.equal(await theme(), 'pink');
assert.equal(await metaTheme(), '#FF5F9E');
assert.equal(await storedTheme(), 'pink');

// El cambio de tema no debe borrar cambios sin guardar del formulario de perfil
await page.locator('#settings-name').fill('Nombre sin guardar');
await pickTheme('Oscuro');
assert.equal(await page.locator('#settings-name').inputValue(), 'Nombre sin guardar', 'el formulario conserva lo escrito');
assert.equal(await theme(), 'dark');

// Persistencia tras recarga
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.home-grid');
assert.equal(await theme(), 'dark');
assert.equal(await metaTheme(), '#0C1210');
assert.equal(await storedTheme(), 'dark');
assert.equal(await page.locator('#settings-name').inputValue().catch(() => ''), ''); // seguimos en Inicio

// La copia de seguridad incluye el tema
await goTab('Ajustes');
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.getByRole('button', { name: /Crear copia/i }).click(),
]);
const backupPath = `${SHOTS}/theme-backup.json`;
await download.saveAs(backupPath);
const backup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
assert.equal(backup.settings.theme, 'dark');

// Restaurar la copia aplica su tema (primero cambiamos a claro)
await pickTheme('Claro');
assert.equal(await theme(), 'light');
await page.setInputFiles('input[type=file]', backupPath);
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Restaurar copia' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await page.waitForTimeout(350);
assert.equal(await theme(), 'dark', 'restaurar copia aplica el tema guardado');
assert.equal(await storedTheme(), 'dark');
await page.waitForTimeout(3300);

// Borrar todos los datos vuelve al tema claro
await page.getByRole('button', { name: 'Borrar todo' }).click();
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Sí, borrar todo' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await page.waitForTimeout(300);
assert.equal(await theme(), 'light');
assert.equal(await storedTheme(), 'light');

console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
console.log('✅ THEME FLOW OK (' + (process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium') + ')');
