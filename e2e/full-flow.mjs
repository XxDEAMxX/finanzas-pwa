import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
import ExcelJS from 'exceljs';
import { addTransaction, gotoTab, waitForApp, chooseMonth } from './helpers.mjs';
import { TXS } from './fixtures.mjs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const BASE_PATH = new URL(BASE).pathname.endsWith('/') ? new URL(BASE).pathname : `${new URL(BASE).pathname}/`;
const SHOTS = '/tmp/ruta-shots';
await fs.mkdir(SHOTS, { recursive: true });
const log = (...a) => console.log('•', ...a);

const browserType = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await browserType.launch();
const context = await browser.newContext({
  ...devices['iPhone 15'],
  deviceScaleFactor: 2,
  locale: 'es-CO',
  timezoneId: 'America/Bogota',
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

const text = async (sel) => (await page.locator(sel).first().textContent())?.replace(/\s+/g, ' ').trim() ?? '';
const hasText = async (sel, expected, label = sel, timeout = 8000) => {
  const start = Date.now();
  let last = '';
  while (Date.now() - start < timeout) {
    const loc = page.locator(sel).first();
    if (await loc.count()) {
      last = (await loc.textContent())?.replace(/\s+/g, ' ').trim() ?? '';
      if (last.includes(expected)) return;
    }
    await page.waitForTimeout(100);
  }
  assert.fail(`${label}: no contiene "${expected}" en "${last}"`);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await waitForApp(page);
assert.equal(await page.title(), 'Ruta · Finanzas personales');
log('Carga inicial OK');

// ── 1. Ajustes: perfil y metas ─────────────────────────────────────────
await gotoTab(page, 'Ajustes');
await page.locator('#settings-name').fill('Juan Pérez');
await page.locator('#settings-budget').fill('1200000');
await page.locator('#settings-goal').fill('1000000');
assert.equal(await page.locator('#settings-budget').inputValue(), '1.200.000');
const saveBtn = page.getByRole('button', { name: 'Guardar preferencias' });
assert.equal(await saveBtn.isDisabled(), false);
await saveBtn.click();
await hasText('.toast-text', 'Preferencias guardadas');
assert.equal(await saveBtn.isDisabled(), true);
await page.waitForTimeout(600);
await page.screenshot({ path: `${SHOTS}/settings-profile.png`, fullPage: false });
log('Perfil y metas guardados');

// ── 2. Registrar 18 movimientos por la UI ──────────────────────────────
await gotoTab(page, 'Inicio');
for (const tx of TXS) await addTransaction(page, tx);
log('18 movimientos registrados desde la UI');
await page.waitForTimeout(3300); // esperar que desaparezca el toast

// ── 3. Dashboard: cifras ───────────────────────────────────────────────
await hasText('.page-title', 'Juan', 'saludo');
await hasText('.hero-amount', '$ 228.600', 'balance');
assert.ok((await text('.hero-stats')).includes('+$ 1.287.000'), 'ingresos hero');
assert.ok((await text('.hero-stats')).includes('-$ 1.058.400'), 'gastos hero');
assert.ok((await text('.hero-stats')).includes('18%'), 'ahorro hero');
// Inicio debe ser práctico: accesos rápidos, balance y últimos movimientos.
const quickTextHome = await text('.home-quick');
assert.ok(quickTextHome.includes('Ingreso') && quickTextHome.includes('Gasto'), 'accesos rápidos: ' + quickTextHome);
assert.ok(!quickTextHome.includes('Uber'), 'sin acceso directo a Uber en Inicio: ' + quickTextHome);
assert.ok(quickTextHome.indexOf('Ingreso') < quickTextHome.indexOf('Gasto'), 'orden de accesos rápidos');
assert.equal(await page.locator('.home-quick .quick-btn').count(), 2, 'solo dos accesos rápidos en Inicio');
assert.equal(await page.locator('.home-quick .q-uber').count(), 0, 'sin botón Uber en Inicio');
assert.equal(await page.locator('.income-main-card').count(), 0, 'sin tarjeta de ingresos detallada en Inicio');
assert.equal(await page.locator('.budget-card').count(), 0, 'sin presupuesto en Inicio');
assert.equal(await page.locator('.cats-card').count(), 0, 'sin categorías de gasto en Inicio');
assert.equal(await page.locator('.home-grid .tx-row').count(), 6, 'máximo 6 movimientos recientes en Inicio');
const recentCard = await text('.recent-card');
for (const expected of ['Tanqueada', 'Turno de la mañana', 'Almuerzo', 'Turno de la tarde', 'Cambio de aceite', 'Día fuerte']) {
  assert.ok(recentCard.includes(expected), `recientes debe incluir "${expected}" → ${recentCard}`);
}
await page.screenshot({ path: `${SHOTS}/final-dash-top.png` });
await page.evaluate(() => window.scrollTo(0, 640));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-dash-mid.png` });
await page.evaluate(() => window.scrollTo(0, 1220));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-dash-bottom.png` });
await page.evaluate(() => window.scrollTo(0, 0));
log('Dashboard con cifras correctas');

// ── 4. Movimientos: filtros, búsqueda, edición, eliminación + deshacer ─
await gotoTab(page, 'Movimientos');
await hasText('.mov-summary', '+$ 1.287.000', 'resumen ingresos');
assert.ok((await text('.mov-summary')).includes('-$ 1.058.400'));
assert.equal(await page.locator('.mov-group').count(), 8, '8 grupos de fecha en diciembre');

// Búsqueda
await page.getByLabel('Buscar movimientos').fill('gasolina');
await page.waitForTimeout(250);
assert.equal(await page.locator('.tx-row').count(), 1, 'búsqueda gasolina');
assert.ok((await text('.mov-list')).includes('Tanqueada'));
await page.getByLabel('Limpiar búsqueda').click();
// Filtro gastos
await page.locator('.segmented-filter .seg-btn', { hasText: 'Gastos' }).click();
await page.waitForTimeout(200);
assert.equal(await page.locator('.tx-row').count(), 7, '7 gastos en diciembre');
assert.ok((await text('.mov-summary')).includes('0 ingresos'));
assert.equal(await page.locator('.tx-amount-income').count(), 0);
// Filtro ingresos
await page.locator('.segmented-filter .seg-btn', { hasText: 'Ingresos' }).click();
await page.waitForTimeout(200);
assert.equal(await page.locator('.tx-row').count(), 6, '6 ingresos en diciembre');
await page.locator('.segmented-filter .seg-btn', { hasText: 'Todos' }).click();
await page.waitForTimeout(200);

// Editar almuerzo 18.000 → 20.000
await page.locator('.tx-row', { hasText: 'Almuerzo' }).click();
await page.waitForSelector('.tx-sheet');
assert.equal(await page.locator('.tx-sheet .amount-field input').inputValue(), '18.000');
await page.locator('.tx-sheet .amount-field input').fill('20000');
await page.locator('.tx-sheet button[type=submit]').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(250);
await hasText('.toast-text', 'Movimiento actualizado');
await page.waitForTimeout(3300);
// el balance baja a 226.600
await gotoTab(page, 'Inicio');
await hasText('.hero-amount', '$ 226.600', 'balance tras editar');

// Eliminar "Cine y cena" y deshacer
await gotoTab(page, 'Movimientos');
await page.locator('.tx-row', { hasText: 'Cine y cena' }).click();
await page.waitForSelector('.tx-sheet');
await page.screenshot({ path: `${SHOTS}/edit-tx-sheet.png` });
await page.locator('.tx-sheet .btn-delete').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await hasText('.toast-text', 'Movimiento eliminado');
assert.equal(await page.locator('.tx-row', { hasText: 'Cine y cena' }).count(), 0);
await page.locator('.toast-action', { hasText: 'Deshacer' }).click();
await hasText('.toast-text', 'Movimiento restaurado');
await page.waitForTimeout(250);
assert.equal(await page.locator('.tx-row', { hasText: 'Cine y cena' }).count(), 1, 'restaurado');
await page.waitForTimeout(3300);
log('Filtros, búsqueda, edición, eliminación y deshacer OK');

// ── 5. Navegación de meses y selector ─────────────────────────────────
await page.locator('.month-arrow[aria-label="Mes anterior"]').click();
await page.waitForTimeout(250);
await hasText('.month-label-btn', 'Noviembre de 2026');
assert.ok((await text('.mov-summary')).includes('+$ 990.000'), 'ingresos noviembre');
assert.ok((await text('.mov-summary')).includes('-$ 1.008.000'), 'gastos noviembre');
await chooseMonth(page, '2026-12');
await hasText('.month-label-btn', 'Diciembre de 2026');
await page.locator('.month-arrow[aria-label="Mes anterior"]').click();
await page.waitForTimeout(200);
// aparece botón "Mes actual"
await page.locator('.today-btn', { hasText: 'Mes actual' }).click();
await page.waitForTimeout(250);
await hasText('.month-label-btn', 'Diciembre de 2026');
log('Navegación de meses y selector OK');

// ── 6. Análisis ────────────────────────────────────────────────────────
await gotoTab(page, 'Análisis');
await page.waitForTimeout(600);
const kpiText = await text('.kpi-grid');
for (const expected of ['$ 1.287.000', '$ 1.060.400', '$ 226.600', '18%', '30%']) {
  assert.ok(kpiText.includes(expected), `KPIs deben incluir "${expected}" → ${kpiText}`);
}
const perfText = await text('.uber-perf-card');
for (const expected of ['$ 494.600', '$ 637.000', '-$ 142.400', 'Viajes4', '$ 159.250', '78%']) {
  assert.ok(perfText.includes(expected), `rendimiento Uber debe incluir "${expected}" → ${perfText}`);
}
assert.ok(!perfText.includes('Horas') && !perfText.includes('por hora'), 'sin métricas de horas: ' + perfText);
const incomeMixText = await text('.income-mix-list');
assert.ok(incomeMixText.includes('Uber') && incomeMixText.includes('$ 637.000') && incomeMixText.includes('49%'));
assert.ok(incomeMixText.includes('Otros ingresos') && incomeMixText.includes('$ 650.000') && incomeMixText.includes('51%'));
const budgetInsights = await text('.insights-budget');
for (const expected of ['Presupuesto mensual', '$ 1.060.400', 'de $ 1.200.000', '88%', '$ 139.600']) {
  assert.ok(budgetInsights.includes(expected), `presupuesto en Análisis debe incluir "${expected}" → ${budgetInsights}`);
}
assert.ok(perfText.includes('Meta de ingresos Uber') && perfText.includes('64%'), 'meta de Uber en Análisis: ' + perfText);
// Verificar que las tarjetas no se solapen (bug de grid corregido)
const boxes = await page.evaluate(() => {
  const sel = ['.area-ins-cats', '.area-ins-uber', '.area-ins-income'];
  return sel.map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { s, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, left: r.left, right: r.right }; });
});
for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
  const a = boxes[i], b = boxes[j];
  const overlap = !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
  assert.equal(overlap, false, `Tarjetas solapadas: ${a.s} y ${b.s} → ${JSON.stringify(boxes)}`);
}
// El SVG del donut no debe desbordar su tarjeta
const donutOverflow = await page.evaluate(() => {
  const card = document.querySelector('.area-ins-cats').getBoundingClientRect();
  const donut = document.querySelector('.area-ins-cats .donut').getBoundingClientRect();
  return { cardLeft: card.left, cardRight: card.right, cardBottom: card.bottom, donutLeft: donut.left, donutRight: donut.right, donutBottom: donut.bottom, donutTop: donut.top, cardTop: card.top };
});
assert.ok(donutOverflow.donutLeft >= donutOverflow.cardLeft && donutOverflow.donutRight <= donutOverflow.cardRight + 1, `donut horizontal fuera de tarjeta: ${JSON.stringify(donutOverflow)}`);
assert.ok(donutOverflow.donutBottom <= donutOverflow.cardBottom + 1 && donutOverflow.donutTop >= donutOverflow.cardTop, `donut vertical fuera de tarjeta: ${JSON.stringify(donutOverflow)}`);
await page.screenshot({ path: `${SHOTS}/final-insights-top.png` });
await page.evaluate(() => window.scrollTo(0, 760));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-insights-mid.png` });
await page.evaluate(() => window.scrollTo(0, 1420));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-insights-bottom.png` });
await page.evaluate(() => window.scrollTo(0, 0));
log('Análisis y tarjetas sin solapamientos OK');

