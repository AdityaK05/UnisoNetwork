import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const setup = fileURLToPath(new URL('../../db/setup.js', import.meta.url));
const host = '127.0.0.1';
const user = 'uniso_schema_test';
const empty = 'uniso_schema_test_dev';
const storageChild = process.argv[2] === '--storage-contracts';

function testDatabaseUrl(port: string) {
  assert.match(port, /^[1-9][0-9]{0,4}$/);
  assert.ok(Number(port) <= 65535);
  return `postgresql://${user}@${host}:${port}/${empty}`;
}

async function checkStorage(context: TestContext) {
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.DATABASE_URL, testDatabaseUrl(process.argv[3]));
  const { default: pool } = await import('../../db/index');
  try {
    const { PostgreSQLStorage } = await import('../../storage');
    const storage = new PostgreSQLStorage();
    const { rows: [creator, member] } = await pool.query<{ id: number; name: string }>(`
      INSERT INTO users (name, email, password_hash) VALUES
        ('fixture-creator', 'creator@fixture.invalid', ''),
        ('fixture-member', 'member@fixture.invalid', '')
      RETURNING id, name
    `);

    await context.test('group creation, listing and repeat joins', async () => {
      const input = {
        name: 'fixture-group', description: 'fixture-description', category: 'fixture-category',
        privacy: 'public', created_by: creator.id,
      };
      const group = await storage.createGroup(input);
      assert.ok(Number.isInteger(group.id));
      const listed = { ...group, ...input, creator_name: creator.name, member_count: 1 };
      assert.deepEqual(await storage.getGroups({}, member.id), [listed]);
      assert.deepEqual(await storage.getGroupsForUser(creator.id), [listed]);
      assert.deepEqual(await storage.getGroupsForUser(member.id), []);
      assert.equal(await storage.joinGroup(member.id, group.id), true);
      assert.equal(await storage.joinGroup(member.id, group.id), true);
      assert.deepEqual(await storage.getGroupsForUser(member.id), [{ ...listed, member_count: 2 }]);
      const memberships = await pool.query(
        'SELECT user_id, role FROM group_members WHERE group_id = $1 ORDER BY role', [group.id],
      );
      assert.deepEqual(memberships.rows, [
        { user_id: creator.id, role: 'admin' }, { user_id: member.id, role: 'member' },
      ]);
    });

    await context.test('forum threads list their authors, tags and current reply counts', async () => {
      const input = {
        title: 'fixture-thread', content: 'fixture-content', category: 'fixture-category',
        tags: ['fixture-one', 'fixture-two'], created_by: creator.id,
      };
      const thread = await storage.createForumThread(input);
      assert.ok(Number.isInteger(thread.id));
      const listed = {
        ...input, id: thread.id, created_at: thread.created_at, upvotes: 0,
        author_name: creator.name, author_avatar: null, reply_count: 0,
      };
      assert.deepEqual(await storage.getForumThreads(), [listed]);
      assert.deepEqual(await storage.getForumReplies(thread.id), []);

      const replyInput = { thread_id: thread.id, content: 'fixture-reply', created_by: member.id };
      const reply = await storage.createForumReply(replyInput);
      assert.ok(Number.isInteger(reply.id));
      assert.deepEqual(await storage.getForumReplies(thread.id), [{
        ...reply, ...replyInput, upvotes: 0, author_name: member.name, author_avatar: null,
      }]);
      assert.deepEqual(await storage.getForumThreads({ category: input.category }), [
        { ...listed, reply_count: 1 },
      ]);
    });

    await context.test('resource listings preserve the URL, text tags and poster', async () => {
      const input = {
        title: 'fixture-resource', description: 'fixture-description', resource_type: 'link',
        resource_url: 'https://fixture.invalid/resource', category: 'fixture-category',
        tags: 'fixture-one,fixture-two', posted_by: member.id,
      };
      const resource = await storage.createResource(input);
      assert.ok(Number.isInteger(resource.id));
      assert.deepEqual(await storage.getResources({ q: 'fixture-two', resource_type: input.resource_type }), [
        { ...resource, ...input, upvotes: 0, poster_name: member.name },
      ]);
      assert.deepEqual(await storage.getResources({ category: 'fixture-absent' }), []);
    });

    await context.test('events are empty', async () => {
      assert.deepEqual(await storage.getEvents(), []);
    });

    await context.test('internships are empty', async () => {
      assert.deepEqual(await storage.getInternships(), []);
    });
  } finally {
    await pool.end();
  }
}

