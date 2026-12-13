// Run with node tests/readiness.cjs. Exercises the actual template with mocked GTM APIs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tpl = fs.readFileSync(path.join(__dirname, '../GTM Consent for CookieConsent.tpl'), 'utf8');
const section = name => tpl.split('___' + name + '___')[1].split('___')[0];
const run = new Function('require', 'data', section('SANDBOXED_JS_FOR_WEB_TEMPLATE'));
const fields = JSON.parse(section('TEMPLATE_PARAMETERS'));
const wait = fields.flatMap(group => group.subParams).find(f => f.name === 'wait_for_update');
assert.equal(wait.defaultValue, 500);
const permissions = JSON.parse(section('WEB_PERMISSIONS')).map(p => p.instance.key.publicId);
assert(!permissions.includes('get_cookies') && !permissions.includes('access_local_storage'));

function page(ready, accepted, valid) {
  const defaults = [], updates = [], events = [], store = new Map();
  const api = {
    templateStorage: {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v)},
    copyFromWindow: name => name === 'cookieConsentReady' && ready,
    callInWindow: name => {
      assert(ready);
      return {
        'CookieConsent.getConfig': {marketing: {enabled:true}, analytics: {enabled:true}, necessary: {enabled:true, readOnly:true}},
        'CookieConsent.getUserPreferences': {acceptedCategories: accepted},
        'CookieConsent.validConsent': valid,
        'CookieConsent.getCookie': {consentId: 'test', consentTimestamp: 'original', lastConsentTimestamp: 'latest'}
      }[name];
    },
    getType: x => Array.isArray(x) ? 'array' : typeof x,
    makeNumber: Number, gtagSet() {},
    createQueue: () => e => events.push(e),
    setDefaultConsentState: d => defaults.push(d),
    updateConsentState: u => updates.push(u)
  };
  function fire(event) {
    let done = 0;
    api.copyFromDataLayer = () => event;
    run(k => api[k], {
      consentMapping: [
        {gtmCategory:'security_storage', ccCategory:'necessary'},
        {gtmCategory:'strictly_necessary', ccCategory:'necessary'},
        {gtmCategory:'ad_storage', ccCategory:'marketing'},
        {gtmCategory:'analytics_storage', ccCategory:'analytics'}
      ],
      wait_for_update: wait.defaultValue, onFirstConsent:'onFirstConsent',
      onChange:'onChange', onUpdateEnabled:true, onUpdate:'consent_update',
      gtmOnSuccess: () => done++
    });
    assert.equal(done, 1);
  }
  fire('gtm.init_consent');
  assert.deepEqual(defaults, [{ad_storage:'denied',analytics_storage:'denied',security_storage:'denied',wait_for_update:500}]);
  assert.equal(updates.length, ready ? 1 : 0);
  return {fire, defaults, updates, events, set(categories, choice) {
    ready = true; accepted = categories; valid = choice;
  }};
}

(async () => {
  const optIn = page(true, [], false);
  assert.deepEqual(optIn.updates, [{ad_storage:'denied', analytics_storage:'denied', security_storage:'granted'}]);
  assert.equal(optIn.events.length, 0);
  const early = page(true, ['analytics'], true);
  early.fire('cookieconsent_ready');
  assert.equal(early.updates.length, 1);
  assert.equal(early.updates[0].analytics_storage, 'granted');
  const late = page(false, [], false);
  await new Promise(resolve => setTimeout(resolve, 550));
  late.set([], false);
  late.fire('cookieconsent_ready');
  late.fire('cookieconsent_ready');
  assert.deepEqual(late.updates, [{ad_storage:'denied',analytics_storage:'denied',security_storage:'granted'}]);
  assert.equal(late.events.length, 0);
  late.set([], true);
  late.fire('onFirstConsent');
  assert.equal(late.events[0].consent_id, 'test');
  assert.equal(late.updates.length, 1);
  late.set(['marketing'], true);
  late.fire('onChange');
  late.fire('onChange');
  assert.equal(late.updates[1].ad_storage, 'granted');
  late.set([], true);
  late.fire('onChange');
  assert.equal(late.updates[2].ad_storage, 'denied');
  assert.equal(late.defaults.length, 1);
  assert.equal(late.events.length, 3);
  assert.equal(late.events[1].consent_timestamp, 'original');
  assert.equal(late.events[1].last_consent_timestamp, 'latest');
  const optOut = page(true, ['analytics'], false);
  assert.equal(optOut.updates[0].analytics_storage, 'granted');
  console.log('Readiness tests passed');
})();
