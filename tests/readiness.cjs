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

function page(ready, accepted, valid, options = {}, mode = 'opt-in') {
  const output = [];
  let timestamp = 'first';
  const defaults = [], updates = [], events = [], store = new Map();
  const api = {
    templateStorage: {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v)},
    copyFromWindow: name => name === 'cookieConsentReady' && ready,
    callInWindow: (name, field) => {
      if (name === 'CookieConsent.getCookie') assert.equal(valid, true);
      if (name === 'CookieConsent.getConfig' && field === 'mode') return mode;
      assert(ready);
      return {
        'CookieConsent.getConfig': {marketing: {enabled:true}, analytics: {enabled:true}, necessary: {enabled:true, readOnly:true}},
        'CookieConsent.getUserPreferences': {acceptedCategories: accepted},
        'CookieConsent.validConsent': valid,
        'CookieConsent.getCookie': {consentId: 'test', consentTimestamp: 'original', lastConsentTimestamp: timestamp}
      }[name];
    },
    getType: x => Array.isArray(x) ? 'array' : typeof x,
    makeNumber: Number, gtagSet() {},
    createQueue: () => e => {
      assert(updates.length > 0);
      output.push(e);
      if (e.event === 'consent_update') events.push(e);
    },
    setDefaultConsentState: d => defaults.push(d),
    updateConsentState: u => updates.push(u)
  };
  function fire(event, overrides = {}) {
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
      ...options, ...overrides, gtmOnSuccess: () => done++
    });
    assert.equal(done, 1);
  }
  fire('gtm.init_consent');
  assert.deepEqual(defaults, [{ad_storage:'denied',analytics_storage:'denied',security_storage:'denied',wait_for_update:500}]);
  assert.equal(updates.length, ready ? 1 : 0);
  return {fire, defaults, updates, events, output, set(categories, choice, time = 'first') {
    timestamp = time; ready = true; accepted = categories; valid = choice;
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
  late.fire('cookieconsent_ready');
  assert.deepEqual(late.output, []);
  assert.equal(late.updates.length, 0);
  await new Promise(resolve => setTimeout(resolve, 550));
  late.set([], false);
  late.fire('cookieconsent_ready');
  late.fire('cookieconsent_ready');
  assert.deepEqual(late.updates, [{ad_storage:'denied',analytics_storage:'denied',security_storage:'granted'}]);
  assert.equal(late.events.length, 0);
  late.set([], true);
  late.fire('onFirstConsent');
  late.fire('onFirstConsent');
  assert.equal(late.events.length, 1);
  assert.equal(late.events[0].consent_explicit, true);
  assert.equal(late.events[0].consent_id, 'test');
  assert.equal(late.updates.length, 1);
  late.set(['marketing'], true, 'latest');
  late.fire('onChange');
  late.fire('onChange');
  assert.equal(late.updates[1].ad_storage, 'granted');
  late.set([], true, 'withdrawn');
  late.fire('onChange');
  assert.equal(late.updates[2].ad_storage, 'denied');
  assert.equal(late.defaults.length, 1);
  assert.equal(late.events.length, 3);
  assert.equal(late.events[1].consent_timestamp, 'original');
  assert.equal(late.events[1].last_consent_timestamp, 'latest');
  const optOut = page(true, ['analytics'], false, {}, 'opt-out');
  const rejected = page(true, ['necessary'], true, {}, 'opt-out');
  assert.equal(rejected.output[0].analytics_storage, 'denied');
  assert.equal(late.events[1].consent_mode, 'opt-in');

  assert.equal(optOut.updates[0].analytics_storage, 'granted');
  for (const current of [early, optIn, optOut, late, rejected]) {
    const explicit = current === early || current === rejected;
    const mode = current === optOut || current === rejected ? 'opt-out' : 'opt-in';
    const metadata = explicit ? {consent_id:'test', consent_timestamp:'original', last_consent_timestamp:'first'} : {};
    assert.deepEqual(current.output.filter(e => e.event === 'consent_ready'),
      [{event:'consent_ready', consent_explicit: explicit, consent_mode: mode, ...metadata, ...current.updates[0]}]);
  }
  assert.deepEqual(late.output.map(e => e.event), ['consent_ready', 'consent_update', 'consent_update', 'consent_update']);
  const same = page(true, ['analytics'], false);
  same.set(['analytics'], true);
  same.fire('onFirstConsent');
  assert.equal(same.updates.length, 1);
  assert.deepEqual(same.output.map(e => e.consent_explicit), [false, true]);
  const disabled = page(true, [], true, {onReadyEnabled:false});
  disabled.fire('onFirstConsent');
  assert.deepEqual(disabled.output.map(e => e.event), ['consent_update']);
  const custom = page(true, [], true, {onReady:'resolved', onUpdateEnabled:false});
  custom.fire('onFirstConsent');
  assert.deepEqual(custom.output.map(e => e.event), ['resolved']);
  const collision = page(true, [], true, {onReady:'cookieconsent_ready', onUpdate:'onFirstConsent'});
  collision.fire('onFirstConsent');
  assert.deepEqual(collision.output, []);
  const extra = {consentMapping:[{gtmCategory:'ad_user_data', ccCategory:'marketing'}]};
  early.fire('gtm.init_consent', extra);
  assert.equal(early.defaults[1].ad_user_data, 'denied');
  early.fire('cookieconsent_ready');
  assert.equal(early.updates.length, 2);
  assert.equal(early.output.length, 1);
  const consent = JSON.parse(section('WEB_PERMISSIONS')).find(p => p.instance.key.publicId === 'access_consent');
  for (const row of consent.instance.param[0].value.listItem) {
    assert.deepEqual(row.mapValue.slice(1).map(v => v.boolean), [false, true]);
  }
  console.log('Readiness tests passed');
})();
