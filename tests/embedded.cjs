// Local regression harness for the exported GTM scenarios. Also run them in GTM
// to check the sandbox, and in Preview to check real permissions and timing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {tests, code} = JSON.parse(fs.readFileSync(0, 'utf8'));
const run = new Function('require', 'data', code);
for (const test of tests.scenarios) {
  const api = {makeNumber: Number, getType: x => Array.isArray(x) ? 'array' : typeof x};
  const calls = new Set();
  const mock = (name, fn) => {
    api[name] = (...args) => { calls.add(name); return fn(...args); };
  };
  const mockObject = (name, value) => { api[name] = value; };
  const runCode = data => run(name => {
    assert(Object.hasOwn(api, name), name);
    return api[name];
  }, {...data, gtmOnSuccess: () => calls.add('gtmOnSuccess')});
  const assertApi = name => ({
    wasCalled: () => assert(calls.has(name)),
    wasNotCalled: () => assert(!calls.has(name))
  });
  const assertThat = value => ({
    isEqualTo: expected => assert.deepEqual(value, expected),
    isUndefined: () => assert.equal(value, undefined)
  });
  console.log(test.name);
  new Function('mock','mockObject','runCode','assertApi','assertThat',
    tests.setup + '\n' + test.code)(mock, mockObject, runCode, assertApi, assertThat);
  assert(calls.has('gtmOnSuccess'));
}
console.log('Passed', tests.scenarios.length, 'embedded scenarios under Node');
