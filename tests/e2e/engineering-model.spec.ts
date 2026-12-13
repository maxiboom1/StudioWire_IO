import { expect, test, type Page } from '@playwright/test';

async function loadCurrentSample(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel('Project actions').click();
  await page.getByRole('menuitem', { name: 'Load Sample', exact: true }).click();
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem('studiowire.io.project.current') ?? '{}').devices?.some(
      (device: { id: string }) => device.id === 'acceptance-wide-card',
    ),
  );
}
async function storedProject(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('studiowire.io.project.current')!));
}
async function waitForSlot(page: Page, id: string, slot: number) {
  await page.waitForFunction(
    ({ id, slot }) =>
      JSON.parse(localStorage.getItem('studiowire.io.project.current') ?? '{}').devices?.find(
        (device: { id: string }) => device.id === id,
      )?.frameStartSlot === slot,
    { id, slot },
  );
}

test('nested frames, internal headers and vertical connector icons preserve source data', async ({
  page,
}) => {
  await loadCurrentSample(page);
  const before = await storedProject(page);
  await expect(page.getByRole('button', { name: /Audio Card/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'Collapse Main Frame', exact: true }).click();
  await expect(page.getByRole('button', { name: /Audio Card/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Expand Main Frame', exact: true }).click();
  await page.getByRole('button', { name: /Audio Card/ }).click();
  const diagram = page.getByLabel('Audio Card connections');
  const icon = diagram.getByRole('img', { name: 'DB25 #1 shared physical connector' });
  await expect(icon).toBeVisible();
  const box = await icon.boundingBox();
  expect(box!.height).toBeGreaterThan(box!.width);
  expect(box!.height).toBeGreaterThanOrEqual(40);
  await expect(diagram.locator('.grouped-connector-fanout text')).toHaveCount(0);
  await expect(diagram.locator('.grouped-device-body-label')).toHaveText('AUDIO OUT 1–8');
  await expect(diagram.locator('.device-cable-number-primary')).toHaveCount(8);
  await page.getByRole('button', { name: 'Open frame Main Frame', exact: true }).click();
  await expect(page.getByLabel('Frame slots').getByRole('heading', { level: 1 })).toHaveText(
    '[openGear] Main Frame',
  );
  await expect(page.locator('[data-frame-card-id="acceptance-card"]')).toHaveCount(1);
  await expect(page.locator('[data-frame-card-id="acceptance-wide-card"]')).toHaveCount(1);
  expect(await storedProject(page)).toEqual(before);
});

test('native card drops swap unequal spans atomically and reject impossible swaps', async ({ page }) => {
  await loadCurrentSample(page);
  await page.getByRole('button', { name: 'Open frame Main Frame', exact: true }).click();
  const before = await storedProject(page);
  const wide = page.locator('[data-frame-card-id="acceptance-wide-card"]');
  const audio = page.locator('[data-frame-card-id="acceptance-card"]');
  const dragOptions = { sourcePosition: { x: 12, y: 20 }, targetPosition: { x: 12, y: 20 } };
  await audio.dragTo(page.getByLabel('Slot 3: Empty'), dragOptions);
  await expect(page.getByLabel('Slots 3–4: Audio Card')).toBeVisible();
  await waitForSlot(page, 'acceptance-card', 3);
  const invalidBefore = await storedProject(page);
  await wide.dragTo(audio, dragOptions);
  await expect(page.getByRole('alert')).toContainText('Swap rejected');
  await expect(page.getByLabel('Slots 5–8: Wide Card')).toBeVisible();
  await expect(page.getByLabel('Slots 3–4: Audio Card')).toBeVisible();
  expect(await storedProject(page)).toEqual(invalidBefore);
  await audio.dragTo(page.getByLabel('Slot 1: Empty'), dragOptions);
  await expect(page.getByLabel('Slots 1–2: Audio Card')).toBeVisible();
  await wide.dragTo(audio, dragOptions);
  await expect(page.getByLabel('Slots 1–4: Wide Card')).toBeVisible();
  await expect(page.getByLabel('Slots 5–6: Audio Card')).toBeVisible();
  await waitForSlot(page, 'acceptance-wide-card', 1);
  const after = await storedProject(page);
  expect(after.cables).toEqual(before.cables);
  expect(after.ports).toEqual(before.ports);
  expect(after.numberingLedgers).toEqual(before.numberingLedgers);
  expect(after.views).toEqual(before.views);
  await page.reload();
  await page.getByRole('button', { name: 'Open frame Main Frame', exact: true }).click();
  await expect(page.getByLabel('Slots 1–4: Wide Card')).toBeVisible();
  await expect(page.getByLabel('Slots 5–6: Audio Card')).toBeVisible();
});

test('recovery controls and compact dialog fit desktop and narrow viewports without replacing saved bytes', async ({
  page,
}) => {
  const raw = JSON.stringify({ schemaVersion: '0.2.10.4', project: { name: 'Recover me' } });
  await page.goto('/');
  await page.evaluate((raw) => {
    localStorage.clear();
    localStorage.setItem('studiowire.io.project.current', raw);
  }, raw);
  await page.reload();
  for (const width of [1366, 1024, 760, 390]) {
    await page.setViewportSize({ width, height: 860 });
    const trigger = page.getByRole('button', { name: /Autosave paused/ });
    await expect(trigger).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export JSON', exact: true })).toBeVisible();
    expect(
      await page.locator('.app-topbar').evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    const triggerBox = await trigger.boundingBox();
    expect(triggerBox!.x).toBeGreaterThanOrEqual(0);
    expect(triggerBox!.x + triggerBox!.width).toBeLessThanOrEqual(width);
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Stored project recovery' });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(width);
    expect(dialogBox!.height).toBeLessThan(650);
    const checkbox = dialog.getByRole('checkbox');
    await expect(checkbox).toHaveCSS('width', '16px');
    await expect(checkbox).toHaveCSS('height', '16px');
    await expect(dialog.getByRole('button', { name: 'Replace stored project and resume' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Keep autosave paused' }).click();
    expect(await page.evaluate(() => localStorage.getItem('studiowire.io.project.current'))).toBe(raw);
  }
});
