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
const closeToast = async () => {
  const btn = page.locator('.toast-close');
  if (await btn.count()) {
    await btn.first().click();
    await page.waitForTimeout(120);
  }
};

// Tasas fijas para que las conversiones de la prueba sean deterministas.
const rateUpdateUnix = Math.floor(Date.now() / 1000);
await page.route(/open\.er-api\.com|exchangerate-api\.com|currency-api/, async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      result: 'success',
      base_code: 'USD',
      time_last_update_unix: rateUpdateUnix,
      rates: { USD: 1, COP: 4000, CAD: 1.3793103448 },
    }),
  });
});

const goAccounts = async () => {
  await gotoTab(page, 'Cuentas');
  await page.waitForSelector('.accounts-hero');
};
const accountCard = (name) => page.locator('.account-card').filter({ hasText: name }).first();
const openTransfer = async (name) => {
  await accountCard(name).getByRole('button', { name: 'Transferir' }).click();
  await page.waitForSelector('.transfer-sheet');
  await page.waitForTimeout(150);
};
const openAdjust = async (name) => {
  await accountCard(name).getByRole('button', { name: 'Ajustar saldo' }).click();
  await page.waitForSelector('.adjust-sheet');
  await page.waitForTimeout(150);
};
const submitSheet = async (selector, toast) => {
  await page.locator(`${selector} button[type="submit"]`).click();
  await page.waitForSelector(selector, { state: 'detached', timeout: 6000 });
  if (toast) {
    await waitText('.toast-text', toast);
    await closeToast();
  }
};
const adjustBalance = async (name, target, note = '') => {
  await openAdjust(name);
  await page.locator('.adjust-sheet .amount-field input').fill(String(target));
  if (note) await page.locator('.adjust-sheet input[maxlength="120"]').fill(note);
  await submitSheet('.adjust-sheet', 'Saldo ajustado');
};
const transfer = async (from, to, amount, note = '') => {
  await openTransfer(from);
  await page.locator('.transfer-sheet select').nth(0).selectOption({ label: from });
  await page.locator('.transfer-sheet select').nth(1).selectOption({ label: to });
  await page.locator('.transfer-sheet .amount-field input').fill(String(amount));
  if (note) await page.locator('.transfer-sheet input[maxlength="120"]').fill(note);
  await submitSheet('.transfer-sheet', 'Transferencia registrada');
};
const addTx = async ({ kind, amount, category, method, description, date }) => {
  await page.locator('.fab').click();
  await page.waitForSelector('.quick-add-sheet');
  await page.locator(`.quick-option-${kind}`).click();
  await page.waitForSelector('.tx-sheet');
  await page.waitForTimeout(150);
  await page.locator('.tx-sheet .cat-chip').filter({ hasText: category }).first().click();
  await page.locator('.tx-sheet .amount-field input').fill(String(amount));
  await page.locator('.tx-sheet .method-chip', { hasText: method }).first().click();
  if (description === 'Pago PayPal') await page.screenshot({ path: `${SHOTS}/tx-account-chips.png` });
  if (date) await page.locator('.tx-sheet input[type="date"]').fill(date);
  if (description) await page.locator('.tx-sheet input[maxlength="140"]').fill(description);
  await page.locator('.tx-sheet button[type="submit"]').click();
  await page.waitForSelector('.tx-sheet', { state: 'detached', timeout: 6000 });
  await page.waitForTimeout(200);
  await closeToast();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');

// 1. Cuentas: efectivo + plataformas (Nu incluida), todo en cero al inicio
await goAccounts();
assert.equal(await page.locator('.account-card').count(), 6, 'seis cuentas: Efectivo, Nu, Nequi, Daviplata, Banco y Otro');
const cardsText = await text('.account-card-list');
for (const expected of ['Efectivo', 'Nu', 'Nequi', 'Daviplata', 'Banco', 'Otro']) {
  assert.ok(cardsText.includes(expected), `cuenta "${expected}" visible`);
}
assert.ok((await text('.accounts-hero')).includes('$ 0'), 'dinero total inicial en 0');
const firstTile = await text('.accounts-currency-tile');
assert.ok(firstTile.includes('COP') && firstTile.includes('$ 0'), 'tarjeta de divisa con símbolo: ' + firstTile);
const heroInitial = await text('.accounts-hero');
assert.ok(!heroInitial.includes('US$') && !heroInitial.includes('CA$'), 'sin US$ ni CA$ en Cuentas: ' + heroInitial);
assert.ok((await text('.accounts-split')).includes('En físico') && (await text('.accounts-split')).includes('En cuentas'), 'resumen físico vs cuentas');
await page.screenshot({ path: `${SHOTS}/accounts-empty.png` });

// 2. Ajustar saldos reales: Efectivo 200.000 y Nu 300.000
await adjustBalance('Efectivo', 200000, 'Saldo inicial');
await adjustBalance('Nu', 300000, 'Saldo inicial');
assert.ok((await text('.accounts-hero')).includes('$ 500.000'), 'total tras saldos iniciales: ' + (await text('.accounts-hero')));
let splitText = await text('.accounts-split');
assert.ok(splitText.includes('$ 200.000') && splitText.includes('$ 300.000'), 'físico vs cuentas: ' + splitText);
const efectivoInicial = await accountCard('Efectivo').innerText();
assert.ok(efectivoInicial.includes('COP') && efectivoInicial.includes('$ 200.000'), 'saldo Efectivo con símbolo: ' + efectivoInicial);
const nuInicial = await accountCard('Nu').innerText();
assert.ok(nuInicial.includes('COP') && nuInicial.includes('$ 300.000'), 'saldo Nu con símbolo: ' + nuInicial);

// 3. Ingreso recibido en Nu y gasto pagado en efectivo
await addTx({ kind: 'income', amount: '150000', category: 'Salario', method: 'Nu', description: 'Pago cliente', date: '2026-12-26' });
await goAccounts();
assert.ok((await accountCard('Nu').innerText()).includes('450.000'), 'Nu suma el ingreso: ' + (await accountCard('Nu').innerText()));
assert.ok((await text('.accounts-hero')).includes('$ 650.000'), 'total tras ingreso: ' + (await text('.accounts-hero')));
await addTx({ kind: 'expense', amount: '20000', category: 'Alimentación', method: 'Efectivo', description: 'Almuerzo', date: '2026-12-26' });
await goAccounts();
assert.ok((await accountCard('Efectivo').innerText()).includes('180.000'), 'Efectivo resta el gasto: ' + (await accountCard('Efectivo').innerText()));
assert.ok((await text('.accounts-hero')).includes('$ 630.000'), 'total tras gasto: ' + (await text('.accounts-hero')));

// 4. Mover dinero: efectivo → Nu y Nu → efectivo (no cambia el total)
await transfer('Efectivo', 'Nu', '50000', 'Paso a Nu');
assert.ok((await accountCard('Efectivo').innerText()).includes('130.000'), 'Efectivo tras transferir a Nu');
assert.ok((await accountCard('Nu').innerText()).includes('500.000'), 'Nu tras recibir efectivo');
assert.ok((await text('.accounts-hero')).includes('$ 630.000'), 'la transferencia no cambia el total');
await transfer('Nu', 'Efectivo', '30000', 'Retiro a efectivo');
assert.ok((await accountCard('Efectivo').innerText()).includes('160.000'), 'Efectivo tras retiro de Nu');
assert.ok((await accountCard('Nu').innerText()).includes('470.000'), 'Nu tras enviar a efectivo');
assert.ok((await text('.accounts-hero')).includes('$ 630.000'), 'total sigue igual tras transferencias');
splitText = await text('.accounts-split');
assert.ok(splitText.includes('$ 160.000') && splitText.includes('$ 470.000'), 'físico vs cuentas tras transferencias: ' + splitText);
// 4b. Inicio: dinero total de todas las divisas convertido a la moneda elegida
await gotoTab(page, 'Inicio');
await page.getByLabel('Ver montos en').selectOption('USD');
await page.waitForTimeout(300);
let moneyCard = await text('.home-money-card');
assert.ok(moneyCard.includes('US$ 157,50'), 'dinero total en USD: ' + moneyCard);
assert.ok(moneyCard.includes('En físico: US$ 40,00') && moneyCard.includes('En cuentas: US$ 117,50'), 'físico vs cuentas en USD: ' + moneyCard);
await page.getByLabel('Ver montos en').selectOption('CAD');
await page.waitForTimeout(300);
moneyCard = await text('.home-money-card');
assert.ok(moneyCard.includes('CA$ 217,24'), 'dinero total en CAD: ' + moneyCard);
await page.getByLabel('Ver montos en').selectOption('COP');
await page.waitForTimeout(200);
await goAccounts();

await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/accounts-top.png` });
await page.evaluate(() => window.scrollTo(0, 560));
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/accounts-cards.png` });

