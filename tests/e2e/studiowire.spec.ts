import { STUDIOWIRE_CURRENT_VERSION } from '../../src/domain/version';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const currentSamplePath = resolve('docs/samples/sample-project.studiowire.json');
const invalidSamplePath = resolve('docs/samples/invalid/invalid-project-status.studiowire.json');
const pageErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  watchPageErrors(page);
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? []).toEqual([]);
});

test('boots empty and loads the sample project', async ({ page }) => {
  await expect(page.getByText('Untitled Project')).toBeVisible();
  await loadSample(page);
  await expectProject(page, 'StudioWire Engineering Demo');
  await page.getByRole('button', { name: 'Open frame Main Frame', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Slots 1–2: Audio Card' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slots 5–8: Wide Card' })).toBeVisible();
  const project = await exportProject(page);
  expect(project.portGroups.find((group: any) => group.deviceId === 'acceptance-card')).toMatchObject({
    count: 8,
    connectorCount: 1,
  });
  expect(project.portGroups.find((group: any) => group.deviceId === 'acceptance-gpio')).toMatchObject({
    count: 15,
    direction: 'mixed',
  });
  expect(project.settings.cableTypes.some((type: any) => type.name === 'Percon VK7')).toBe(true);
  expect(project.views).toHaveLength(2);
});

