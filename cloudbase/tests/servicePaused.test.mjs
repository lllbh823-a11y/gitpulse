import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createMockWxSdk, loadCloudFunction } = require('./helpers/mockWxSdk');
const message = '微信小程序端服务暂未开放';

test('all six handlers stay paused unless WEAPP_SERVICE_ENABLED is exactly true', async (t) => {
  const previous = process.env.WEAPP_SERVICE_ENABLED;
  t.after(() => {
    if (previous === undefined) delete process.env.WEAPP_SERVICE_ENABLED;
    else process.env.WEAPP_SERVICE_ENABLED = previous;
  });

  for (const value of [undefined, 'false', 'TRUE', '1']) {
    if (value === undefined) delete process.env.WEAPP_SERVICE_ENABLED;
    else process.env.WEAPP_SERVICE_ENABLED = value;

    const sdk = createMockWxSdk();
    sdk.database = sdk.getWXContext = () => assert.fail('Paused handlers must not access CloudBase');
    for (const name of ['getDailyIssue', 'searchRepos', 'bookmark', 'subscription', 'ingestIssue']) {
      const fn = loadCloudFunction(name, sdk);
      assert.deepEqual(await fn.main(), { code: 503, message }, name);
    }
    const ingest = loadCloudFunction('ingestIssue', sdk);
    const response = await ingest.main({ httpMethod: 'POST', body: 'invalid JSON' });
    assert.equal(response.statusCode, 503);
    assert.deepEqual(JSON.parse(response.body), { code: 503, message });

    const push = loadCloudFunction('sendDailyPush', sdk);
    assert.deepEqual(await push.main(), { code: 0, message, data: { skipped: true } });
    assert.equal(sdk.initCalls.length, 0);
    assert.equal(sdk.__test.getSentMessages().length, 0);
  }
});
