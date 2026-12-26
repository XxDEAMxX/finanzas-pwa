import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
import ExcelJS from 'exceljs';
import { addTransaction, gotoTab } from './helpers.mjs';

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
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const waitText = async (sel, expected, timeout = 6000) => {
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
const goSettings = async () => {
  await gotoTab(page, 'Ajustes');
  await page.waitForSelector('.category-manager');
};
const openNewCategory = async () => {
  await page.locator('.category-add-btn').click();
  await page.waitForSelector('.category-sheet');
  await page.waitForTimeout(150);
};
const submitCategory = async () => {
  await page.locator('.category-sheet button[type=submit]').click();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.screen');

// 1. Categorías por defecto intactas
await goSettings();
assert.equal(await page.locator('.category-tabs .seg-btn').count(), 2, 'pestañas Gastos/Ingresos');
assert.equal(await page.locator('.category-tabs .seg-btn.is-active', { hasText: 'Gastos' }).count(), 1);
assert.ok((await text('.category-manager')).includes('Categorías por defecto (20)'));
await page.locator('.default-cats summary').click();
const defaultsExpense = await text('.default-cat-grid');
for (const expected of ['Alimentación', 'Gasolina', 'Arriendo / Hogar', 'Mascotas']) {
  if (expected === 'Mascotas') assert.ok(!defaultsExpense.includes('Mascotas'));
  else assert.ok(defaultsExpense.includes(expected), `categoría por defecto "${expected}"`);
}
assert.equal(await page.locator('.default-cat-chip button').count(), 0, 'las de por defecto no tienen editar/eliminar');

// 2. Validación de nombre duplicado con categoría por defecto
await openNewCategory();
await page.locator('.category-sheet input[maxlength="24"]').fill('Alimentación');
await submitCategory();
await waitText('.category-sheet .form-error', 'Ya existe una categoría con ese nombre');
assert.equal(await page.locator('.category-sheet').count(), 1, 'la hoja sigue abierta tras error');

// 3. Crear categoría de gasto "Mascotas"
await page.locator('.category-sheet input[maxlength="24"]').fill('Mascotas');
await page.getByRole('button', { name: 'Ícono paw' }).click();
await page.getByRole('button', { name: 'Color #7C3AED' }).click();
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/cat-new-filled.png` });
await submitCategory();
await page.waitForSelector('.category-sheet', { state: 'detached' });
await waitText('.toast-text', 'Categoría “Mascotas” creada');
assert.ok((await text('.custom-cat-list')).includes('Mascotas'));
assert.ok((await text('.custom-cat-row')).includes('0 movimientos'));
let backup = await stored();
assert.equal(backup.settings.customCategories.length, 1);
assert.match(backup.settings.customCategories[0].id, /^custom_/);
assert.deepEqual(
  { label: backup.settings.customCategories[0].label, type: backup.settings.customCategories[0].type, icon: backup.settings.customCategories[0].icon, color: backup.settings.customCategories[0].color },
  { label: 'Mascotas', type: 'expense', icon: 'paw', color: '#7C3AED' },
);
await page.waitForTimeout(3300);

// 4. Crear categoría de ingreso "Freelance"
await page.locator('.category-tabs .seg-btn', { hasText: 'Ingresos' }).click();
await page.waitForTimeout(200);
assert.ok((await text('.category-manager')).includes('Categorías por defecto (9)'));
await openNewCategory();
assert.equal(await page.locator('.category-sheet .seg-btn.is-active', { hasText: 'Ingreso' }).count(), 1, 'tipo Ingreso por defecto');
await page.locator('.category-sheet input[maxlength="24"]').fill('Freelance');
await page.getByRole('button', { name: 'Ícono briefcase' }).click();
await page.getByRole('button', { name: 'Color #059669' }).click();
await submitCategory();
await page.waitForSelector('.category-sheet', { state: 'detached' });
await waitText('.toast-text', 'Categoría “Freelance” creada');
assert.ok((await text('.custom-cat-list')).includes('Freelance'));
await page.screenshot({ path: `${SHOTS}/cat-manager-custom.png` });
await page.waitForTimeout(3300);

// 5. Usar las categorías propias en movimientos
await gotoTab(page, 'Inicio');
await addTransaction(page, { kind: 'expense', scope: 'personal', category: 'Mascotas', amount: 45000, date: '2026-12-23', method: 'Efectivo', description: 'Alimento perro' });
await page.waitForTimeout(3300);
await addTransaction(page, { kind: 'income', source: 'other', category: 'Freelance', amount: 300000, date: '2026-12-23', method: 'Transferencia', description: 'Diseño web' });
await page.waitForTimeout(3300);
const homeRecent = await text('.recent-card');
assert.ok(homeRecent.includes('Alimento perro') && homeRecent.includes('Mascotas'), 'gasto con categoría propia en Inicio: ' + homeRecent);
assert.ok(homeRecent.includes('Diseño web') && homeRecent.includes('Freelance'), 'ingreso con categoría propia en Inicio: ' + homeRecent);
assert.ok((await text('.hero-amount')).includes('$ 255.000'));

// 6. Análisis refleja la categoría propia
await gotoTab(page, 'Análisis');
await page.waitForTimeout(500);
assert.ok((await text('.kpi-grid')).includes('$ 300.000'));
const expenseCard = await text('[aria-labelledby="ins-cats-title"]');
assert.ok(expenseCard.includes('Mascotas') && expenseCard.includes('$ 45.000'), 'gasto propio en Análisis: ' + expenseCard);
const mixText = await text('.income-mix-list');
assert.ok(mixText.includes('Otros ingresos') && mixText.includes('$ 300.000'), 'ingreso propio en Análisis: ' + mixText);

// 7. Editar categoría propia (el tipo queda bloqueado)
await goSettings();
await page.locator('.category-tabs .seg-btn', { hasText: 'Gastos' }).click();
await page.waitForTimeout(200);
assert.ok((await text('.custom-cat-row')).includes('1 movimiento'));
await page.getByRole('button', { name: 'Editar categoría Mascotas' }).click();
await page.waitForSelector('.category-sheet');
assert.ok((await text('.category-sheet .sheet-title')).includes('Editar categoría'));
assert.equal(await page.locator('.category-sheet .seg-btn:disabled').count(), 2, 'tipo bloqueado al editar');
await page.locator('.category-sheet input[maxlength="24"]').fill('Mascotas y vet');
await page.getByRole('button', { name: 'Color #0D9488' }).click();
await submitCategory();
await page.waitForSelector('.category-sheet', { state: 'detached' });
await waitText('.toast-text', 'Categoría “Mascotas y vet” actualizada');
assert.ok((await text('.custom-cat-list')).includes('Mascotas y vet'));
backup = await stored();
assert.equal(backup.settings.customCategories.find((c) => c.type === 'expense').label, 'Mascotas y vet');
assert.equal(backup.settings.customCategories.find((c) => c.type === 'expense').color, '#0D9488');
await page.waitForTimeout(3300);

// 8. La copia de seguridad incluye categorías propias y la exportación a Excel las usa
const [jsonDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.getByRole('button', { name: /Crear copia/i }).click(),
]);
const backupPath = `${SHOTS}/custom-categories-backup.json`;
await jsonDownload.saveAs(backupPath);
const savedBackup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
assert.equal(savedBackup.settings.customCategories.length, 2);
assert.ok(savedBackup.settings.customCategories.some((c) => c.label === 'Freelance' && c.type === 'income'));
assert.ok(savedBackup.transactions.some((t) => t.category === savedBackup.settings.customCategories.find((c) => c.type === 'expense').id));

await page.getByRole('button', { name: /Exportar a Excel/i }).click();
await page.waitForSelector('.export-ready-sheet', { timeout: 15000 });
const [xlsxDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.locator('.export-ready-sheet a.btn').click(),
]);
const xlsxPath = `${SHOTS}/custom-categories.xlsx`;
await xlsxDownload.saveAs(xlsxPath);
await page.locator('.export-ready-sheet .icon-btn').click();
await page.waitForSelector('.export-ready-sheet', { state: 'detached' });
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(xlsxPath);
const sheetText = (ws) => {
  const parts = [];
  for (let r = 1; r <= ws.rowCount; r++) for (let c = 1; c <= ws.columnCount; c++) {
    const v = ws.getCell(r, c).value;
    if (typeof v === 'string') parts.push(v);
  }
  return parts.join(' | ');
};
assert.ok(sheetText(wb.getWorksheet('Resumen')).includes('Mascotas y vet'), 'Resumen incluye categoría propia');
assert.ok(sheetText(wb.getWorksheet('Resumen')).includes('Freelance'), 'Resumen incluye ingreso propio');
const movSheet = wb.getWorksheet('Movimientos');
const movCats = [];
for (let r = 5; r <= movSheet.rowCount; r++) movCats.push(movSheet.getCell(r, 4).value);
assert.ok(movCats.includes('Mascotas y vet') && movCats.includes('Freelance'), 'Movimientos usa categorías propias: ' + movCats.join(','));

// 9. Eliminar una categoría en uso: los movimientos pasan a "Otros"
await page.getByRole('button', { name: 'Eliminar categoría Mascotas y vet' }).click();
await page.waitForSelector('.confirm-dialog');
const confirmText = await text('.confirm-dialog');
assert.ok(confirmText.includes('“Mascotas y vet”') && confirmText.includes('1 movimiento') && confirmText.includes('“Otros”'), 'confirmación de borrado: ' + confirmText);
await page.locator('.confirm-dialog').getByRole('button', { name: 'Eliminar categoría' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await waitText('.toast-text', 'Categoría “Mascotas y vet” eliminada');
assert.equal(await page.locator('.custom-cat-row').count(), 0);
assert.ok((await text('.category-empty')).includes('Aún no tienes categorías propias de gastos'));
backup = await stored();
assert.equal(backup.settings.customCategories.filter((c) => c.type === 'expense').length, 0);
const petTx = backup.transactions.find((t) => t.description === 'Alimento perro');
assert.equal(petTx.category, 'otros_personal');
assert.equal(petTx.scope, 'personal');
await page.waitForTimeout(3300);

// Eliminar también la de ingreso en uso
await page.locator('.category-tabs .seg-btn', { hasText: 'Ingresos' }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'Eliminar categoría Freelance' }).click();
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Eliminar categoría' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached' });
await waitText('.toast-text', 'Categoría “Freelance” eliminada');
backup = await stored();
assert.equal(backup.settings.customCategories.length, 0);
const freeTx = backup.transactions.find((t) => t.description === 'Diseño web');
assert.equal(freeTx.category, 'otros_ingresos');
assert.equal(freeTx.source, 'other');

// 10. Restaurar la copia devuelve las categorías propias y reasigna los movimientos
await page.setInputFiles('input[type=file]', backupPath);
await page.waitForSelector('.confirm-dialog');
await page.locator('.confirm-dialog').getByRole('button', { name: 'Restaurar copia' }).click();
await page.waitForSelector('.confirm-dialog', { state: 'detached', timeout: 8000 });
await waitText('.toast-text', 'Copia restaurada');
const restored = await stored();
assert.equal(restored.settings.customCategories.length, 2);
assert.ok(restored.transactions.some((t) => t.category === restored.settings.customCategories.find((c) => c.type === 'expense').id));
await page.locator('.category-tabs .seg-btn', { hasText: 'Gastos' }).click();
await page.waitForTimeout(250);
assert.ok((await text('.custom-cat-list')).includes('Mascotas y vet'));
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(3300);
await page.screenshot({ path: `${SHOTS}/cat-settings-top.png` });

console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
console.log('✅ CATEGORIES FLOW OK (' + (process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium') + ')');
