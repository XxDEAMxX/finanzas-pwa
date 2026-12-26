import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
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

// Tasas fijas para que las conversiones sean deterministas.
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

const goSettings = async () => {
  await gotoTab(page, 'Ajustes');
  await page.waitForSelector('.fixed-expenses-card');
};
const addFixedExpense = async (category, amount) => {
  await page.locator('.fixed-expenses-card').getByRole('button', { name: 'Agregar' }).click();
  await page.waitForSelector('.fixed-expense-sheet');
  await page.locator('.fixed-expense-sheet select').selectOption({ label: category });
  await page.locator('.fixed-expense-sheet .amount-input input').fill(String(amount));
  await page.locator('.fixed-expense-sheet button[type="submit"]').click();
  await page.waitForSelector('.fixed-expense-sheet', { state: 'detached', timeout: 6000 });
  await waitText('.toast-text', 'Gasto fijo agregado');
  await closeToast();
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
  if (date) await page.locator('.tx-sheet input[type="date"]').fill(date);
  if (description) await page.locator('.tx-sheet input[maxlength="140"]').fill(description);
  await page.locator('.tx-sheet button[type="submit"]').click();
  await page.waitForSelector('.tx-sheet', { state: 'detached', timeout: 6000 });
  await page.waitForTimeout(200);
  await closeToast();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');

// 1. Configurar presupuesto mensual y gastos fijos
await goSettings();
await page.locator('#settings-budget').fill('1200000');
await page.getByRole('button', { name: 'Guardar preferencias' }).click();
await waitText('.toast-text', 'Preferencias guardadas');
await closeToast();

assert.ok((await text('.fixed-expenses-card')).includes('Sin gastos fijos.'));
await addFixedExpense('Arriendo / Hogar', 450000);
await addFixedExpense('Servicios', 80000);
await addFixedExpense('Transporte', 120000);
assert.equal(await page.locator('.fixed-expense-row').count(), 3, 'tres gastos fijos');
let fixedText = await text('.fixed-expenses-card');
assert.ok(fixedText.includes('Total fijo mensual') && fixedText.includes('$ 650.000'), 'total fijo: ' + fixedText);

// Editar un gasto fijo
await page.getByRole('button', { name: 'Editar gasto fijo Servicios' }).click();
await page.waitForSelector('.fixed-expense-sheet');
await page.locator('.fixed-expense-sheet .amount-input input').fill('100000');
await page.locator('.fixed-expense-sheet button[type="submit"]').click();
await page.waitForSelector('.fixed-expense-sheet', { state: 'detached', timeout: 6000 });
await waitText('.toast-text', 'Gasto fijo actualizado');
await closeToast();
fixedText = await text('.fixed-expenses-card');
assert.ok(fixedText.includes('$ 100.000') && fixedText.includes('$ 670.000'), 'total fijo tras editar: ' + fixedText);

// Agregar y eliminar un gasto fijo
await addFixedExpense('Ocio', 50000);
assert.equal(await page.locator('.fixed-expense-row').count(), 4, 'cuatro gastos fijos');
await page.getByRole('button', { name: 'Eliminar gasto fijo Ocio' }).click();
await waitText('.toast-text', 'Gasto fijo eliminado');
await closeToast();
assert.equal(await page.locator('.fixed-expense-row').count(), 3, 'tres gastos fijos tras eliminar');
fixedText = await text('.fixed-expenses-card');
assert.ok(fixedText.includes('$ 670.000'), 'total fijo tras eliminar: ' + fixedText);
await page.screenshot({ path: `${SHOTS}/budget-fixed-settings.png` });

// 2. Registrar gastos del mes: arriendo completo, servicios parcial y alimentación variable
await gotoTab(page, 'Inicio');
await addTx({ kind: 'expense', amount: '450000', category: 'Arriendo / Hogar', method: 'Banco', description: 'Arriendo', date: '2026-12-26' });
await addTx({ kind: 'expense', amount: '40000', category: 'Servicios', method: 'Banco', description: 'Energía', date: '2026-12-26' });
await addTx({ kind: 'expense', amount: '200000', category: 'Alimentación', method: 'Efectivo', description: 'Mercado', date: '2026-12-26' });

// 3. Inicio: presupuesto, libre y avance de gastos fijos
await page.waitForSelector('.home-expenses-card');
const homeCard = await text('.home-expenses-card');
for (const expected of [
  'Gastado $ 690.000 de $ 1.200.000',
  'Libre $ 510.000',
  'Gastos fijos $ 490.000 de $ 670.000',
  'Arriendo / Hogar',
  'Pagado',
  'Servicios',
  'Parcial',
  'Transporte',
  'Pendiente',
  'Total gastos',
  '$ 690.000',
]) {
  assert.ok(homeCard.includes(expected), `Inicio debe incluir "${expected}" → ${homeCard}`);
}
await page.locator('.home-expenses-card').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: `${SHOTS}/budget-home.png` });

// 4. Análisis: detalle del presupuesto y gastos fijos
await gotoTab(page, 'Análisis');
await page.waitForSelector('.insights-budget');
const budgetText = await text('.insights-budget');
for (const expected of [
  'Presupuesto mensual',
  '$ 690.000',
  'de $ 1.200.000',
  'Libre',
  '$ 510.000',
  'Gastos fijos',
  '$ 490.000 de $ 670.000',
  'Arriendo / Hogar',
  'Servicios',
  'Transporte',
  'Pagado',
  'Parcial',
  'Pendiente',
  'Falta por pagar',
  '$ 180.000',
  'Gastos fijos pagados',
  'Otros gastos',
  '$ 200.000',
  'Total gastado',
]) {
  assert.ok(budgetText.includes(expected), `Análisis debe incluir "${expected}" → ${budgetText}`);
}
await page.locator('.insights-budget').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: `${SHOTS}/budget-insights.png` });

// 5. Respaldo y persistencia
let backup = await stored();
assert.equal(backup.settings.monthlyBudget, 1200000);
assert.equal(backup.settings.fixedExpenses.length, 3);
assert.deepEqual(
  backup.settings.fixedExpenses.map((item) => item.categoryId).sort(),
  ['arriendo', 'servicios', 'transporte'],
);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.screen');
await goSettings();
assert.equal(await page.locator('.fixed-expense-row').count(), 3, 'gastos fijos persisten');
assert.ok((await text('.fixed-expenses-card')).includes('$ 670.000'), 'total fijo persiste');
await gotoTab(page, 'Análisis');
await page.waitForSelector('.insights-budget');
assert.ok((await text('.insights-budget')).includes('$ 510.000'), 'presupuesto persiste tras recargar');

assert.deepEqual(errors, [], 'Errores de consola: ' + JSON.stringify(errors));
console.log('errors:', errors);
console.log(`✅ BUDGET FLOW OK (${process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'})`);
await browser.close();
