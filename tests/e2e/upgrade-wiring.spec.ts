import { expect, test, type Page } from '@playwright/test';
import type { ProjectRoot } from '../../src/domain/types';

async function savedProject(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('studiowire.io.project.current') ?? 'null') as ProjectRoot | null,
  );
}

async function selectAtemInput(page: Page, output: 'OUT-001' | 'OUT-002') {
  await page.getByRole('button', { name: `Connect ${output}`, exact: true }).click();
  await page.getByRole('textbox', { name: 'Search ports' }).fill('ATEM IN-002');
  await page.getByRole('menuitem', { name: /IN-002/ }).click();
}

async function setupOccupiedPair(page: Page) {
  await page.goto('/');
  await page.getByLabel('Project actions').click();
  await page.getByRole('menuitem', { name: 'Load Sample', exact: true }).click();
  await page.getByRole('button', { name: /^MTX Device/ }).click();
  await page.getByRole('button', { name: 'Project mode: Planning' }).click();
  await page.getByRole('menuitem', { name: 'Start Production' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Production' }).click();
  await expect(page.getByRole('button', { name: 'Project mode: Production' })).toBeVisible();

  // OUT-001 is already wired to ATEM IN-001. Fit a second cable on previously unused ports.
  await selectAtemInput(page, 'OUT-002');
  const output = page.getByLabel('Output cable rows');
  await expect(output.getByText('IN-002', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Connect OUT-001', exact: true }).click();
  await expect(page.getByText('V-021 is protected in Production.')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Clear connection/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Start Upgrade' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Upgrade' }).click();
  await expect.poll(async () => (await savedProject(page))?.project.mode).toBe('upgrade');
}

for (const choice of ['Keep V-021', 'Use new cable'] as const) {
  test(`MTX to ATEM reroute with two occupied ports – ${choice}`, async ({ page }) => {
    await setupOccupiedPair(page);
    const baseline = await savedProject(page);
    const retaining = choice === 'Keep V-021';
    const number = retaining ? 'V-021' : 'V-125';
    const retired = retaining ? ['V-022', 'V-059', 'V-060'] : ['V-021', 'V-022', 'V-059', 'V-060'];

    await selectAtemInput(page, 'OUT-001');
    const review = page.getByRole('dialog', { name: 'Change connection' });
    const apply = review.getByRole('button', { name: 'Apply change' });
    await expect(apply).toBeDisabled();
    await expect(review).toContainText('MTX · OUT-001 → ATEM · IN-001');
    await expect(review).toContainText('MTX · OUT-002 → ATEM · IN-002');
    await review.getByRole('radio', { name: 'Keep V-022' }).check();
    await expect(review).toContainText('New connection · V-022');
    await review.getByRole('button', { name: 'Cancel' }).click();
    await expect(review).toBeHidden();
    expect(await savedProject(page)).toEqual(baseline);

    await selectAtemInput(page, 'OUT-001');
    await expect(apply).toBeDisabled();
    await review.getByRole('radio', { name: choice }).check();
    await expect(review).toContainText(`New connection · ${number}`);
    await expect(review).toContainText(`Permanently retire ${retired.join(', ')}`);
    await expect(review).toContainText('MTX · OUT-002 · New planned cable');
    await expect(review).toContainText('ATEM · IN-001 · New planned cable');
    await apply.click();
    await expect(review).toBeHidden();
    await expect
      .poll(
        async () => (await savedProject(page))?.cables.find((c) => c.number === number)?.sideBEndpoint.label,
      )
      .toBe('IN-002');

    const project = await savedProject(page);
    const cable = project!.cables.find((c) => c.number === number)!;
    expect(cable).toMatchObject({
      status: 'connected',
      sideAEndpoint: { label: 'OUT-001' },
      sideBEndpoint: { label: 'IN-002' },
    });
    if (retaining) expect(cable.id).toBe(baseline!.cables.find((c) => c.number === 'V-021')?.id);
    else expect(baseline!.cables.some((c) => c.id === cable.id)).toBe(false);
    await page.getByRole('button', { name: 'Upgrade Changes', exact: true }).click();
    const changes = page.getByRole('table', { name: 'Hardware and wiring changes' });
    const route = changes.getByRole('row').filter({ hasText: number });
    await expect(route).toContainText(retaining ? 'Rerouted' : 'Added');
    if (retaining) await expect(route).toContainText('ATEM · IN-001');
    await expect(route).toContainText('MTX · OUT-001 ↔ ATEM · IN-002');
    for (const oldNumber of retired) {
      await expect(changes.getByRole('row').filter({ hasText: oldNumber })).toContainText('Retired');
    }
  });
}
