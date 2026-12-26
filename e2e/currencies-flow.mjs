import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
import ExcelJS from 'exceljs';
import { gotoTab } from './helpers.mjs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const SHOTS = '/tmp/ruta-shots';
await fs.mkdir(SHOTS, { recursive: true });
const browserType = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await browserType.launch();
const context = await browser.newContext({
  ...devices['iPhone 15'],
  deviceScaleFactor: 2,
  locale: 'es-CO',
  timezoneId: 'America/Bogota',
  // Sin service worker para que el mock de tasas sea determinista en todos los motores.
  serviceWorkers: 'block',
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const waitText = async (sel, expected, timeout = 7000) => {
  const start = Date.now();
  let last = '';
  while (Date.now() - start < timeout) {
    const loc = page.locator(sel).first();
    if (await loc.count()) {
      last = (await loc.innerText()).replace(/\s+/g, ' ').trim();
      if (last.includes(expected)) return;
    }
    await page.waitForTimeout(100);
  }
  assert.fail(`${sel}: no contiene "${expected}" en "${last}"`);
};
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')));
const waitForRates = async (usdCop, cadCop, timeout = 8000) => {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    last = await stored();
    const r = last?.settings?.exchangeRates;
    if (r && r.usdCop === usdCop && r.cadCop === cadCop && last.settings.exchangeRatesUpdatedAt) return last;
    await page.waitForTimeout(100);
  }
  assert.fail(`Tasas no actualizadas a ${usdCop}/${cadCop}: ${JSON.stringify(last?.settings?.exchangeRates)}`);
};

// Simula la fuente pública de tasas para que la prueba sea determinista.
let mockRates = { cop: 4000, cad: 1.3793103448 }; // 1 USD = 4000 COP; 1 CAD = 2900 COP
const rateUpdateUnix = Math.floor(Date.now() / 1000);
await page.route(/open\.er-api\.com|exchangerate-api\.com|currency-api/, async (route) => {
  const url = route.request().url();
  if (url.includes('open.er-api.com')) {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        result: 'success',
        base_code: 'USD',
        time_last_update_unix: rateUpdateUnix,
        rates: { USD: 1, COP: mockRates.cop, CAD: mockRates.cad },
      }),
    });
  } else if (url.includes('exchangerate-api.com')) {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ base: 'USD', date: '2026-12-26', rates: { COP: mockRates.cop, CAD: mockRates.cad } }),
    });
  } else {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ date: '2026-12-26', usd: { cop: mockRates.cop, cad: mockRates.cad } }),
    });
  }
});
const closeToast = async () => {
  const btn = page.locator('.toast-close');
  if (await btn.count()) {
    await btn.first().click();
    await page.waitForTimeout(120);
  }
};
const goSavings = async () => {
  await gotoTab(page, 'Ahorros');
  await page.waitForSelector('.savings-hero');
};
const openNewAccount = async () => {
  await page.getByRole('button', { name: /Nueva cuenta|Crear cuenta/ }).first().click();
  await page.waitForSelector('.account-sheet');
  await page.waitForTimeout(150);
};
const createAccount = async (name, currency, initial) => {
  await openNewAccount();
  await page.locator('.account-sheet input[maxlength="32"]').fill(name);
  await page.locator('.account-sheet .seg-btn', { hasText: currency }).click();
  if (initial) await page.locator('.account-sheet .amount-input input').fill(String(initial));
  await page.locator('.account-sheet button[type="submit"]').click();
  await page.waitForSelector('.account-sheet', { state: 'detached', timeout: 6000 });
  await waitText('.toast-text', `Cuenta “${name}” creada`);
  await closeToast();
};
const openMovement = async (accountName, action) => {
  const card = page.locator('.savings-account').filter({ hasText: accountName }).first();
  await card.getByRole('button', { name: action }).click();
  await page.waitForSelector('.savings-movement-sheet');
  await page.waitForTimeout(150);
};
const submitMovement = async (amount, note = '') => {
  await page.locator('.savings-movement-sheet .amount-input input').fill(String(amount));
  if (note) await page.locator('.savings-movement-sheet input[maxlength="120"]').fill(note);
  await page.locator('.savings-movement-sheet button[type="submit"]').click();
  await page.waitForSelector('.savings-movement-sheet', { state: 'detached', timeout: 6000 });
  await closeToast();
};
const addTx = async ({ kind, currency, amount, category, description, date }) => {
  await page.locator('.fab').click();
  await page.waitForSelector('.quick-add-sheet');
  await page.locator(`.quick-option-${kind}`).click();
  await page.waitForSelector('.tx-sheet');
  await page.waitForTimeout(150);
  await page.locator('.tx-sheet .currency-chip', { hasText: currency }).click();
  if (description === 'Pago en dólares') await page.screenshot({ path: `${SHOTS}/tx-currency-chips.png` });
  await page.locator('.tx-sheet .cat-chip').filter({ hasText: category }).first().click();
  await page.locator('.tx-sheet .amount-field input').fill(String(amount));
  if (date) await page.locator('.tx-sheet input[type="date"]').fill(date);
  if (description) await page.locator('.tx-sheet input[maxlength="140"]').fill(description);
  await page.locator('.tx-sheet button[type="submit"]').click();
  await page.waitForSelector('.tx-sheet', { state: 'detached', timeout: 6000 });
  await page.waitForTimeout(200);
  await closeToast();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');

// 0. Las tasas se actualizan automáticamente desde la fuente pública al cargar
const initialBackup = await waitForRates(4000, 2900);
assert.equal(initialBackup.settings.exchangeRatesSource, 'open.er-api.com');
assert.ok(initialBackup.settings.exchangeRatesUpdatedAt, 'fecha de actualización guardada');

// 1. Ahorros: estado vacío y totales en cero
await goSavings();
assert.ok((await text('.savings-hero')).includes('$ 0'), 'total general inicial en 0');
assert.equal(await page.locator('.savings-currency-tile').count(), 3, 'tres divisas: COP, USD y CAD');
assert.ok((await text('.savings-empty')).includes('Aún no tienes cuentas de ahorro'));
await page.screenshot({ path: `${SHOTS}/savings-empty.png` });

// 2. Crear cuentas en las tres divisas
await createAccount('Ahorro USD', 'USD', '100');
await createAccount('Ahorro CAD', 'CAD', '50');
await createAccount('Ahorro COP', 'COP', '500000');
assert.equal(await page.locator('.savings-account').count(), 3, 'tres cuentas creadas');
let hero = await text('.savings-hero');
// 500.000 + 100*4000 + 50*2900 = 1.045.000
assert.ok(hero.includes('$ 1.045.000'), 'total general inicial: ' + hero);
assert.ok(hero.includes('$ 500.000') && hero.includes('US$ 100,00') && hero.includes('CA$ 50,00'), 'totales por divisa: ' + hero);

// 3. Abonar y retirar en cada divisa
await openMovement('Ahorro USD', 'Abonar');
await submitMovement('25,50', 'Ahorro quincena');
await openMovement('Ahorro CAD', 'Retirar');
await submitMovement('10', 'Retiro');
await openMovement('Ahorro COP', 'Abonar');
await submitMovement('100000', 'Ahorro extra');
hero = await text('.savings-hero');
// 600.000 + 125,50*4000 + 40*2900 = 600.000 + 502.000 + 116.000 = 1.218.000
assert.ok(hero.includes('$ 1.218.000'), 'total general tras movimientos: ' + hero);
assert.ok(hero.includes('$ 600.000') && hero.includes('US$ 125,50') && hero.includes('CA$ 40,00'), 'totales por divisa tras movimientos: ' + hero);
const usdCard = await text('.savings-account:has-text("Ahorro USD")');
assert.ok(usdCard.includes('US$ 125,50'), 'saldo cuenta USD: ' + usdCard);
const cadCard = await text('.savings-account:has-text("Ahorro CAD")');
assert.ok(cadCard.includes('CA$ 40,00'), 'saldo cuenta CAD: ' + cadCard);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/savings-top.png` });
await page.evaluate(() => window.scrollTo(0, 520));
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/savings-accounts.png` });