test('completes the v0.2 project lifecycle and preserves exported data after import', async ({ page }) => {
  await expectProject(page, 'Untitled Project');
  await configureSettings(page);
  await createLocation(page, 'E2E Room');
  await createRack(page, 'E2E Room', 'E2E Rack');
  await createDevice(page, 'E2E Room', 'E2E Source');
  await createDevice(page, 'E2E Room', 'E2E Destination');
  await createTerminalBlock(page, 'E2E Room', 'E2E TB A', 1);
  await createTerminalBlock(page, 'E2E Room', 'E2E TB B', 2);

  await connectPorts(page, 'E2E Source', 'SDI OUT-001', 'SDI IN-001', 'E2E Destination');
  await clearConnection(page, 'E2E Source', 'SDI OUT-001');
  await connectPorts(page, 'E2E Source', 'SDI OUT-001', 'SDI IN-001', 'E2E Destination');
  await connectPorts(page, 'E2E Source', 'SDI OUT-002', 'E2E-TB-A (R)-01');
  await connectPorts(page, 'E2E TB A', 'E2E-TB-A (F)-01', 'E2E-TB-B (F)-01');

  await page.getByRole('button', { name: /E2E Destination/ }).click();
  await page.getByRole('button', { name: 'Delete Device' }).click();
  await confirmDeviceDeletion(page);
  await page.getByRole('button', { name: /E2E Source/ }).click();
  await page.getByLabel('Connect SDI OUT-001').click();
  await page.getByLabel('Search ports').fill('E2E Destination');
  await expect(page.getByText('No matching ports.')).toBeVisible();
  await page.keyboard.press('Escape');

  await validateProject(page);
  await page.getByRole('button', { name: 'Cables' }).click();
  await expect(page.getByText(/of \d+ cable\(s\) shown/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filter System status' })).toBeVisible();

  await page.reload();
  await expectProject(page, 'Untitled Project');
  await expect(page.getByRole('button', { name: /E2E Source/ })).toBeVisible();

  const exportedBeforeImport = await exportProject(page);
  const beforeDomainData = normalizeExportedDomainData(exportedBeforeImport);

  await createNewProject(page);
  await expectProject(page, 'Untitled Project');
  await importProject(page, exportedBeforeImport.path);
  await expect(page.getByRole('button', { name: /E2E Source/ })).toBeVisible();

  const exportedAfterImport = await exportProject(page);

  expect(normalizeExportedDomainData(exportedAfterImport)).toEqual(beforeDomainData);
});

test('imports current files and rejects older versions without replacing the open project', async ({
  page,
}) => {
  await importProject(page, currentSamplePath);
  await expectProject(page, 'StudioWire Engineering Demo');
  const unsupported = JSON.parse(readFileSync(currentSamplePath, 'utf8'));
  unsupported.schemaVersion = '0.2.9.10';
  await page.locator('input[aria-label="Import Project JSON"]').setInputFiles({
    name: 'unsupported.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(unsupported)),
  });
  await expect(page.getByRole('alert')).toContainText('Unsupported schemaVersion');
  await expectProject(page, 'StudioWire Engineering Demo');
});

test('rejects malformed import without losing the open project', async ({ page }) => {
  await loadSample(page);
  await importProject(page, invalidSamplePath);
  await expect(page.getByRole('alert')).toContainText('status');
  await expectProject(page, 'StudioWire Engineering Demo');
});

test('edits settings and connector compatibility data', async ({ page }) => {
  await loadSample(page);
  await configureSettings(page);
  await page.getByRole('tab', { name: 'Connector Groups' }).click();
  await expect(page.getByText('Video connector group')).toBeVisible();
});

test('creates a device through Add Device defaults and port-group edits', async ({ page }) => {
  await loadSample(page);
  await locationButton(page, 'Engineering Room').click({ button: 'right' });
  await page.getByText('Add Device').click();

  await expect(page.getByRole('heading', { name: 'Add Device' })).toBeVisible();
  await page.getByRole('tab', { name: 'I/O' }).click();
  await expect(page.getByText('SDI IN')).toBeVisible();
  await expect(page.getByText('SDI OUT')).toBeVisible();
  await expect(page.getByText('V-125 -> V-128')).toBeVisible();
  await expect(page.getByText('V-129 -> V-132')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Device' })).toBeDisabled();

  await page.getByRole('tab', { name: 'General' }).click();
  await page.locator('#device-name').fill('E2E Detailed Source');
  await page.locator('#device-category').click();
  await page.getByRole('option', { name: 'Audio' }).click();
  await page.getByRole('tab', { name: 'I/O' }).click();
  await expect(page.getByText('AUDIO IN')).toBeVisible();
  await expect(page.getByText('AUDIO OUT')).toBeVisible();
  await expect(page.getByText('A-009 -> A-012')).toBeVisible();
  await expect(page.getByText('A-013 -> A-016')).toBeVisible();

  await page.getByRole('button', { name: 'Add I/O Interface' }).click();
  await expect(page.getByText('A-017 -> A-017')).toBeVisible();
  await page.getByLabel('Remove PORTS').click();
  await expect(page.getByText('A-017 -> A-017')).not.toBeVisible();

  await page.getByRole('button', { name: 'Create Device' }).click();
  await expect(page.getByRole('button', { name: /E2E Detailed Source/ })).toBeVisible();

  const exported = await exportProject(page);
  const device = exported.devices.find((item: any) => item.name === 'E2E Detailed Source');

  expect(device).toBeTruthy();
  expect(device.code).toBe('E2E-DETAILED-SOURCE');
  const devicePortGroups = exported.portGroups.filter((group: any) => group.deviceId === device.id);
  expect(devicePortGroups).toEqual([
    expect.objectContaining({
      name: 'AUDIO IN',
      connectorTypeId: 'connector-xlr',
      firstCableNumber: 9,
      lastCableNumber: 12,
      createPlannedCables: true,
    }),
    expect.objectContaining({
      name: 'AUDIO OUT',
      connectorTypeId: 'connector-xlr',
      firstCableNumber: 13,
      lastCableNumber: 16,
      createPlannedCables: true,
    }),
  ]);
  expect(exported.ports.filter((port: any) => port.deviceId === device.id)).toHaveLength(8);
  expect(exported.cables.filter((cable: any) => cable.prefix === 'A')).toHaveLength(16);
});

test('exercises rack multi-view drag and navigator collapse/context menu workflows', async ({ page }) => {
  await loadSample(page);
  await page.getByLabel('Collapse Engineering Room').click();
  await expect(rackTreeButton(page, 'Engineering Rack')).not.toBeVisible();
  await page.getByLabel('Expand Engineering Room').click();
  await expect(rackTreeButton(page, 'Engineering Rack')).toBeVisible();

  await createRack(page, 'Engineering Room', 'E2E Rack B');
  await rackTreeButton(page, 'Engineering Rack').click();
  await page.getByLabel('Add rack to canvas').click();
  await page.getByRole('option', { name: 'Engineering Room / E2E Rack B' }).click();

  const sourceRack = page.locator('.rack-canvas-card', { hasText: 'Engineering Rack' });
  const targetRack = page.locator('.rack-canvas-card', { hasText: 'E2E Rack B' });

  await expect(sourceRack.locator('.rack-device-block', { hasText: 'SDI Source' })).toBeVisible();
  await expect(targetRack).toBeVisible();
  await page.evaluate(() => {
    const rackCards = Array.from(document.querySelectorAll<HTMLElement>('.rack-canvas-card'));
    const sourceCard = rackCards.find((card) => card.textContent?.includes('Engineering Rack'));
    const targetCard = rackCards.find((card) => card.textContent?.includes('E2E Rack B'));
    const sourceBlock = Array.from(
      sourceCard?.querySelectorAll<HTMLElement>('.rack-device-block') ?? [],
    ).find((block) => block.textContent?.includes('SDI Source'));
    const targetStack = targetCard?.querySelector<HTMLElement>('.rack-stack');

    if (!sourceBlock || !targetStack) {
      throw new Error('Rack drag test elements not found.');
    }

    const rect = targetStack.getBoundingClientRect();
    const dataTransfer = new DataTransfer();
    const dragOptions = {
      bubbles: true,
      cancelable: true,
      clientY: rect.bottom - 22,
      dataTransfer,
    };

    sourceBlock.dispatchEvent(new DragEvent('dragstart', dragOptions));
    targetStack.dispatchEvent(new DragEvent('dragover', dragOptions));
    targetStack.dispatchEvent(new DragEvent('drop', dragOptions));
    sourceBlock.dispatchEvent(new DragEvent('dragend', dragOptions));
  });
  await expect(targetRack.locator('.rack-device-block', { hasText: 'SDI Source' })).toBeVisible();

  const exported = await exportProject(page);
  const movedDevice = exported.devices.find((device: any) => device.name === 'SDI Source');
  const targetRackData = exported.racks.find((rack: any) => rack.name === 'E2E Rack B');

  expect(movedDevice.rackId).toBe(targetRackData.id);
  expect(movedDevice.rackBottomRu).toBeGreaterThan(0);
});

test('deletes a device and removes reconnection candidates', async ({ page }) => {
  await loadSample(page);
  await page.getByRole('button', { name: /^SDI Monitor Device/ }).click();
  await page.getByRole('button', { name: 'Delete Device' }).click();
  await confirmDeviceDeletion(page);
  await page.getByRole('button', { name: /^SDI Source Device/ }).click();
  await page.getByLabel('Connect SDI OUT-001').click();
  await page.getByLabel('Search ports').fill('SDI Monitor');
  await expect(page.getByText('No matching ports.')).toBeVisible();
});

test('exports and re-imports JSON', async ({ page }) => {
  await loadSample(page);
  const exported = await exportProject(page);

  expect(exported.schemaVersion).toBe(STUDIOWIRE_CURRENT_VERSION);
  await importProject(page, exported.path);
  await expectProject(page, 'StudioWire Engineering Demo');
});

test('handles storage failure and preserves rejected stored data', async ({ browser }) => {
  const blockedPage = await browser.newPage();
  watchPageErrors(blockedPage);
  await blockedPage.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked storage');
      },
    });
  });
  await blockedPage.goto('/');
  await expect(blockedPage.getByText(/Autosave unavailable/)).toBeVisible();
  expect(pageErrors.get(blockedPage) ?? []).toEqual([]);
  await blockedPage.close();

  const page = await browser.newPage();
  watchPageErrors(page);
  await page.addInitScript(() => {
    window.localStorage.setItem('studiowire.io.project.current', '{');
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Autosave paused/ })).toBeVisible();
  await loadSample(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.localStorage.getItem('studiowire.io.project.current'))).toBe('{');
  await page.getByRole('button', { name: /Autosave paused/ }).click();
  const replace = page.getByRole('button', { name: 'Replace stored project and resume' });
  await expect(replace).toBeDisabled();
  await page.getByRole('checkbox').check();
  await replace.click();
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem('studiowire.io.project.current')))
    .not.toBe('{');
  expect(pageErrors.get(page) ?? []).toEqual([]);
  await page.close();
});