// ── 7. Exportar Excel en iPhone (hoja lista + descarga) ───────────────
await gotoTab(page, 'Ajustes');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-settings-top.png` });
await page.getByRole('button', { name: /Exportar a Excel/i }).click();
await page.waitForSelector('.export-ready-sheet', { timeout: 15000 });
await hasText('.export-ready-sheet', 'Tu Excel está listo');
await hasText('.export-file-info', '.xlsx');
await page.waitForTimeout(450);
await page.screenshot({ path: `${SHOTS}/export-ready.png` });
const [xlsxDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.locator('.export-ready-sheet a.btn').click(),
]);
const xlsxPath = `${SHOTS}/Ruta_Finanzas_test.xlsx`;
await xlsxDownload.saveAs(xlsxPath);
const xlsxStat = await fs.stat(xlsxPath);
assert.ok(xlsxStat.size > 8000, 'xlsx generado con contenido');
const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(xlsxPath);
assert.deepEqual(workbook.worksheets.map((w) => w.name), ['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías', 'Monedas', 'Cuentas']);
assert.equal(workbook.getWorksheet('Resumen').getCell('A1').value, 'Ruta · Reporte financiero');
assert.equal(workbook.getWorksheet('Uber').getCell('A1').value, 'Uber · Detalle y rentabilidad');
assert.equal(workbook.getWorksheet('Resumen').getCell('B7').value, 2277000);
assert.equal(workbook.getWorksheet('Resumen').getCell('B8').value, 2068400);
log(`Excel descargado y validado (${xlsxStat.size} bytes, 7 hojas)`);
await page.locator('.export-ready-sheet .icon-btn').click();
await page.waitForSelector('.export-ready-sheet', { state: 'detached' });

// ── 8. Copia de seguridad JSON ────────────────────────────────────────
const [jsonDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.getByRole('button', { name: /Crear copia/i }).click(),
]);
const jsonPath = `${SHOTS}/Ruta_Respaldo_test.json`;
await jsonDownload.saveAs(jsonPath);
const backup = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
assert.equal(backup.app, 'ruta');
assert.equal(backup.transactions.length, 18);
assert.equal(backup.settings.userName, 'Juan Pérez');
assert.equal(backup.settings.monthlyBudget, 1200000);
assert.equal(backup.transactions.find((t) => t.description === 'Almuerzo').amount, 20000);
log('Copia de seguridad JSON OK');

// ── 9. Importar archivo inválido ──────────────────────────────────────
await fs.writeFile(`${SHOTS}/invalido.json`, '{"hola": "mundo"}');
await page.setInputFiles('input[type=file]', `${SHOTS}/invalido.json`);
await hasText('.toast-text', 'no contiene una lista de movimientos');
await page.waitForTimeout(3300);

// ── 10. Borrar todo (cancelar y confirmar) y restaurar copia ──────────
await page.getByRole('button', { name: 'Borrar todo' }).click();
await page.waitForSelector('.confirm-dialog');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/confirm-clear.png` });
await page.getByRole('button', { name: 'Cancelar' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')).transactions.length), 18, 'cancelar no borra');

await page.getByRole('button', { name: 'Borrar todo' }).click();
await page.waitForSelector('.confirm-dialog');
await page.getByRole('button', { name: 'Sí, borrar todo' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await hasText('.toast-text', 'Todos los datos fueron borrados');
await page.waitForTimeout(300);
const backupAfterClear = await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')));
assert.equal(backupAfterClear.transactions.length, 0);
assert.equal(backupAfterClear.settings.userName, '');
// la app vuelve a Inicio con bienvenida
await gotoTab(page, 'Inicio');
await page.waitForSelector('.welcome-card');
log('Borrar todo OK (con cancelación previa)');

// Restaurar copia
await gotoTab(page, 'Ajustes');
await page.setInputFiles('input[type=file]', jsonPath);
await page.waitForSelector('.confirm-dialog');
await hasText('.confirm-dialog', '18 movimientos');
await page.waitForTimeout(250);
await page.screenshot({ path: `${SHOTS}/confirm-import.png` });
await page.locator('.confirm-dialog').getByRole('button', { name: 'Restaurar copia' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached', timeout: 8000 });
await hasText('.toast-text', 'Copia restaurada: 18 movimientos');
// esperar a que el toast desaparezca y revisar dashboard
await page.waitForTimeout(3300);
await gotoTab(page, 'Inicio');
await hasText('.hero-amount', '$ 226.600');
await hasText('.page-title', 'Juan');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-dash-with-settings-top.png` });
await page.evaluate(() => window.scrollTo(0, 520));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-dash-with-settings-mid.png` });
await page.evaluate(() => window.scrollTo(0, 1120));
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/final-dash-with-settings-bottom.png` });
await page.evaluate(() => window.scrollTo(0, 0));
log('Restauración de copia OK');

// ── 11. Persistencia tras recarga ─────────────────────────────────────
await page.reload({ waitUntil: 'networkidle' });
await waitForApp(page);
await hasText('.hero-amount', '$ 226.600');
await hasText('.page-title', 'Juan');
assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')).transactions.length), 18);
log('Persistencia tras recarga OK');

// ── 12. Funcionamiento offline ────────────────────────────────────────
await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 });
await context.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' });
await waitForApp(page);
await page.waitForTimeout(400);
await hasText('.hero-amount', '$ 226.600');
await page.screenshot({ path: `${SHOTS}/offline-dashboard.png` });
// Registrar gasto estando offline
await addTransaction(page, { kind: 'expense', scope: 'personal', category: 'Alimentación', amount: 15000, date: '2026-12-23', method: 'Efectivo', description: 'Café offline' });
await page.waitForTimeout(3300);
await hasText('.hero-amount', '$ 211.600');
assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('ruta:backup:v1')).transactions.length)) === 19);
await page.screenshot({ path: `${SHOTS}/offline-added.png` });
await context.setOffline(false);
log('Modo offline y registro sin conexión OK');

// limpiar el gasto offline para dejar 18
await gotoTab(page, 'Movimientos');
await page.locator('.tx-row', { hasText: 'Café offline' }).click();
await page.locator('.tx-sheet .btn-delete').click();
await page.waitForSelector('.tx-sheet', { state: 'detached' });
await page.waitForTimeout(300);

// ── 13. PWA: manifest, iconos, service worker ─────────────────────────
const pwa = await page.evaluate(async () => {
  const link = document.querySelector('link[rel="manifest"]');
  const manifest = await (await fetch(link.href)).json();
  const reg = await navigator.serviceWorker.ready;
  return {
    manifest,
    swActive: !!reg.active,
    controller: !!navigator.serviceWorker.controller,
    appleCapable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.href,
    appleStatus: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.content,
    viewport: document.querySelector('meta[name="viewport"]')?.content,
    theme: document.querySelector('meta[name="theme-color"]')?.content,
    splashCount: document.querySelectorAll('link[rel="apple-touch-startup-image"]').length,
  };
});
assert.equal(pwa.manifest.name, 'Ruta — Finanzas personales');
assert.equal(pwa.manifest.short_name, 'Ruta');
assert.equal(pwa.manifest.display, 'standalone');
assert.equal(pwa.manifest.start_url, BASE_PATH);
assert.equal(pwa.manifest.scope, BASE_PATH);
assert.equal(pwa.manifest.theme_color, '#14201B');
const iconSizes = pwa.manifest.icons.map((i) => i.sizes);
assert.ok(iconSizes.includes('192x192') && iconSizes.includes('512x512'));
assert.ok(pwa.manifest.icons.some((i) => i.purpose === 'maskable'));
assert.equal(pwa.swActive, true);
assert.equal(pwa.controller, true);
assert.equal(pwa.appleCapable, 'yes');
assert.equal(pwa.appleStatus, 'default');
assert.ok(pwa.viewport.includes('viewport-fit=cover'));
assert.ok(pwa.splashCount >= 8);
// Iconos accesibles
for (const path of ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/apple-touch-icon.png', '/favicon.svg']) {
  const res = await page.request.get(BASE.replace(/\/$/, '') + path);
  assert.equal(res.status(), 200, `icono ${path}`);
}
log('PWA (manifest, iconos, splash, service worker) OK');

log('Errores de consola:', errors);
assert.deepEqual(errors, [], 'Sin errores de consola');
await fs.writeFile(`${SHOTS}/pwa-info.json`, JSON.stringify(pwa, null, 2));
await browser.close();
console.log('\n✅ FULL FLOW MÓVIL COMPLETADO');
