import { createServer } from 'node:http';
import { expect, test } from '@playwright/test';

test('an assertion keeps waiting while the page moves to another site', async ({ page }) => {
  const server = createServer((request, response) => response.setHeader('content-type', 'text/html').end('<h1>' + request.url.slice(1) + '</h1>'));
  await new Promise(resolve => server.listen(0, resolve));
  try {
    const { port } = server.address();
    for (let i = 0; i < 10; i++) {
      await page.goto('http://127.0.0.1:' + port + '/before');
      await page.evaluate(url => {
        setTimeout(() => {
          location.href = url;
          // A busy page leaves the probe unanswered when the navigation commits.
          const spin = () => {
            const start = performance.now();
            while (performance.now() - start < 12);
            setTimeout(spin);
          };
          spin();
        });
      }, 'http://localhost:' + port + '/after' + i);
      await expect(page.locator('h1')).toHaveText('after' + i);
    }
  } finally { server.close(); }
});