async function configureSettings(page: Page) {
  await page.getByLabel('Project actions').click();
  await page.getByText('Project Settings').click();
  await page.getByRole('tab', { name: 'Connectors' }).click();
  await page.getByPlaceholder('New connector').fill('E2E Connector');
  await page.getByRole('button', { name: 'Add Connector' }).click();
  await expect(page.locator('input[value="E2E Connector"]')).toBeVisible();
}

async function createLocation(page: Page, name: string) {
  await page.getByText('Create a location', { exact: true }).click({ button: 'right' });
  await page.getByText('Add Location').click();
  await page.locator('#location-name').fill(name);
  await page.getByRole('button', { name: 'Add Location' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

async function createRack(page: Page, locationName: string, rackName: string) {
  await locationButton(page, locationName).click({ button: 'right' });
  await page.getByText('Add Rack').click();
  await page.locator('#rack-name').fill(rackName);
  await page.getByRole('button', { name: 'Add Rack' }).click();
  await expect(rackTreeButton(page, rackName)).toBeVisible();
}

async function createDevice(page: Page, locationName: string, deviceName: string) {
  await locationButton(page, locationName).click({ button: 'right' });
  await page.getByText('Add Device').click();
  await page.locator('#device-name').fill(deviceName);
  await page.getByRole('button', { name: 'Create Device' }).click();
  await expect(page.getByRole('button', { name: new RegExp(deviceName) })).toBeVisible();
}

async function createTerminalBlock(page: Page, locationName: string, tbName: string, bottomRu: number) {
  await locationButton(page, locationName).click({ button: 'right' });
  await page.getByText('Add TB').click();
  await page.locator('#tb-name').fill(tbName);
  await page.locator('#tb-count').fill('2');
  await page.locator('#tb-bottom-ru').fill(String(bottomRu));
  await page.getByRole('button', { name: 'Create TB' }).click();
  await expect(page.getByRole('button', { name: new RegExp(tbName) })).toBeVisible();
}

async function connectPorts(
  page: Page,
  sourceNodeName: string,
  fromLabel: string,
  toLabel: string,
  searchTerm = toLabel,
) {
  await page.getByRole('button', { name: new RegExp(sourceNodeName) }).click();
  await page.getByLabel(`Connect ${fromLabel}`).click();
  await page.getByLabel('Search ports').fill(searchTerm);
  await page.locator('.crosspoint-menu').getByText(toLabel, { exact: true }).click();
  await expect(
    page.getByText(new RegExp(`connected ${escapeRegExp(fromLabel)} to ${escapeRegExp(toLabel)}`)),
  ).toBeVisible();
}

async function clearConnection(page: Page, sourceNodeName: string, fromLabel: string) {
  await page.getByRole('button', { name: new RegExp(sourceNodeName) }).click();
  await page.getByLabel(`Connect ${fromLabel}`).click();
  await page.getByText('Clear connection').click();
  await expect(page.getByText(`Connection cleared for ${fromLabel}`)).toBeVisible();
}

async function validateProject(page: Page) {
  await page.getByLabel('Project actions').click();
  await page.getByText('Validate').click();
  await expect(page.getByText('Validation passed')).toBeVisible();
}

async function createNewProject(page: Page) {
  await page.getByLabel('Project actions').click();
  await page.getByText('New Project').click();
}

async function exportProject(page: Page): Promise<Record<string, any> & { path: string }> {
  const downloadPromise = page.waitForEvent('download');

  await page.getByLabel('Project actions').click();
  await page.getByText('Export JSON').click();

  const download = await downloadPromise;
  const path = await download.path();

  expect(path).toBeTruthy();

  return {
    ...JSON.parse(readFileSync(path ?? '', 'utf8')),
    path: path ?? '',
  };
}

function normalizeExportedDomainData(project: Record<string, any>) {
  const { path: _path, ...domainData } = project;

  delete domainData.project.updatedAt;
  domainData.changeLog = domainData.changeLog.filter(
    (entry: any) => !entry.message.startsWith('Project imported from JSON'),
  );

  return domainData;
}

function locationButton(page: Page, locationName: string) {
  return page.getByRole('button', { name: new RegExp(`^${escapeRegExp(locationName)} \\d+$`) }).first();
}

function rackTreeButton(page: Page, rackName: string) {
  return page.getByRole('button', {
    name: new RegExp(`^${escapeRegExp(rackName)} Rack \\d+ RU$`),
  });
}

async function confirmDeviceDeletion(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Delete device?' });

  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Delete Device' }).click();
}

async function expectProject(page: Page, name: string) {
  await expect(page.locator('.app-brand-project', { hasText: name })).toBeVisible();
}

async function loadSample(page: Page) {
  await page.getByLabel('Project actions').click();
  await page.getByText('Load Sample').click();
  await expect(page.getByRole('region', { name: 'Project summary' })).toBeVisible();
}

async function importProject(page: Page, path: string) {
  await page.locator('input[aria-label="Import Project JSON"]').setInputFiles(path);
}

function watchPageErrors(page: Page) {
  const errors: string[] = [];

  pageErrors.set(page, errors);
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
