import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);

function readSource(relativePath) {
  return readFileSync(new URL(relativePath, root), 'utf8');
}

test('post detail page renders a comment panel, sends comments, and deletes own comments', () => {
  const source = readSource('app/post/[id]/page.tsx');

  assert.match(source, /MessageCircle/, 'comment action icon must be imported');
  assert.match(source, /showComments/, 'comment panel toggle state must exist');
  assert.match(source, /\.from\('comments'\)\s*\n?\s*\.insert\(/, 'comment composer must insert into comments');
  assert.match(source, /\.from\('comments'\)\s*\n?\s*\.delete\(/, 'comment delete must call delete');
  assert.match(source, /Gagal mengirim komentar/, 'failed insert must surface an error toast');
  assert.doesNotMatch(source, /bg-\[#0a0a0f\]/, 'post detail must not hardcode a dark background');
});

test('feed comment action rolls back the optimistic comment when the insert fails', () => {
  const source = readSource('app/feed/page.tsx');

  assert.match(source, /tempId/, 'optimistic comment must track a temporary id');
  assert.match(
    source,
    /filter\(c=>c\.id!==tempId\)/,
    'failed insert must remove the optimistic comment',
  );
  assert.match(source, /attachComments/, 'fetchPosts must re-attach comments after a reduced fallback');
});

test('feed like feedback only animates on user action, not on every render', () => {
  const source = readSource('app/feed/page.tsx');

  assert.doesNotMatch(
    source,
    /\.abt-lk svg\{animation:hpop/,
    'liked state alone must not trigger the pop animation on every render',
  );
  assert.match(source, /\.abt-lk\.abt-pop svg\{animation:hpop/, 'pop animation must be opt-in via class');
});

test('client auth redirect uses client-side navigation instead of a full page reload', () => {
  const source = readSource('components/ClientLayout.tsx');

  assert.doesNotMatch(
    source,
    /window\.location\.href\s*=\s*['"]\/login/,
    'must not hard-reload to /login and wipe in-flight state',
  );
  assert.match(source, /router\.replace\(/, 'redirect must use the Next router');
});

test('theme is applied before hydration and toasts follow the active theme', () => {
  const layout = readSource('app/layout.tsx');
  assert.match(layout, /stellarhub_theme/, 'layout must read the saved theme early');
  assert.match(layout, /setAttribute\('data-theme'/, 'layout must set data-theme before paint');
  assert.match(layout, /suppressHydrationWarning/, 'html must tolerate the pre-hydration theme attribute');
  assert.match(layout, /ThemedToaster/, 'toasts must use the themed toaster');

  const toaster = readSource('components/providers/ThemedToaster.tsx');
  assert.match(toaster, /theme=\{resolved === 'light' \? 'light' : 'dark'\}/);
});

test('navbar has light-theme tokens for authenticated navigation', () => {
  const source = readSource('components/shared/Navbar.tsx');

  assert.match(source, /\[data-theme="light"\]/, 'navbar must style a light theme');
  assert.match(source, /--nav-surface/, 'navbar must consume a themed surface variable');
});

test('feed social tables migration exists and covers the missing schema', () => {
  const path = 'supabase/migrations/20261226000000_add_feed_social_tables.sql';
  assert.ok(existsSync(new URL(path, root)), `${path} must exist`);
  const sql = readSource(path);

  for (const table of [
    'likes',
    'comments',
    'post_images',
    'bookmarks',
    'follows',
    'user_preferences',
    'blocked_users',
  ]) {
    assert.match(
      sql,
      new RegExp(`create table if not exists public\\.${table}\\b`),
      `migration must create public.${table}`,
    );
  }
  assert.match(sql, /follows_follower_id_fkey/, 'follows FK name is relied on by PostgREST joins');
  assert.match(sql, /follows_following_id_fkey/, 'follows FK name is relied on by PostgREST joins');
  assert.match(sql, /create (or replace )?view public\.shared_observation_logs/i);
  assert.doesNotMatch(sql, /bookmarks[\s\S]*?title text/, 'bookmarks.title does not exist in production');
});

test('feed comments can be liked and replied, and the buttons are wired', () => {
  const source = readSource('app/feed/page.tsx');

  assert.match(source, /from\('comment_likes'\)\s*\n?\s*\.insert\(/, 'comment like must insert into comment_likes');
  assert.match(source, /from\('comment_likes'\)\s*\n?\s*\.delete\(/, 'comment unlike must delete from comment_likes');
  assert.match(source, /parent_id:\s*parentId/, 'replies must persist parent_id');
  assert.match(source, /buildThreads\(/, 'comments must be grouped into threads');
  assert.match(source, /onToggleCommentLike=/, 'comment like handler must be passed to the card');
  assert.match(source, /onDeleteComment=/, 'comment delete handler must be passed to the card');
  assert.doesNotMatch(
    source,
    /cursor:'pointer',fontWeight:600,padding:0\}\}>Like<\/button>/,
    'comment Like must not stay a dead button',
  );
  assert.doesNotMatch(
    source,
    /cursor:'pointer',fontWeight:600,padding:0\}\}>Reply<\/button>/,
    'comment Reply must not stay a dead button',
  );
});

test('post detail comments support like and reply', () => {
  const source = readSource('app/post/[id]/page.tsx');

  assert.match(source, /comment_likes\(id, user_id\)/, 'detail query must embed comment likes');
  assert.match(source, /from\('comment_likes'\)/, 'detail must toggle comment likes');
  assert.match(source, /Balas/, 'detail must offer a reply action');
  assert.match(source, /parent_id:\s*parentId/, 'detail replies must persist parent_id');
  assert.match(source, /buildThreads\(/, 'detail must group comments into threads');
});

test('comment_likes migration exists for rebuilding the schema', () => {
  const path = 'supabase/migrations/20261227000000_add_comment_likes.sql';
  assert.ok(existsSync(new URL(path, root)), `${path} must exist`);
  const sql = readSource(path);
  assert.match(sql, /create table if not exists public\.comment_likes/);
  assert.match(sql, /comment_likes_unique unique \(comment_id, user_id\)/);
  assert.match(sql, /comment_likes_insert_own/);
});

test('theme choices persist through the theme context, not a bare DOM attribute', () => {
  const settings = readSource('app/settings/page.tsx');

  assert.match(settings, /const previewTheme = \(next: 'dark' \| 'light' \| 'system'\)/, 'previewTheme must accept the system theme');
  assert.match(settings, /setTheme\(next\)/, 'previewTheme must go through the theme context');
  assert.doesNotMatch(
    settings,
    /document\.documentElement\.setAttribute\('data-theme', theme\)/,
    'must not write data-theme directly, which skips persistence',
  );
  assert.doesNotMatch(
    settings,
    /localStorage\.setItem\('stellarhub_theme', preferences\.theme\);\s*\n\s*document\.documentElement\.setAttribute/,
    'saving settings must not bypass the theme context',
  );

  const ctx = readSource('app/contexts/ThemeContext.tsx');
  assert.match(ctx, /prefers-color-scheme/, 'system theme must resolve against the OS preference');
  assert.match(ctx, /addEventListener\('change'/, 'system theme must follow live OS changes');
  assert.match(ctx, /localStorage\.setItem\(STORAGE_KEY/, 'theme changes must be persisted');
});

test('failed likes roll back in place instead of refetching the whole feed', () => {
  const source = readSource('app/feed/page.tsx');
  const start = source.indexOf('const handleLike=');
  assert.ok(start > 0, 'handleLike must exist');
  const block = source.slice(start, source.indexOf('const handleComment=', start));

  assert.doesNotMatch(block, /fetchPosts\(\)/, 'a failed like must not wipe the feed');
  assert.match(block, /applyLike\(p,user\.id,alreadyLiked\)/, 'a failed like must revert the optimistic state');
});

test('pages that render under the navbar honour the light theme tokens', () => {
  for (const path of ['app/notifications/page.tsx', 'app/profile/page.tsx']) {
    const source = readSource(path);
    assert.match(source, /\[data-theme="light"\]/, `${path} must define light theme tokens`);
  }

  const explore = readSource('app/explore/page.tsx');
  assert.doesNotMatch(explore, /background: '#0b0e1a'/, 'explore modal must not hardcode a dark surface');
});

test('landing page follows the app theme instead of a fixed dark palette', () => {
  const source = readSource('app/page.tsx');

  assert.match(source, /\[data-theme="light"\] \.lp-root/, 'landing must override tokens for the light theme');
  assert.match(source, /--lp-bg/, 'landing must expose a themed background token');
  assert.match(source, /className="lp-root"/, 'landing root must carry the token scope');

  // The old palette was a hardcoded hex object interpolated into inline styles.
  assert.doesNotMatch(source, /bg: '#05070f'/, 'landing background must not be hardcoded');
  assert.doesNotMatch(source, /textMuted: '#94a3b8'/, 'landing muted text must not be hardcoded');
  assert.doesNotMatch(source, /border: 'rgba\(255, 255, 255, 0\.08\)'/, 'landing border must not be hardcoded');

  // @import must stay first, otherwise browsers drop it and the fonts never load.
  const styleStart = source.indexOf('<style>{`');
  assert.ok(styleStart > 0, 'landing must render a style block');
  const firstRule = source.slice(styleStart + '<style>{`'.length).trimStart();
  assert.ok(
    firstRule.startsWith('@import'),
    '@import must be the first statement in the landing style block',
  );
});