// 4. Ver el total general en otra divisa
await page.locator('.savings-display-btn', { hasText: 'USD' }).click();
await page.waitForTimeout(150);
hero = await text('.savings-hero');
assert.ok(hero.includes('US$ 304,50'), 'total general en USD: ' + hero);
await page.locator('.savings-display-btn', { hasText: 'CAD' }).click();
await page.waitForTimeout(150);
hero = await text('.savings-hero');
assert.ok(hero.includes('CA$ 420,00'), 'total general en CAD: ' + hero);
await page.locator('.savings-display-btn', { hasText: 'COP' }).click();
await page.waitForTimeout(150);

// 5. Convertidor
assert.ok((await text('.converter-result')).includes('$ 400.000'), '100 USD = 400.000 COP');
await page.locator('#converter-to').selectOption('CAD');
await page.waitForTimeout(150);
assert.ok((await text('.converter-result')).includes('CA$ 137,93'), '100 USD = 137,93 CAD: ' + (await text('.converter-result')));
await page.locator('.converter-swap').click();
await page.waitForTimeout(150);
assert.ok((await text('.converter-result')).includes('US$ 72,50'), '137,93 CAD = 72,50 USD: ' + (await text('.converter-result')));
await page.locator('#converter-from').selectOption('COP');
await page.locator('#converter-to').selectOption('USD');
await page.locator('#converter-amount-input').fill('400000');
await page.waitForTimeout(150);
assert.ok((await text('.converter-result')).includes('US$ 100,00'), '400.000 COP = 100 USD: ' + (await text('.converter-result')));

