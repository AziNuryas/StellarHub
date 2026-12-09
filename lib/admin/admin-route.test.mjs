import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);

function readSource(relativePath) {
  return readFileSync(new URL(relativePath, root), 'utf8');
}

test('/admin does not serve a page', () => {
  assert.equal(
    existsSync(new URL('app/admin/page.tsx', root)),
    false,
    'app/admin/page.tsx should not exist',
  );
});

test('robots.ts still disallows /admin/', () => {
  const robots = readSource('app/robots.ts');
  assert.match(robots, /['"]\/admin\/['"]/, 'robots.ts must keep the /admin/ disallow rule');
});

test('sitemap.ts does not advertise /admin', () => {
  const sitemap = readSource('app/sitemap.ts');
  assert.doesNotMatch(sitemap, /\/admin/, 'sitemap.ts must not contain /admin');
});

test('navigation sources do not link to /admin', () => {
  const navigationSources = [
    'components/shared/Navbar.tsx',
    'components/shared/navbar/AppNav.tsx',
    'app/page.tsx',
  ];

  for (const relativePath of navigationSources) {
    const sourceUrl = new URL(relativePath, root);
    if (!existsSync(sourceUrl)) continue;

    assert.doesNotMatch(
      readFileSync(sourceUrl, 'utf8'),
      /\/admin/,
      `${relativePath} must not contain an internal link to /admin`,
    );
  }
});
