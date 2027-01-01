import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const fixtures = join(packageRoot, 'test', 'fixtures', 'frames');
const executable = process.env.BLOODWRIGHT_TEST_CHROME;
const live = { skip: !executable && 'Set BLOODWRIGHT_TEST_CHROME for live Chrome tests', timeout: 120_000 };
const playwright = join(dirname(createRequire(import.meta.url).resolve('@playwright/test/package.json')), 'cli.js');

const browserPath = async () => executable.includes('/') ? executable : (await exec('which', [executable])).stdout.trim();

// Each spec passes on both runners, so it describes Playwright's behavior and not only ours.
for (const spec of (await readdir(fixtures)).filter(name => name.endsWith('.spec.mjs'))) {
  const path = join(fixtures, spec);

  test(`${spec} on Bloodwright`, live, async () => {
    const { stdout } = await exec(process.execPath, [join(packageRoot, 'cli.js'), 'test', path, '--executable-path', await browserPath()]);
    assert.match(stdout, /[1-9]\d* passed, 0 failed, 0 skipped/);
  });

  test(`${spec} on Playwright`, live, async t => {
    const root = await mkdtemp(join(packageRoot, 'test', '.playwright-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const config = join(root, 'playwright.config.mjs');
    await writeFile(config, `export default ${JSON.stringify({
      testDir: fixtures, testMatch: spec, reporter: 'line', outputDir: join(root, 'results'),
      use: { launchOptions: { executablePath: await browserPath() } },
    })};`);
    await exec(process.execPath, [playwright, 'test', '-c', config]);
  });
}
