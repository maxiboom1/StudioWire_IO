import { expect, test, type Page } from '@playwright/test';
import type { ProjectRoot } from '../../src/domain/types';

async function saved(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('studiowire.io.project.current') ?? 'null') as ProjectRoot | null,
  );
}

async function enterMode(page: Page, mode: 'Production' | 'Upgrade') {
  const action = 'Start ' + mode;
  await page.getByRole('button', { name: /Project mode:/ }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
  await page.getByRole('dialog', { name: action }).getByRole('button', { name: action }).click();
  await expect.poll(async () => (await saved(page))?.project.mode).toBe(mode.toLowerCase());
}

async function editMtx(page: Page) {
  await page.getByRole('button', { name: /MTX Device/ }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Edit Device', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit Device' });
  await dialog.getByRole('tab', { name: 'I/O' }).click();
  return dialog;
}

function mtxGroups(project: ProjectRoot | null) {
  return project?.portGroups.filter((group) => group.deviceId === 'demo-mtx') ?? [];
}

function cableNumbers(project: ProjectRoot) {
  return Object.fromEntries(project.cables.map((cable) => [cable.id, cable.number]));
}

test('MTX Planning resize, Production append and Upgrade expansion preserve installed numbers', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Project actions').click();
  await page.getByRole('menuitem', { name: 'Load Sample', exact: true }).click();
  await expect.poll(async () => mtxGroups(await saved(page)).map((g) => g.count)).toEqual([20, 20]);
  const original = (await saved(page))!;
  const link = original.cables.find((c) => c.number === 'V-021')!;
  expect(link.status).toBe('connected');
  const dialog = await editMtx(page);
  for (const name of ['IN', 'OUT']) {
    await dialog.getByRole('button', { name: 'Expand ' + name, exact: true }).click();
    await dialog.getByLabel('Count', { exact: true }).fill('40');
    await dialog.getByRole('button', { name: 'Collapse ' + name, exact: true }).click();
  }
  await expect(dialog.getByText('Multiviewer · IN', { exact: true })).toBeVisible();
  await expect(dialog.getByText('V-041 – V-056 → V-081 – V-096', { exact: true })).toBeVisible();
  expect(await saved(page)).toEqual(original);
  await dialog.getByRole('button', { name: 'Save Device' }).click();
  await expect.poll(async () => mtxGroups(await saved(page)).map((g) => g.count)).toEqual([40, 40]);
  const planned = (await saved(page))!;
  expect(planned.cables.find((c) => c.id === link.id)).toMatchObject({
    number: 'V-041',
    status: 'connected',
    sideAEndpoint: link.sideAEndpoint,
    sideBEndpoint: link.sideBEndpoint,
  });
  expect(planned.portGroups.find((g) => g.deviceId === 'demo-atem')?.firstCableNumber).toBe(99);

  await enterMode(page, 'Production');
  await editMtx(page);
  await dialog.getByRole('button', { name: 'Expand OUT', exact: true }).click();
  await expect(dialog.getByLabel('Count', { exact: true })).not.toBeEditable();
  await expect(dialog.getByRole('button', { name: 'Save Device' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Add I/O Interface' }).click();
  await expect(dialog.getByTitle('V-165', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save Device' }).click();
  await expect
    .poll(async () => mtxGroups(await saved(page)).map((g) => g.firstCableNumber))
    .toEqual([1, 41, 165]);
  const production = (await saved(page))!;
  expect(cableNumbers(production)).toMatchObject(cableNumbers(planned));

  await enterMode(page, 'Upgrade');
  await editMtx(page);
  await dialog.getByRole('button', { name: 'Expand OUT', exact: true }).click();
  await dialog.getByLabel('Count', { exact: true }).fill('42');
  await expect(dialog.getByTitle('V-041 – V-080, V-166 – V-167', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save Device' }).click();
  await expect.poll(async () => mtxGroups(await saved(page))[1]?.count).toBe(42);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Project mode: Upgrade' })).toBeVisible();
  const upgraded = (await saved(page))!;
  expect(cableNumbers(upgraded)).toMatchObject(cableNumbers(production));
  expect(mtxGroups(upgraded)[1].numberingRangeIds).toHaveLength(2);
  expect(upgraded.cables.length).toBe(production.cables.length + 2);
});
