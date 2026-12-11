import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { importProjectJsonText } from '../src/domain/projectImport';
import { STUDIOWIRE_CURRENT_VERSION } from '../src/domain/version';

const samplesDir = resolve('docs/samples');
const currentSample = join(samplesDir, 'sample-project.studiowire.json');
const invalidDir = join(samplesDir, 'invalid');

validateCurrent(currentSample);
validateUnsupportedVersion();
validateInvalidFixtures();

console.log('Fixture validation passed.');

function validateCurrent(path: string) {
  const result = importProjectJsonText(readFileSync(path, 'utf8'));

  if (!result.ok) {
    fail(`${path} failed import: ${result.error}`);
  }

  if (result.project.schemaVersion !== STUDIOWIRE_CURRENT_VERSION) {
    fail(`${path} imported as ${result.project.schemaVersion}, expected ${STUDIOWIRE_CURRENT_VERSION}.`);
  }

  const errors = result.validationIssues.filter((issue) => issue.severity === 'error');

  if (errors.length > 0) {
    fail(`${path} has validation errors: ${errors.map((issue) => issue.code).join(', ')}`);
  }
}

function validateUnsupportedVersion() {
  const project = JSON.parse(readFileSync(currentSample, 'utf8'));
  project.schemaVersion = '0.2.9.10';
  const raw = JSON.stringify(project);
  const result = importProjectJsonText(raw);
  if (result.ok || !result.errors.some((error) => error.code === 'unsupported-schema-version')) {
    fail('Earlier development formats must be rejected with an explicit version error.');
  }
  if (JSON.stringify(project) !== raw) fail('Version rejection mutated the imported payload.');
}

function validateInvalidFixtures() {
  const expectations: Record<string, { code: string; path: string }> = {
    'invalid-current-legacy-endpoints.studiowire.json': {
      code: 'schema-additional-property',
      path: '$.cables[0].sourceEndpoint',
    },
    'invalid-current-missing-settings-array.studiowire.json': {
      code: 'schema-required',
      path: '$.settings.connectorTypes',
    },
    'invalid-current-nested-additional-property.studiowire.json': {
      code: 'schema-additional-property',
      path: '$.settings.connectorTypes[0].legacyNested',
    },
    'invalid-current-terminal-block-metadata.studiowire.json': {
      code: 'schema-forbidden-property',
      path: '$.devices[2].code',
    },
    'invalid-project-status.studiowire.json': {
      code: 'schema-enum',
      path: '$.project.status',
    },
  };

  for (const file of readdirSync(invalidDir)
    .filter((name) => name.endsWith('.json'))
    .sort()) {
    const path = join(invalidDir, file);
    const result = importProjectJsonText(readFileSync(path, 'utf8'));

    if (result.ok) {
      fail(`${path} should fail structural import.`);
    }

    const expected = expectations[file];

    if (!expected) {
      fail(`${path} has no invalid fixture expectation.`);
    }

    if (!result.errors.some((error) => error.code === expected.code && error.path === expected.path)) {
      fail(`${path} did not report ${expected.code} at ${expected.path}. Got: ${result.error}`);
    }
  }
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
