import { expect, test, type Page } from '@playwright/test';
import type { ProjectRoot } from '../../src/domain/types';

const storageKey = 'studiowire.io.project.current';

async function choose(page: Page, action: string) {
  await page.getByRole('button', { name: /Project mode:/ }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
}

async function transition(page: Page, action: string) {
  await choose(page, action);
  const dialog = page.getByRole('dialog', { name: action });
  const submit = dialog.getByRole('button', { name: action });
  if (action === 'Discard Upgrade' || action === 'Reset to Planning') {
    await expect(submit).toBeDisabled();
    await dialog.getByRole('checkbox').check();
  }
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(dialog).toBeHidden();
}

async function saved(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? 'null') as ProjectRoot | null,
    storageKey,
  );
}

test('Upgrade comparison survives reload and supports exact discard, completion and reset', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByLabel('Project actions').click();
  await page.getByRole('menuitem', { name: 'Load Sample', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Project mode: Planning' })).toBeVisible();
  await transition(page, 'Start Production');
  await expect.poll(async () => (await saved(page))?.project.mode).toBe('production');
  const frozen = await saved(page);
  const type = page.getByRole('combobox', { name: 'Cable type for A-001', exact: true });
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await expect(type).toBeDisabled();
  await transition(page, 'Start Upgrade');
  await type.selectOption({ label: 'General' });
  await expect.poll(async () => (await saved(page))?.upgrade?.collections.cables?.originals.length).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Upgrade Changes', exact: true }).click();
  const changes = page.getByRole('table', { name: 'Hardware and wiring changes' });
  await expect(changes).toContainText('Modified');
  await expect(changes).toContainText('Shielded audio pair');
  await expect(changes).toContainText('General');
  await page.getByRole('searchbox', { name: 'Cable number' }).fill('V-');
  await expect(page.getByText('No matching changes.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await changes.getByRole('button', { name: 'A-001' }).click();
  await expect(page.getByLabel('Audio Card connections')).toBeVisible();
  await transition(page, 'Discard Upgrade');
  await expect.poll(async () => (await saved(page))?.project.mode).toBe('production');
  expect(await saved(page)).toEqual(frozen);
  await transition(page, 'Start Upgrade');
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await type.selectOption({ label: 'General' });
  await transition(page, 'Complete Upgrade');
  await expect.poll(async () => (await saved(page))?.lastUpgradeReport?.changes.length).toBe(1);
  await page.reload();
  await choose(page, 'Last Upgrade Report');
  await expect(changes).toContainText('A-001');
  for (const width of [1366, 760, 390]) {
    await page.setViewportSize({ width, height: 860 });
    await expect(page.getByRole('button', { name: 'Project mode: Production' })).toBeInViewport();
    await expect(changes.getByText('A-001', { exact: true })).toBeInViewport();
    expect(await page.locator('.app-topbar').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await transition(page, 'Reset to Planning');
  await expect.poll(async () => (await saved(page))?.project.mode).toBe('planning');
  expect((await saved(page))?.lastUpgradeReport).toBeNull();
  expect(errors).toEqual([]);
});

test('quota failure keeps the stored Production project and allows exporting and importing the active Upgrade', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Project actions').click();
  await page.getByRole('menuitem', { name: 'Load Sample', exact: true }).click();
  await transition(page, 'Start Production');
  await expect.poll(async () => (await saved(page))?.project.mode).toBe('production');
  const frozen = await saved(page);
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key)
        throw new DOMException('Storage quota exceeded', 'QuotaExceededError');
      write.call(this, name, value);
    };
  }, storageKey);
  await transition(page, 'Start Upgrade');
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Cable type for A-001', exact: true })
    .selectOption({ label: 'General' });
  const exportButton = page.getByRole('button', { name: 'Export JSON', exact: true });
  await expect(exportButton).toBeInViewport();
  expect(await saved(page)).toEqual(frozen);
  const download = page.waitForEvent('download');
  await exportButton.click();
  const backup = await (await download).path();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Project mode: Production' })).toBeVisible();
  await page.getByLabel('Import Project JSON').setInputFiles(backup);
  await expect.poll(async () => (await saved(page))?.upgrade?.collections.cables?.originals.length).toBe(1);
  await transition(page, 'Discard Upgrade');
  await expect.poll(async () => (await saved(page))?.project.mode).toBe('production');
  expect(await saved(page)).toEqual(frozen);
});