// 5. Trazabilidad: ingresos, gastos, transferencias y ajustes
const historyText = await text('.account-history-card');
for (const expected of ['Transferencia Efectivo → Nu', 'Transferencia Nu → Efectivo', 'Salario', 'Alimentación', 'Ajuste de saldo', 'Paso a Nu', 'Retiro a efectivo']) {
  assert.ok(historyText.includes(expected), `historial debe incluir "${expected}"`);
}
await page.locator('#account-history-filter').selectOption('nu');
await page.waitForTimeout(200);
const nuHistory = await text('.account-movement-list');
assert.ok(nuHistory.includes('Transferencia Efectivo → Nu') && nuHistory.includes('+$ 50.000'), 'Nu recibe transferencia: ' + nuHistory);
assert.ok(nuHistory.includes('Transferencia Nu → Efectivo') && nuHistory.includes('-$ 30.000'), 'Nu envía transferencia: ' + nuHistory);
assert.ok(nuHistory.includes('Salario') && nuHistory.includes('+$ 150.000'), 'Nu incluye ingreso');
assert.ok(!nuHistory.includes('Almuerzo'), 'el filtro Nu no muestra gastos de efectivo');
await page.locator('.account-history-card').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: `${SHOTS}/accounts-history.png` });

// 6. Validaciones: no transferir más del saldo disponible ni ajustar al mismo saldo
await openTransfer('Efectivo');
await page.locator('.transfer-sheet .amount-field input').fill('999999');
await page.locator('.transfer-sheet button[type="submit"]').click();
await waitText('.transfer-sheet .form-error', 'No tienes saldo suficiente en Efectivo ($ 160.000).');
assert.equal(await page.locator('.transfer-sheet').count(), 1, 'la hoja sigue abierta');
await page.locator('.transfer-sheet .icon-btn[aria-label="Cerrar"]').click();
await page.waitForSelector('.transfer-sheet', { state: 'detached' });
await openAdjust('Nu');
await page.locator('.adjust-sheet button[type="submit"]').click();
await waitText('.adjust-sheet .form-error', 'El saldo ya es ese');
await page.locator('.adjust-sheet .icon-btn[aria-label="Cerrar"]').click();
await page.waitForSelector('.adjust-sheet', { state: 'detached' });

