import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright';
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
const context = await browser.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 2, locale: 'es-CO', timezoneId: 'America/Bogota' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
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
let incomeCard = await text('.income-main-card');
assert.ok(incomeCard.includes('Salario') && incomeCard.includes('$ 500.000'), 'tarjeta general: ' + incomeCard);
assert.ok(incomeCard.includes('¿Ganas con Uber?'), 'debe mostrar invitación a Uber: ' + incomeCard);
assert.ok(!incomeCard.includes('Ganancia real'), 'sin panel de Uber sin datos');

// Gasto general
await page.locator('.fab').click();
await page.locator('.quick-option-expense').click();
await page.waitForSelector('.tx-sheet');
await page.locator('.tx-sheet .amount-field input').fill('30000');
await page.locator('.tx-sheet input[maxlength="140"]').fill('Mercado');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(350);

// 2. Insights sin Uber: tarjeta de rendimiento debe invitar a registrar, no romper
await page.locator('.bottom-nav .bnav-item', { hasText: 'Análisis' }).click();
await page.waitForTimeout(600);
const perfEmpty = await text('.uber-perf-card');
assert.ok(perfEmpty.includes('Sin ingresos de Uber en diciembre de 2026') && perfEmpty.includes('Registrar Uber'), 'tarjeta Uber vacía: ' + perfEmpty);
await page.locator('.bottom-nav .bnav-item', { hasText: 'Inicio' }).click();
await page.waitForTimeout(350);

// 3. Quick "Ingreso de Uber": la categoría Uber está preseleccionada y muestra Viajes/Horas
await page.locator('.fab').click();
await page.waitForSelector('.quick-add-sheet');
const quickText = await text('.quick-add-sheet');
assert.ok(quickText.indexOf('Ingreso') < quickText.indexOf('Ingreso de Uber'), 'primero lo general, luego Uber');
await page.locator('.quick-option-uber').click();
await page.waitForSelector('.tx-sheet');
assert.equal(await page.locator('.tx-sheet .cat-chip.is-selected', { hasText: 'Uber' }).count(), 1, 'Uber preseleccionada');
await page.locator('.tx-sheet .amount-field input').fill('185000');
await page.locator('.tx-sheet input[placeholder="Ej: 12"]').fill('10');
await page.locator('.tx-sheet input[placeholder="Ej: 6,5"]').fill('4');
await page.locator('.tx-sheet input[maxlength="140"]').fill('Turno de la noche');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(350);
incomeCard = await text('.income-main-card');
assert.ok(incomeCard.includes('Ganancia real') && incomeCard.includes('$ 685.000') && incomeCard.includes('10 viajes'), 'panel Uber: ' + incomeCard);
assert.ok(!incomeCard.includes('¿Ganas con Uber?'), 'desaparece invitación');

// 4. Editar el salario y convertirlo en Uber: aparecen campos, se guarda origen Uber
await page.locator('.bottom-nav .bnav-item', { hasText: 'Movimientos' }).click();
await page.waitForTimeout(300);
await page.locator('.tx-row', { hasText: 'Quincena' }).click();
await page.waitForSelector('.tx-sheet');
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0);
await page.locator('.tx-sheet .cat-chip', { hasText: 'Uber' }).click();
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 1, 'campos Uber al elegir categoría');
await page.locator('.tx-sheet input[placeholder="Ej: 12"]').fill('20');
await page.locator('.tx-sheet input[placeholder="Ej: 6,5"]').fill('5');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(400);
await page.locator('.bottom-nav .bnav-item', { hasText: 'Inicio' }).click();
await page.waitForTimeout(400);
incomeCard = await text('.income-main-card');
assert.ok(incomeCard.includes('$ 685.000') && incomeCard.includes('30 viajes · 9 h') && incomeCard.includes('$ 22.833') && incomeCard.includes('$ 76.111'), 'Uber tras convertir: ' + incomeCard);
assert.ok(incomeCard.includes('$ 685.000') && !incomeCard.includes('Salario'), 'ya no hay salario: ' + incomeCard);
// Guardado en localStorage coherente
const backup = await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')));
const quincena = backup.transactions.find((t) => t.description === 'Quincena');
assert.equal(quincena.category, 'uber_viajes');
assert.equal(quincena.source, 'uber');
assert.equal(quincena.trips, 20);
assert.equal(quincena.hours, 5);

// 5. Convertir el Uber de vuelta a "Bonos": desaparecen viajes/horas y baja el total Uber
await page.locator('.bottom-nav .bnav-item', { hasText: 'Movimientos' }).click();
await page.waitForTimeout(300);
await page.locator('.tx-row', { hasText: 'Turno de la noche' }).click();
await page.waitForSelector('.tx-sheet');
await page.locator('.tx-sheet .cat-chip', { hasText: 'Bonos' }).click();
assert.equal(await page.locator('.tx-sheet input[placeholder="Ej: 12"]').count(), 0, 'Bonos no muestra campos de Uber');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(400);
await page.locator('.bottom-nav .bnav-item', { hasText: 'Inicio' }).click();
await page.waitForTimeout(400);
incomeCard = await text('.income-main-card');
assert.ok(incomeCard.includes('Uber') && incomeCard.includes('$ 500.000') && incomeCard.includes('Bonos') && incomeCard.includes('$ 185.000'), 'mixto: ' + incomeCard);
assert.ok(incomeCard.includes('20 viajes · 5 h') && incomeCard.includes('$ 25.000') && incomeCard.includes('$ 100.000'), 'métricas solo del Uber restante: ' + incomeCard);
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
