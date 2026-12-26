import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
const context = await browser.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 2, locale: 'es-CO', timezoneId: 'America/Bogota' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
await fs.mkdir('/tmp/ruta-shots', { recursive: true });
const goTab = async (name) => {
  await page.locator('.bottom-nav .bnav-item', { hasText: name }).click();
  await page.waitForTimeout(350);
};
await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');

// 1. Ingreso general + gasto, sin Uber
await page.getByRole('button', { name: /Registrar ingreso/i }).first().click();
await page.waitForSelector('.tx-sheet');
await page.locator('.tx-sheet .cat-chip', { hasText: 'Salario' }).click();
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0, 'Salario no muestra campos de Uber');
await page.locator('.tx-sheet .amount-field input').fill('500000');
await page.locator('.tx-sheet .method-chip', { hasText: 'Transferencia' }).click();
await page.locator('.tx-sheet input[maxlength="140"]').fill('Quincena');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(300);
const recentGeneral = await text('.recent-card');
assert.ok(recentGeneral.includes('Quincena') && recentGeneral.includes('$ 500.000'), 'recientes: ' + recentGeneral);
await text('.home-grid');
assert.equal(await page.locator('.home-grid .income-main-card').count(), 0, 'Inicio sin tarjeta detallada de ingresos');
assert.equal(await page.locator('.home-grid .income-uber-panel').count(), 0, 'Inicio sin panel de Uber');

// Gasto general
await page.locator('.fab').click();
await page.locator('.quick-option-expense').click();
await page.waitForSelector('.tx-sheet');
await page.locator('.tx-sheet .amount-field input').fill('30000');
await page.locator('.tx-sheet input[maxlength="140"]').fill('Mercado');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(350);
assert.ok((await text('.hero-stats')).includes('+$ 500.000') && (await text('.hero-stats')).includes('-$ 30.000'));
const homeAfterExpense = await text('.recent-card');
assert.ok(homeAfterExpense.includes('Mercado') && homeAfterExpense.includes('-$ 30.000'), 'gasto en recientes: ' + homeAfterExpense);

// 2. Insights sin Uber: tarjeta de rendimiento debe invitar a registrar, no romper
await goTab('Análisis');
await page.waitForTimeout(400);
const perfEmpty = await text('.uber-perf-card');
assert.ok(perfEmpty.includes('Sin ingresos de Uber en diciembre de 2026') && perfEmpty.includes('Registrar Uber'), 'tarjeta Uber vacía: ' + perfEmpty);
const budgetEmpty = await text('.insights-budget');
assert.ok(budgetEmpty.includes('Presupuesto mensual') && budgetEmpty.includes('Definir presupuesto'), 'presupuesto vacío en Análisis: ' + budgetEmpty);
await goTab('Inicio');
await page.waitForTimeout(250);

// 3. Quick "Viaje de Uber": la categoría Uber está preseleccionada y no pide viajes/horas
await page.locator('.fab').click();
await page.waitForSelector('.quick-add-sheet');
const quickText = await text('.quick-add-sheet');
assert.ok(quickText.indexOf('Ingreso') < quickText.indexOf('Viaje de Uber'), 'primero lo general, luego Uber');
await page.locator('.quick-option-uber').click();
await page.waitForSelector('.tx-sheet');
assert.equal(await page.locator('.tx-sheet .cat-chip.is-selected', { hasText: 'Uber' }).count(), 1, 'Uber preseleccionada');
await page.locator('.tx-sheet .amount-field input').fill('185000');
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0, 'sin campo Viajes');
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 6,5"]').count(), 0, 'sin campo Horas');
assert.ok((await text('.tx-sheet')).includes('cuenta como un viaje'), 'pista de conteo automático');
await page.locator('.tx-sheet input[maxlength="140"]').fill('Turno de la noche');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(350);
await text('.home-grid');
assert.equal(await page.locator('.home-grid .income-uber-panel').count(), 0, 'Inicio sigue simple, sin panel de Uber');
await goTab('Análisis');
await page.waitForTimeout(400);
let perfText = await text('.uber-perf-card');
for (const expected of ['GANANCIA REAL DE UBER', '$ 185.000', 'Viajes 1', '$ 185.000', '100%']) {
  assert.ok(perfText.includes(expected), `rendimiento Uber debe incluir "${expected}" → ${perfText}`);
}
assert.ok(!perfText.includes('Horas') && !perfText.includes('por hora'), 'sin horas: ' + perfText);
let mixText = await text('.income-mix-list');
assert.ok(mixText.includes('Uber') && mixText.includes('$ 185.000') && mixText.includes('27%'), 'mix Uber: ' + mixText);
assert.ok(mixText.includes('Otros ingresos') && mixText.includes('$ 500.000') && mixText.includes('73%'), 'mix otros: ' + mixText);
await goTab('Inicio');
await page.waitForTimeout(250);