// 7. Respaldo JSON: transferencias, ajustes y método Nu
let backup = await stored();
assert.equal(backup.settings.accountTransfers.length, 2, 'dos transferencias en el respaldo');
assert.equal(backup.settings.accountAdjustments.length, 2, 'dos ajustes en el respaldo');
const nuTx = backup.transactions.find((t) => t.description === 'Pago cliente');
assert.equal(nuTx.paymentMethod, 'nu');
assert.equal(nuTx.amount, 150000);
const lunchTx = backup.transactions.find((t) => t.description === 'Almuerzo');
assert.equal(lunchTx.paymentMethod, 'efectivo');

// 8. Excel: hoja Cuentas con saldos, transferencias y ajustes
await gotoTab(page, 'Ajustes');
await page.getByRole('button', { name: /Exportar a Excel/i }).click();
await page.waitForSelector('.export-ready-sheet', { timeout: 15000 });
const [xlsxDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.locator('.export-ready-sheet a.btn').click(),
]);
const xlsxPath = `${SHOTS}/accounts.xlsx`;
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
const cuentasText = sheetText(wb.getWorksheet('Cuentas'));
for (const expected of ['Efectivo', 'Nu', 'TOTAL EN FÍSICO (COP)', 'TOTAL EN CUENTAS (COP)', 'TOTAL GENERAL (COP)', 'Paso a Nu', 'Retiro a efectivo', 'Saldo inicial']) {
  assert.ok(cuentasText.includes(expected), `hoja Cuentas debe incluir "${expected}"`);
}
const movText = sheetText(wb.getWorksheet('Movimientos'));
assert.ok(movText.includes('Nu') && movText.includes('Pago cliente'), 'Movimientos incluye el ingreso por Nu');

// 9. Persistencia tras recargar
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
await goAccounts();
assert.ok((await accountCard('Efectivo').innerText()).includes('160.000'), 'Efectivo persiste');
assert.ok((await accountCard('Nu').innerText()).includes('470.000'), 'Nu persiste');
assert.ok((await text('.accounts-hero')).includes('$ 630.000'), 'total persiste');
assert.ok((await text('.account-history-card')).includes('Transferencia Efectivo → Nu'), 'trazabilidad persiste');

// 10. Crear cuenta personalizada (PayPal), usarla, editarla y eliminarla
await page.getByRole('button', { name: 'Nueva cuenta' }).click();
await page.waitForSelector('.account-sheet');
await page.locator('.account-sheet input[maxlength="32"]').fill('Nu');
await page.locator('.account-sheet button[type="submit"]').click();
await waitText('.account-sheet .form-error', 'Ya existe una cuenta con ese nombre.');
await page.locator('.account-sheet input[maxlength="32"]').fill('PayPal');
await page.screenshot({ path: `${SHOTS}/account-sheet.png` });
await page.locator('.account-sheet button[type="submit"]').click();
await page.waitForSelector('.account-sheet', { state: 'detached', timeout: 6000 });
await waitText('.toast-text', 'Cuenta “PayPal” creada');
await closeToast();
assert.equal(await page.locator('.account-card').count(), 7, 'siete cuentas tras crear PayPal');
assert.ok((await accountCard('PayPal').innerText()).includes('0'), 'PayPal inicia en 0');

