
export async function waitForApp(page) {
  await page.waitForSelector('.screen', { timeout: 10000 });
}

export async function gotoTab(page, name) {
  await page.locator('.bottom-nav .bnav-item', { hasText: name }).click();
  await page.waitForTimeout(250);
}

export async function openQuickAdd(page) {
  await page.locator('.fab').click();
  await page.waitForSelector('.quick-add-sheet');
  await page.waitForTimeout(200);
}

export async function openTxFromQuick(page, kind) {
  await openQuickAdd(page);
  await page.locator(`.quick-option-${kind}`).click();
  await page.waitForSelector('.tx-sheet');
  await page.waitForTimeout(200);
}

export async function clickSeg(page, text) {
  await page.locator('.tx-sheet .seg-btn', { hasText: text }).first().click();
  await page.waitForTimeout(100);
}

export async function pickCategory(page, label) {
  const chip = page.locator('.tx-sheet .cat-chip').filter({ hasText: label }).first();
  await chip.click();
}

export async function pickMethod(page, label) {
  await page.locator('.tx-sheet .method-chip').filter({ hasText: label }).first().click();
}

export async function addTransaction(page, tx) {
  await openTxFromQuick(page, tx.kind);
  if (tx.kind === 'expense' && tx.scope === 'work') {
    await clickSeg(page, 'Trabajo Uber Moto');
  }
  if (tx.kind === 'income' && tx.source === 'other') {
    await clickSeg(page, 'Otro ingreso');
    await page.waitForTimeout(100);
  }
  if (tx.category) {
    await pickCategory(page, tx.category);
  }
  await page.locator('.tx-sheet .amount-field input').fill(String(tx.amount));
  if (tx.date) {
    await page.locator('.tx-sheet input[type="date"]').fill(tx.date);
  }
  if (tx.trips !== undefined) {
    await page.locator('.tx-sheet input[placeholder="Ej: 12"]').fill(String(tx.trips));
  }
  if (tx.hours !== undefined) {
    await page.locator('.tx-sheet input[placeholder="Ej: 6,5"]').fill(String(tx.hours));
  }
  if (tx.method) {
    await pickMethod(page, tx.method);
  }
  if (tx.description) {
    await page.locator('.tx-sheet input[maxlength="140"]').fill(tx.description);
  }
  await page.locator('.tx-sheet button[type="submit"]').click();
  await page.waitForSelector('.tx-sheet', { state: 'detached', timeout: 5000 });
  await page.waitForTimeout(180);
}

export async function chooseMonth(page, target) {
  await page.locator('.month-label-btn').first().click();
  await page.waitForSelector('.month-picker-sheet');
  const [year, month] = target.split('-').map(Number);
  const monthNames = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  // Ajustar año
  for (let i = 0; i < 12; i++) {
    const currentYear = Number(await page.locator('.year-switch strong').textContent());
    if (currentYear === year) break;
    await page.locator(`.year-switch .icon-btn[aria-label="${currentYear < year ? 'Año siguiente' : 'Año anterior'}"]`).click();
  }
  await page.locator(`.month-option[aria-label^="${monthNames[month - 1]} de ${year}"]`).click();
  await page.waitForSelector('.month-picker-sheet', { state: 'detached' });
  await page.waitForTimeout(250);
}
