const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loginHandler() {
  const calls = { native: 0, jwt: 0, mfa: 0 };
  const dependencies = {
    'next/server': { NextResponse: { json: (body, options) => Response.json(body, options) } },
    '@/lib/prisma': { prisma: { user: { findUnique: async () => ({
      id: 'user-1', email: 'user@example.com', password: 'hash',
      twoFactorEnabled: true, twoFactorSecret: 'secret',
    }) } } },
    bcryptjs: { compare: async (password) => password === 'correct-password' },
    '@/lib/auth-helpers': { signJwtToken: async () => { calls.jwt++; return 'jwt-token'; } },
    '@/lib/utils/mfa': { verifyMfaToken: (code) => { calls.mfa++; return code === '123456'; } },
    '@/lib/server/mobile-session': { createMobileSession: async () => {
      calls.native++;
      return { token: 'bm_native-token', expiresAt: '2026-10-01T00:00:00Z' };
    } },
  };
  const source = fs.readFileSync(require.resolve('../app/api/v1/auth/login/route.ts'), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: (name) => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return {
    calls,
    login: (body = {}) => exports.POST(new Request('https://example.com/api/v1/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'correct-password', ...body }),
    })),
  };
}

test('native login issues a native token without MFA for an MFA-enabled account', async () => {
  const { login, calls } = loginHandler();
  const response = await login({ sessionType: 'native' });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).sessionType, 'native');
  assert.deepEqual(calls, { native: 1, jwt: 0, mfa: 0 });
});

test('native login still rejects incorrect passwords', async () => {
  const { login, calls } = loginHandler();
  assert.equal((await login({ sessionType: 'native', password: 'wrong' })).status, 401);
  assert.deepEqual(calls, { native: 0, jwt: 0, mfa: 0 });
});

test('non-native logins still require and validate MFA before issuing JWTs', async () => {
  for (const sessionType of [undefined, 'jwt', 'Native', true]) {
    const { login, calls } = loginHandler();
    assert.equal((await (await login({ sessionType })).json()).mfaRequired, true);
    assert.equal((await login({ sessionType, totpCode: '000000' })).status, 401);
    assert.equal(calls.jwt, 0);
    const result = await (await login({ sessionType, totpCode: '123456' })).json();
    assert.equal(result.sessionType, 'jwt');
    assert.equal(calls.jwt, 1);
    assert.equal(calls.native, 0);
  }
});