await addTx({ kind: 'income', amount: '100000', category: 'Salario', method: 'PayPal', description: 'Pago PayPal', date: '2026-12-26' });
await goAccounts();
assert.ok((await accountCard('PayPal').innerText()).includes('100.000'), 'PayPal recibe ingreso: ' + (await accountCard('PayPal').innerText()));
assert.ok((await text('.accounts-hero')).includes('$ 730.000'), 'total con PayPal: ' + (await text('.accounts-hero')));

await transfer('PayPal', 'Nu', '40000', 'De PayPal a Nu');
assert.ok((await accountCard('PayPal').innerText()).includes('60.000'), 'PayPal tras transferir: ' + (await accountCard('PayPal').innerText()));
assert.ok((await accountCard('Nu').innerText()).includes('510.000'), 'Nu tras recibir de PayPal: ' + (await accountCard('Nu').innerText()));
assert.ok((await text('.accounts-hero')).includes('$ 730.000'), 'el total sigue en 730.000 tras transferir');

await page.getByRole('button', { name: 'Editar cuenta PayPal' }).click();
await page.waitForSelector('.account-sheet');
assert.ok((await text('.account-sheet .sheet-title')).includes('Editar cuenta'));
await page.locator('.account-sheet input[maxlength="32"]').fill('PayPal Personal');
await page.locator('.account-sheet button[type="submit"]').click();
await page.waitForSelector('.account-sheet', { state: 'detached', timeout: 6000 });
await waitText('.toast-text', 'Cuenta “PayPal Personal” actualizada');
await closeToast();
assert.ok((await accountCard('PayPal Personal').innerText()).includes('60.000'), 'cuenta editada conserva saldo');
const historyAfterEdit = await text('.account-history-card');
assert.ok(historyAfterEdit.includes('Pago PayPal') && historyAfterEdit.includes('PayPal Personal'), 'historial usa el nuevo nombre');

backup = await stored();
assert.equal(backup.settings.customAccounts.length, 1);
const customAcc = backup.settings.customAccounts[0];
assert.match(customAcc.id, /^acc_/);
assert.equal(customAcc.name, 'PayPal Personal');
const paypalTx = backup.transactions.find((t) => t.description === 'Pago PayPal');
assert.equal(paypalTx.accountId, customAcc.id);
assert.equal(paypalTx.paymentMethod, 'otro');
assert.ok(backup.settings.accountTransfers.some((t) => t.fromAccountId === customAcc.id && t.toAccountId === 'nu'));

await page.getByRole('button', { name: 'Eliminar cuenta PayPal Personal' }).click();
await page.waitForSelector('.confirm-dialog');
const deleteText = await text('.confirm-dialog');
assert.ok(deleteText.includes('PayPal Personal') && deleteText.includes('“Otro”'), 'confirmación de borrado: ' + deleteText);
await page.locator('.confirm-dialog').getByRole('button', { name: 'Eliminar cuenta' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await waitText('.toast-text', 'Cuenta “PayPal Personal” eliminada');
await closeToast();
assert.equal(await page.locator('.account-card').count(), 6, 'vuelve a seis cuentas');
assert.ok((await accountCard('Otro').innerText()).includes('60.000'), 'saldo de PayPal pasa a Otro: ' + (await accountCard('Otro').innerText()));
assert.ok((await accountCard('Nu').innerText()).includes('510.000'), 'Nu conserva lo recibido');
assert.ok((await text('.accounts-hero')).includes('$ 730.000'), 'el total se conserva tras eliminar');
assert.ok((await text('.account-history-card')).includes('Transferencia Otro → Nu'), 'la transferencia queda en Otro');
backup = await stored();
assert.equal(backup.settings.customAccounts.length, 0);
const movedTx = backup.transactions.find((t) => t.description === 'Pago PayPal');
assert.equal(movedTx.accountId, 'otro');
assert.equal(movedTx.paymentMethod, 'otro');
assert.ok(backup.settings.accountTransfers.some((t) => t.fromAccountId === 'otro' && t.toAccountId === 'nu' && t.amount === 40000));

assert.deepEqual(errors, [], 'Errores de consola: ' + JSON.stringify(errors));
console.log('errors:', errors);
console.log(`✅ ACCOUNTS FLOW OK (${process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'})`);
await browser.close();
