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
const goSettings = async () => {
  await gotoTab(page, 'Ajustes');
  await page.waitForSelector('.converter-card');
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

// 1. El módulo de Ahorros ya no existe: sin pestaña ni pantalla de ahorros
assert.equal(await page.locator('.bottom-nav .bnav-item', { hasText: 'Ahorros' }).count(), 0, 'sin pestaña Ahorros en navegación inferior');
assert.equal(await page.locator('.side-nav-item', { hasText: 'Ahorros' }).count(), 0, 'sin Ahorros en barra lateral');
assert.equal(await page.locator('.savings-hero, .savings-account').count(), 0, 'sin UI de ahorros');

// 2. Convertidor en Ajustes: 100 USD = 400.000 COP con tasas públicas
await goSettings();
assert.ok((await text('.converter-result')).includes('$ 400.000'), '100 USD = 400.000 COP');
let ratesLine = await text('.converter-rates-line');
assert.ok(ratesLine.includes('$ 4.000') && ratesLine.includes('$ 2.900'), 'tasas visibles: ' + ratesLine);
assert.ok((await text('.rates-status')).includes('open.er-api.com'), 'muestra la fuente pública: ' + (await text('.rates-status')));
await page.screenshot({ path: `${SHOTS}/settings-converter.png` });

// 3. Convertir entre las tres monedas e invertir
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
assert.equal(await text('.converter-amount .amount-symbol'), '$', 'el input del convertidor usa solo $');
await page.locator('#converter-from').selectOption('CAD');
await page.waitForTimeout(150);
assert.equal(await text('.converter-amount .amount-symbol'), '$', 'el input del convertidor usa solo $ también en CAD');

// 4. Editar tasas de cambio manualmente
await page.locator('.converter-edit-rates').click();
await page.waitForSelector('.rates-sheet');
const rateInputs = page.locator('.rates-sheet .amount-input input');
await rateInputs.nth(0).fill('4100');
await rateInputs.nth(1).fill('3000');
await page.locator('.rates-sheet button[type="submit"]').click();
await page.waitForSelector('.rates-sheet', { state: 'detached', timeout: 6000 });
await waitText('.toast-text', 'Tasas de cambio guardadas');
await closeToast();
ratesLine = await text('.converter-rates-line');
assert.ok(ratesLine.includes('$ 4.100') && ratesLine.includes('$ 3.000'), 'tasas manuales visibles: ' + ratesLine);
let backup = await stored();
assert.deepEqual(backup.settings.exchangeRates, { usdCop: 4100, cadCop: 3000 });
assert.equal(backup.settings.exchangeRatesSource, 'manual');
assert.equal(backup.settings.savingsAccounts, undefined, 'sin cuentas de ahorro en el respaldo');
assert.equal(backup.settings.savingsMovements, undefined, 'sin movimientos de ahorro en el respaldo');

// 5. Movimientos en USD y CAD, finanzas separadas por moneda
await addTx({ kind: 'income', currency: 'USD', amount: '200', category: 'Salario', description: 'Pago en dólares', date: '2026-12-26' });
await gotoTab(page, 'Inicio');
await waitText('.hero-month', 'USD');
await waitText('.hero-amount', 'US$ 200,00');
await addTx({ kind: 'expense', currency: 'CAD', amount: '40,50', category: 'Ocio', description: 'Cena en Canadá', date: '2026-12-26' });
await waitText('.hero-month', 'CAD');
await waitText('.hero-amount', '-CA$ 40,50');

// Conversión automática en Inicio: el mismo dinero visto en otra moneda
const filterSelect = () => page.getByLabel('Moneda de los movimientos');
const displaySelect = () => page.getByLabel('Ver montos en');

await filterSelect().selectOption('COP');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('$ 0'), 'Inicio COP sin movimientos: ' + (await text('.hero-amount')));
await filterSelect().selectOption('USD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('US$ 200,00'), 'Inicio USD conserva su balance');
await filterSelect().selectOption('CAD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('-CA$ 40,50'), 'Inicio CAD conserva su balance');

// USD -> CAD: 200 USD = 273,33 CAD con tasas 4100/3000
await filterSelect().selectOption('USD');
await page.waitForTimeout(150);
await displaySelect().selectOption('CAD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('CA$ 273,33'), '200 USD convertidos a CAD: ' + (await text('.hero-amount')));
assert.ok((await text('.conversion-note')).includes('Movimientos en USD convertidos a CAD.'), 'nota de conversión USD→CAD: ' + (await text('.conversion-note')));

// CAD -> COP: 40,50 CAD = 121.500 COP
await filterSelect().selectOption('CAD');
await page.waitForTimeout(150);
await displaySelect().selectOption('COP');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('-$ 121.500'), '40,50 CAD convertidos a COP: ' + (await text('.hero-amount')));
assert.ok((await text('.conversion-note')).includes('Movimientos en CAD convertidos a COP.'), 'nota de conversión CAD→COP');

// Todas las divisas convertidas a USD: 200 USD - 29,63 USD = 170,37 USD
await filterSelect().selectOption('ALL');
await page.waitForTimeout(150);
await displaySelect().selectOption('USD');
await page.waitForTimeout(200);
assert.ok((await text('.hero-amount')).includes('US$ 170,37'), 'total de todas las divisas en USD: ' + (await text('.hero-amount')));
assert.ok((await text('.conversion-note')).includes('Todas las divisas convertidas a USD.'), 'nota de todas las divisas');
const noOverlap = await page.evaluate(() => {
  const toolbar = document.querySelector('.month-toolbar')?.getBoundingClientRect();
  const note = document.querySelector('.conversion-note')?.getBoundingClientRect();
  return toolbar && note ? toolbar.bottom <= note.top + 0.5 : true;
});
assert.equal(noOverlap, true, 'la nota de conversión no se superpone al selector en móvil');
await page.screenshot({ path: `${SHOTS}/home-converted.png` });

// Movimientos separados por moneda y también convertidos automáticamente
await gotoTab(page, 'Movimientos');
await page.waitForSelector('.mov-summary');
await filterSelect().selectOption('USD');
await page.waitForTimeout(200);
assert.ok((await text('.mov-summary')).includes('+US$ 200,00'), 'Movimientos USD: ' + (await text('.mov-summary')));
assert.equal(await page.locator('.tx-row').count(), 1, 'un movimiento en USD');
assert.ok((await text('.mov-list')).includes('Pago en dólares'));
await filterSelect().selectOption('CAD');
await page.waitForTimeout(200);
assert.ok((await text('.mov-summary')).includes('-CA$ 40,50'), 'Movimientos CAD: ' + (await text('.mov-summary')));
assert.equal(await page.locator('.tx-row').count(), 1, 'un movimiento en CAD');
assert.ok((await text('.mov-list')).includes('Cena en Canadá'));
await filterSelect().selectOption('COP');
await page.waitForTimeout(200);
assert.equal(await page.locator('.tx-row').count(), 0, 'sin movimientos en COP');
await filterSelect().selectOption('ALL');
await displaySelect().selectOption('USD');
await page.waitForTimeout(200);
assert.equal(await page.locator('.tx-row').count(), 2, 'dos movimientos convertidos a USD');
assert.ok((await text('.mov-summary')).includes('+US$ 200,00') && (await text('.mov-summary')).includes('-US$ 29,63'), 'resumen convertido a USD: ' + (await text('.mov-summary')));
assert.ok((await text('.mov-list')).includes('US$ 29,63'), 'gasto CAD mostrado en USD');

// Análisis separado por moneda y convertido automáticamente
await gotoTab(page, 'Análisis');
await page.waitForSelector('.kpi-grid');
await filterSelect().selectOption('USD');
await page.waitForTimeout(300);
let kpis = await text('.kpi-grid');
assert.ok(kpis.includes('US$ 200,00'), 'KPI ingresos USD: ' + kpis);
await filterSelect().selectOption('CAD');
await page.waitForTimeout(300);
kpis = await text('.kpi-grid');
assert.ok(kpis.includes('CA$ 40,50'), 'KPI gastos CAD: ' + kpis);
await filterSelect().selectOption('ALL');
await displaySelect().selectOption('USD');
await page.waitForTimeout(300);
kpis = await text('.kpi-grid');
assert.ok(kpis.includes('US$ 200,00') && kpis.includes('US$ 29,63'), 'KPIs convertidos a USD: ' + kpis);

// 6. Respaldo JSON incluye monedas y tasas, sin datos de ahorros
backup = await stored();
assert.equal(backup.settings.exchangeRates.usdCop, 4100);
assert.equal(backup.settings.exchangeRatesSource, 'manual');
const usdTx = backup.transactions.find((t) => t.description === 'Pago en dólares');
const cadTx = backup.transactions.find((t) => t.description === 'Cena en Canadá');
assert.equal(usdTx.currency, 'USD');
assert.equal(usdTx.amount, 200);
assert.equal(cadTx.currency, 'CAD');
assert.equal(cadTx.amount, 40.5);

// 7. Excel: 6 hojas con Monedas (tasas y totales por moneda) y Movimientos con divisa
await goSettings();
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
assert.deepEqual(wb.worksheets.map((w) => w.name), ['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías', 'Monedas', 'Cuentas']);
const sheetText = (ws) => {
  const parts = [];
  for (let r = 1; r <= ws.rowCount; r++) for (let c = 1; c <= ws.columnCount; c++) {
    const v = ws.getCell(r, c).value;
    if (typeof v === 'string') parts.push(v);
  }
  return parts.join(' | ');
};
const monedasText = sheetText(wb.getWorksheet('Monedas'));
for (const expected of ['USD · Dólar americano', 'CAD · Dólar canadiense', 'COP · Peso colombiano', 'TOTAL GENERAL (en COP)']) {
  assert.ok(monedasText.includes(expected), `hoja Monedas debe incluir "${expected}"`);
}
assert.ok(!monedasText.includes('Ahorro'), 'la hoja Monedas no incluye ahorros');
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
const resumen = wb.getWorksheet('Resumen');
assert.equal(resumen.getCell('B7').value, 200 * 4100, 'Resumen convierte ingresos USD a COP');
assert.equal(resumen.getCell('B8').value, Math.round(40.5 * 3000), 'Resumen convierte gastos CAD a COP');

// 8. Persistencia tras recargar
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
assert.equal(await page.locator('.bottom-nav .bnav-item', { hasText: 'Ahorros' }).count(), 0, 'sin Ahorros tras recargar');
await goSettings();
ratesLine = await text('.converter-rates-line');
assert.ok(ratesLine.includes('$ 4.100') && ratesLine.includes('$ 3.000'), 'tasas persisten tras recargar: ' + ratesLine);
assert.ok((await text('.rates-status')).includes('editadas manualmente'), 'estado manual persiste: ' + (await text('.rates-status')));

// 9. Actualizar tasas desde la fuente pública
mockRates = { cop: 4200, cad: 1.4 }; // 1 USD = 4200 COP; 1 CAD = 3000 COP
await page.locator('.converter-refresh').click();
await waitText('.toast-text', 'Tasas de cambio actualizadas');
await closeToast();
const updatedBackup = await waitForRates(4200, 3000);
assert.equal(updatedBackup.settings.exchangeRatesSource, 'open.er-api.com');
ratesLine = await text('.converter-rates-line');
assert.ok(ratesLine.includes('$ 4.200') && ratesLine.includes('$ 3.000'), 'tasas públicas visibles: ' + ratesLine);
assert.ok((await text('.rates-status')).includes('open.er-api.com'), 'muestra la fuente pública: ' + (await text('.rates-status')));
await page.screenshot({ path: `${SHOTS}/settings-rates-auto.png` });

// 10. Sin conexión: se mantienen las últimas tasas guardadas
await context.setOffline(true);
await page.waitForTimeout(350);
assert.ok((await text('.rates-status')).includes('Sin conexión'), 'estado sin conexión: ' + (await text('.rates-status')));
await page.locator('.converter-refresh').click();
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