async function freshPort() {
  const listener = createServer().listen(0, host);
  await once(listener, 'listening');
  const address = listener.address();
  await new Promise<void>(resolve => listener.close(() => resolve()));
  assert.ok(address && typeof address === 'object');
  return String(address.port);
}

const testName = storageChild
  ? 'PostgreSQLStorage contracts'
  : 'bootstrap creates the development schema only in an empty database';

test(testName, {
  skip: process.env.UNISO_SCHEMA_TEST !== '1' && 'Set UNISO_SCHEMA_TEST=1 to start disposable PostgreSQL',
}, storageChild ? checkStorage : async () => {
  const port = await freshPort();
  const root = mkdtempSync(join(tmpdir(), 'uniso-schema-'));
  const data = join(root, 'data');
  const env = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    TEMP: root,
    TMP: root,
    PGUSER: user,
    PGPASSFILE: join(root, 'no-password-file'),
  };
  const run = (command: string, args: string[]) =>
    execFileSync(command, args, { env, encoding: 'utf8', stdio: 'pipe', windowsHide: true }).trim();
  const sql = (database: string, query: string) => run('psql', [
    '-X', '-w', '-h', host, '-p', port, '-d', database, '-At', '-v', 'ON_ERROR_STOP=1', '-c', query,
  ]);
  const bootstrap = (database: string) => spawnSync(process.execPath, [
    setup, '--empty-development', database, '--port', port,
  ], { env, encoding: 'utf8' });

  try {
    console.info('Initializing disposable PostgreSQL on loopback port', port);
    run('initdb', ['-D', data, '-U', env.PGUSER, '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync']);
    execFileSync('pg_ctl', ['-D', data, '-l', join(root, 'postgres.log'), '-w', 'start',
      '-o', `-h ${host} -p ${port} -c unix_socket_directories=`], { env, stdio: 'ignore', windowsHide: true });

    console.info('Checking nonempty refusal and fresh schema');
    const occupied = 'uniso_occupied_test_dev';
    sql('postgres', `CREATE DATABASE ${occupied}`);
    sql(occupied, 'CREATE TABLE public.sentinel (id integer)');
    const refused = bootstrap(occupied);
    assert.equal(refused.status, 1, refused.stderr);
    assert.match(refused.stderr, /Bootstrap failed/);
    assert.equal(sql(occupied, "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"), 'sentinel');

    sql('postgres', `CREATE DATABASE ${empty}`);
    const created = bootstrap(empty);
    assert.equal(created.status, 0, created.stderr);
    sql(empty, `
      SELECT reset_password_token, two_factor_enabled FROM public.users LIMIT 0;
      SELECT otp_hash, salt, attempts, locked_until FROM public.otp_storage LIMIT 0;
      SELECT details, timestamp FROM public.audit_logs LIMIT 0;
      SELECT device_id FROM public.trusted_devices LIMIT 0;
      SELECT code_hash FROM public.backup_codes LIMIT 0;
      SELECT requests, expires_at FROM public.rate_limits LIMIT 0;
    `);
    assert.equal(sql(empty, `
      SELECT indisunique AND indisvalid FROM pg_index
      WHERE indexrelid = 'public.group_members_group_user_unique'::regclass
        AND indrelid = 'public.group_members'::regclass
        AND pg_get_indexdef(indexrelid, 1, true) = 'group_id'
        AND pg_get_indexdef(indexrelid, 2, true) = 'user_id'
    `), 't');
    assert.equal(bootstrap(empty).status, 1);

    const contracts = spawnSync(process.execPath, [
      '--import', 'tsx', fileURLToPath(import.meta.url), '--storage-contracts', port,
    ], {
      env: { ...env, UNISO_SCHEMA_TEST: '1', NODE_ENV: 'test', DATABASE_URL: testDatabaseUrl(port) },
      encoding: 'utf8', windowsHide: true,
    });
    if (contracts.error) throw contracts.error;
    assert.equal(contracts.status, 0, contracts.stdout + contracts.stderr);
    console.info(contracts.stdout.trim());
  } finally {
    if (existsSync(join(data, 'postmaster.pid'))) {
      console.info('Stopping disposable PostgreSQL');
      run('pg_ctl', ['-D', data, '-w', 'stop', '-m', 'smart']);
    }
    rmSync(root, { recursive: true, force: true });
  }
});