// 4. Editar el salario y convertirlo en Uber: se guarda como un viaje más
await page.locator('.bottom-nav .bnav-item', { hasText: 'Movimientos' }).click();
await page.waitForTimeout(300);
await page.locator('.tx-row', { hasText: 'Quincena' }).click();
await page.waitForSelector('.tx-sheet');
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0);
await page.locator('.tx-sheet .cat-chip', { hasText: 'Uber' }).click();
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0, 'Uber no pide viajes');
assert.ok((await text('.tx-sheet')).includes('cuenta como un viaje'), 'pista de viaje automático');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(400);
await goTab('Inicio');
await page.waitForTimeout(250);
assert.ok((await text('.recent-card')).includes('Quincena'), 'Quincena sigue en recientes');
assert.equal(await page.locator('.home-grid .income-main-card').count(), 0, 'Inicio simple tras editar');
await goTab('Análisis');
await page.waitForTimeout(450);
perfText = await text('.uber-perf-card');
for (const expected of ['$ 685.000', 'Viajes 2', '$ 342.500', '100%']) {
  assert.ok(perfText.includes(expected), `Uber tras convertir debe incluir "${expected}" → ${perfText}`);
}
mixText = await text('.income-mix-list');
assert.ok(mixText.includes('Uber') && mixText.includes('$ 685.000') && mixText.includes('100%'), 'todo Uber: ' + mixText);
assert.ok(mixText.includes('Otros ingresos') && mixText.includes('$ 0') && mixText.includes('0%'), 'sin otros ingresos: ' + mixText);
// Guardado en localStorage coherente
const backup = await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')));
const quincena = backup.transactions.find((t) => t.description === 'Quincena');
assert.equal(quincena.category, 'uber_viajes');
assert.equal(quincena.source, 'uber');
assert.equal(quincena.trips, undefined);
assert.equal(quincena.hours, undefined);

// 5. Convertir el Uber de vuelta a "Bonos": baja el número de viajes y el total Uber
await page.locator('.bottom-nav .bnav-item', { hasText: 'Movimientos' }).click();
await page.waitForTimeout(300);
await page.locator('.tx-row', { hasText: 'Turno de la noche' }).click();
await page.waitForSelector('.tx-sheet');
await page.locator('.tx-sheet .cat-chip', { hasText: 'Bonos' }).click();
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0, 'Bonos no muestra campos de Uber');
assert.ok(!(await text('.tx-sheet')).includes('cuenta como un viaje'), 'sin pista de viaje en Bonos');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(400);
await goTab('Análisis');
await page.waitForTimeout(450);
perfText = await text('.uber-perf-card');
for (const expected of ['$ 500.000', 'Viajes 1', '$ 500.000', '100%']) {
  assert.ok(perfText.includes(expected), `Uber restante debe incluir "${expected}" → ${perfText}`);
}
mixText = await text('.income-mix-list');
assert.ok(mixText.includes('Uber') && mixText.includes('$ 500.000') && mixText.includes('73%'), 'mix tras Bonos: ' + mixText);
assert.ok(mixText.includes('Otros ingresos') && mixText.includes('$ 185.000') && mixText.includes('27%'), 'otros tras Bonos: ' + mixText);
await goTab('Inicio');
await page.waitForTimeout(300);
const recentMixed = await text('.recent-card');
assert.ok(recentMixed.includes('Turno de la noche') && recentMixed.includes('+$ 185.000'), 'recientes mixtos: ' + recentMixed);
assert.equal(await page.locator('.home-grid .income-uber-panel').count(), 0, 'Inicio sin panel de Uber al final');
// el gasto "Mercado" sigue siendo personal
const mercado = backup.transactions.find((t) => t.description === 'Mercado');
assert.equal(mercado.type, 'expense');
assert.equal(mercado.scope, 'personal');
const backup2 = await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')));
const noche = backup2.transactions.find((t) => t.description === 'Turno de la noche');
assert.equal(noche.category, 'bonos');
assert.equal(noche.source, 'other');
assert.equal(noche.trips, undefined);
assert.equal(noche.hours, undefined);
await page.waitForTimeout(3300);
await page.screenshot({ path: '/tmp/ruta-shots/v2-generic-flow.png' });
assert.deepEqual(errors, []);
await browser.close();
console.log('✅ GENERAL FLOW OK (' + (process.env.BROWSER || 'chromium') + ')');