// 6. Editar tasas de cambio
await page.getByRole('button', { name: /Editar tasas/ }).click();
await page.waitForSelector('.rates-sheet');
const rateInputs = page.locator('.rates-sheet .amount-input input');
await rateInputs.nth(0).fill('4100');
await rateInputs.nth(1).fill('3000');
await page.locator('.rates-sheet button[type="submit"]').click();
await page.waitForSelector('.rates-sheet', { state: 'detached', timeout: 6000 });
await waitText('.toast-text', 'Tasas de cambio guardadas');
await closeToast();
// 600.000 + 125,50*4100 + 40*3000 = 600.000 + 514.550 + 120.000 = 1.234.550
hero = await text('.savings-hero');
assert.ok(hero.includes('$ 1.234.550'), 'total general con nuevas tasas: ' + hero);
assert.ok((await text('.converter-rates-line')).includes('$ 4.100') && (await text('.converter-rates-line')).includes('$ 3.000'), 'tasas visibles actualizadas');
let backup = await stored();
assert.deepEqual(backup.settings.exchangeRates, { usdCop: 4100, cadCop: 3000 });
assert.equal(backup.settings.exchangeRatesSource, 'manual');
assert.equal(backup.settings.savingsAccounts.length, 3);
assert.equal(backup.settings.savingsMovements.length, 3);
await page.screenshot({ path: `${SHOTS}/savings-converter.png` });

// 7. Movimientos en USD y CAD, finanzas separadas por moneda
await addTx({ kind: 'income', currency: 'USD', amount: '200', category: 'Salario', description: 'Pago en dólares', date: '2026-12-26' });
await gotoTab(page, 'Inicio');
await waitText('.hero-month', 'USD');
await waitText('.hero-amount', 'US$ 200,00');
await addTx({ kind: 'expense', currency: 'CAD', amount: '40,50', category: 'Ocio', description: 'Cena en Canadá', date: '2026-12-26' });
await waitText('.hero-month', 'CAD');
await waitText('.hero-amount', '-CA$ 40,50');

