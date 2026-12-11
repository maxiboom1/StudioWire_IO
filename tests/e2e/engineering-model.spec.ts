import { expect, test } from '@playwright/test';
import { createEngineeringAcceptanceProject } from '../../src/test/engineeringProject';

test('shows grouped channels, frame slots and cable materials and persists card moves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const project = createEngineeringAcceptanceProject();
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('input[aria-label="Import Project JSON"]').setInputFiles({
    name: 'engineering.studiowire.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.getByRole('button', { name: /Audio Card/ }).click();
  const diagram = page.getByLabel('Audio Card connections');
  await expect(diagram.locator('[data-physical-connector]')).toHaveCount(1);
  await expect(diagram.locator('.device-cable-number-primary')).toHaveCount(8);
  await expect(diagram.locator('.multi-channel-ordinal')).toHaveCount(8);
  await page.getByRole('button', { name: 'Device Details', exact: true }).click();
  await page.getByLabel('Start slot', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Move Card', exact: true }).click();
  await page.getByRole('button', { name: /GPIO Device/ }).click();
  const gpio = page.getByLabel('GPIO Device connections');
  await expect(gpio.locator('[data-physical-connector]')).toHaveCount(2);
  await expect(gpio.getByLabel('Input cable rows').locator('.multi-channel-ordinal')).toHaveCount(8);
  await expect(gpio.getByLabel('Output cable rows').locator('.multi-channel-ordinal')).toHaveCount(7);
  await page.getByRole('button', { name: /Main Frame/ }).click();
  await expect(page.getByLabel('Slot 6: Audio Card')).toBeVisible();
  await expect(page.getByLabel('Slot 7: Audio Card')).toBeVisible();
  await page.getByRole('tab', { name: 'I/O', exact: true }).click();
  await expect(page.getByLabel('Main Frame connections')).toBeVisible();
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await expect(page.getByLabel('Cable type for A-001')).toHaveValue('acceptance-audio-cable');
  await expect(page.getByLabel('Cable type for A-002')).toContainText('General');
  await page.getByLabel('Cable type for A-002').selectOption('acceptance-audio-cable');
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem('studiowire.io.project.current') ?? '{}').cables?.find(
        (cable: { number: string }) => cable.number === 'A-002',
      )?.cableTypeId === 'acceptance-audio-cable',
  );
  await page.reload();
  await page.getByRole('button', { name: 'Cables', exact: true }).click();
  await expect(page.getByLabel('Cable type for A-002')).toHaveValue('acceptance-audio-cable');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Main Frame/ }).click();
  await expect(page.getByLabel('Slot 6: Audio Card')).toBeVisible();
  await expect(page.getByLabel('Slot 7: Audio Card')).toBeVisible();
  expect(errors).toEqual([]);
});