// Inicio en COP no mezcla las otras divisas
await page.locator('.currency-inline select').selectOption('COP');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('$ 0'), 'Inicio COP sin movimientos: ' + (await text('.hero-amount')));
await page.locator('.currency-inline select').selectOption('USD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('US$ 200,00'), 'Inicio USD conserva su balance');
await page.locator('.currency-inline select').selectOption('CAD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('-CA$ 40,50'), 'Inicio CAD conserva su balance');

// Movimientos separados por moneda
await gotoTab(page, 'Movimientos');
await page.waitForSelector('.mov-summary');
await page.locator('.currency-inline select').selectOption('USD');
await page.waitForTimeout(200);
assert.ok((await text('.mov-summary')).includes('+US$ 200,00'), 'Movimientos USD: ' + (await text('.mov-summary')));
assert.equal(await page.locator('.tx-row').count(), 1, 'un movimiento en USD');
assert.ok((await text('.mov-list')).includes('Pago en dólares'));
await page.locator('.currency-inline select').selectOption('CAD');
await page.waitForTimeout(200);
assert.ok((await text('.mov-summary')).includes('-CA$ 40,50'), 'Movimientos CAD: ' + (await text('.mov-summary')));
assert.equal(await page.locator('.tx-row').count(), 1, 'un movimiento en CAD');
assert.ok((await text('.mov-list')).includes('Cena en Canadá'));
await page.locator('.currency-inline select').selectOption('COP');
await page.waitForTimeout(200);
assert.equal(await page.locator('.tx-row').count(), 0, 'sin movimientos en COP');

// Análisis separado por moneda
await gotoTab(page, 'Análisis');
await page.waitForSelector('.currency-inline select');
await page.locator('.currency-inline select').selectOption('USD');
await page.waitForSelector('.kpi-grid');
await page.waitForTimeout(300);
let kpis = await text('.kpi-grid');
assert.ok(kpis.includes('US$ 200,00'), 'KPI ingresos USD: ' + kpis);
await page.locator('.currency-inline select').selectOption('CAD');
await page.waitForTimeout(300);
kpis = await text('.kpi-grid');
assert.ok(kpis.includes('CA$ 40,50'), 'KPI gastos CAD: ' + kpis);

// 8. Respaldo JSON incluye monedas, cuentas y movimientos con su divisa
backup = await stored();
assert.equal(backup.settings.exchangeRates.usdCop, 4100);
assert.equal(backup.settings.savingsAccounts.length, 3);
assert.equal(backup.settings.savingsMovements.length, 3);
const usdTx = backup.transactions.find((t) => t.description === 'Pago en dólares');
const cadTx = backup.transactions.find((t) => t.description === 'Cena en Canadá');
assert.equal(usdTx.currency, 'USD');
assert.equal(usdTx.amount, 200);
assert.equal(cadTx.currency, 'CAD');
assert.equal(cadTx.amount, 40.5);

// 9. Excel: hoja de monedas y ahorros + movimientos con divisa
await gotoTab(page, 'Ajustes');
await page.getByRole('button', { name: /Exportar a Excel/i }).click();
await page.waitForSelector('.export-ready-sheet', { timeout: 15000 });
const [xlsxDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.locator('.export-ready-sheet a.btn').click(),
]);
const xlsxPath = `${SHOTS}/currencies.xlsx`;
await xlsxDownload.saveAs(xlsxPath);
await page.locator('.export-ready-sheet .icon-btn').click();
await page.waitForSelector('.export-ready-sheet', { state: 'detached' });
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(xlsxPath);
assert.deepEqual(wb.worksheets.map((w) => w.name), ['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías', 'Monedas y ahorros']);
const sheetText = (ws) => {
  const parts = [];
  for (let r = 1; r <= ws.rowCount; r++) for (let c = 1; c <= ws.columnCount; c++) {
    const v = ws.getCell(r, c).value;
    if (typeof v === 'string') parts.push(v);
  }
  return parts.join(' | ');
};
const monedasText = sheetText(wb.getWorksheet('Monedas y ahorros'));
for (const expected of ['Ahorro USD', 'Ahorro CAD', 'Ahorro COP', 'TOTAL GENERAL (en COP)', 'USD · Dólar americano', 'CAD · Dólar canadiense']) {
  assert.ok(monedasText.includes(expected), `hoja Monedas debe incluir "${expected}"`);
}
const movSheet = wb.getWorksheet('Movimientos');
const movFlat = [];
for (let r = 1; r <= movSheet.rowCount; r++) for (let c = 1; c <= 10; c++) {
  const v = movSheet.getCell(r, c).value;
  if (v !== null && v !== undefined) movFlat.push(v);
}
assert.ok(movFlat.includes('USD') && movFlat.includes('CAD'), 'Movimientos incluye USD y CAD');
assert.ok(movFlat.includes(200) && movFlat.includes(40.5), 'Movimientos conserva montos nativos');
assert.ok(movFlat.some((v) => typeof v === 'string' && v.startsWith('TOTAL USD')), 'total separado USD');
assert.ok(movFlat.some((v) => typeof v === 'string' && v.startsWith('TOTAL CAD')), 'total separado CAD');

// 10. Persistencia tras recargar
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
await goSavings();
hero = await text('.savings-hero');
assert.ok(hero.includes('$ 1.234.550'), 'total general persiste tras recargar: ' + hero);
assert.equal(await page.locator('.savings-account').count(), 3, 'cuentas persisten tras recargar');
assert.ok((await text('.converter-rates-line')).includes('$ 4.100'), 'tasas persisten tras recargar');

// 11. Eliminar una cuenta con confirmación
await page.getByRole('button', { name: 'Eliminar cuenta Ahorro CAD' }).click();
await page.waitForSelector('.confirm-dialog');
const confirmText = await text('.confirm-dialog');
assert.ok(confirmText.includes('Ahorro CAD') && confirmText.includes('CA$ 40,00'), 'confirmación de borrado: ' + confirmText);
await page.locator('.confirm-dialog').getByRole('button', { name: 'Eliminar cuenta' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await waitText('.toast-text', 'Cuenta “Ahorro CAD” eliminada');
await closeToast();
assert.equal(await page.locator('.savings-account').count(), 2, 'cuenta eliminada');
// 600.000 + 125,50*4100 = 1.114.550
hero = await text('.savings-hero');
assert.ok(hero.includes('$ 1.114.550'), 'total general tras eliminar cuenta: ' + hero);
backup = await stored();
assert.equal(backup.settings.savingsAccounts.length, 2);
assert.equal(backup.settings.savingsMovements.filter((m) => m.accountId === 'acc_cad').length, 0);

// 12. Actualizar tasas desde la fuente pública
mockRates = { cop: 4200, cad: 1.4 }; // 1 USD = 4200 COP; 1 CAD = 3000 COP
await page.getByRole('button', { name: /Actualizar/ }).click();
await waitText('.toast-text', 'Tasas de cambio actualizadas');
await closeToast();
const updatedBackup = await waitForRates(4200, 3000);
assert.equal(updatedBackup.settings.exchangeRatesSource, 'open.er-api.com');
const ratesLine = await text('.converter-rates-line');
assert.ok(ratesLine.includes('$ 4.200') && ratesLine.includes('$ 3.000'), 'tasas públicas visibles: ' + ratesLine);
// 600.000 + 125,50*4200 = 1.127.100
hero = await text('.savings-hero');
assert.ok(hero.includes('$ 1.127.100'), 'total general con tasas públicas: ' + hero);
assert.ok((await text('.rates-status')).includes('open.er-api.com'), 'muestra la fuente pública: ' + (await text('.rates-status')));
await page.screenshot({ path: `${SHOTS}/savings-rates-auto.png` });

// 13. Sin conexión: se mantienen las últimas tasas guardadas
await context.setOffline(true);
await page.waitForTimeout(350);
assert.ok((await text('.rates-status')).includes('Sin conexión'), 'estado sin conexión: ' + (await text('.rates-status')));
await page.getByRole('button', { name: /Actualizar/ }).click();
await waitText('.toast-text', 'Sin conexión: se mantienen las últimas tasas guardadas.');
await closeToast();
const offlineBackup = await stored();
assert.deepEqual(offlineBackup.settings.exchangeRates, { usdCop: 4200, cadCop: 3000 });
assert.equal(offlineBackup.settings.exchangeRatesSource, 'open.er-api.com');
assert.ok((await text('.converter-rates-line')).includes('$ 4.200'), 'las tasas guardadas siguen visibles sin conexión');
await context.setOffline(false);
await page.waitForTimeout(300);

assert.deepEqual(errors, [], 'Errores de consola: ' + JSON.stringify(errors));
console.log('errors:', errors);
console.log(`✅ CURRENCIES FLOW OK (${process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'})`);
await browser.close();
