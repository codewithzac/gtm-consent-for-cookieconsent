# GTM Consent for CookieConsent

Use this Google Tag Manager web tag to synchronise Google Consent Mode with [CookieConsent](https://cookieconsent.orestbida.com/) 3.2.0 or later. CookieConsent selects the effective categories, including any native Global Privacy Control (GPC) restrictions. The template maps those categories to Google consent types.

## Installation

1. Download [template.tpl](template.tpl) using **Download raw file** on GitHub. In a ZIP archive the file is at the repository root.
2. In a test workspace, open **Templates**. Under **Tag Templates**, select **New** or open your existing GTM Consent for CookieConsent template to upgrade it.
3. Choose **⋮ → Import**, select `template.tpl` and check the permissions. In **Tests**, run all 20 scenarios. Save in the workspace.
4. Follow the integration and trigger steps below before publishing. On upgrades, verify existing category mappings and custom event names. The old **Strictly Necessary** row is retained for compatibility and writes no consent type.
5. Verify the result in Preview. **Admin → Container Settings → Enable consent overview** is optional.

The template does not install CookieConsent. It uses the default `window.dataLayer` and the global `window.CookieConsent` API. WordPress is optional. If you already have decision callbacks, add the event pushes inside them and preserve any other integrations.

## Create Consent Events trigger
The default Consent Initialisation trigger already exists, but you also need to be able to react to consent events:
1. Navigate to the **Workspace** tab
2. Select the **Triggers** menu, then click the **New** button
3. Give the trigger a name - e.g., `Consent Events`
4. Click into **Trigger Configuration**, then select **Custom Event** from the Other section
5. Enter `^(cookieconsent_ready|onFirstConsent|onChange)$` and enable **Use regex matching**. Adjust the two decision names if customised.
6. Save the trigger.

### Upgrade and initialisation

Use CookieConsent 3.2.0 or later. Replace the existing run call in every active configuration, including saved WordPress Loader 0.5.0 profiles. Call it once per page. This also works without WordPress.

```javascript
CookieConsent.run(ccConfig).then(function (result) {
  if (result === false) return;
  window.cookieConsentReady = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: 'cookieconsent_ready' });
});
```

The flag lets GTM synchronise immediately if CookieConsent finished first. The queued event wakes GTM if it started first. Keep both. Without this integration a fresh page stays denied until an explicit decision. The template reads preferences through CookieConsent, so the older mode, cookie name and localStorage controls are no longer needed.

Keep the following decision callbacks inside the configuration object.
```javascript
// Trigger GTM dataLayer events when updating consent
// These are optional, but required if using the "GTM Consent for CookieConsent" GTM template
onFirstConsent: function(detail) {
 window.dataLayer = window.dataLayer || [];
 window.dataLayer.push({
   event: 'onFirstConsent',
   consentCategories: detail.cookie.categories,
   consentServices: detail.cookie.services
 });
},
onChange: function(detail) {
 window.dataLayer = window.dataLayer || [];
 window.dataLayer.push({
   event: 'onChange',
   consentCategories: detail.cookie.categories,
   consentServices: detail.cookie.services
 });
}
```
## Add the GTM Consent for CookieConsent tag
When adding the tag, you will need to refer to your CookieConsent configuration for the tag settings:
1. Select the **Tags** menu, then click the **New** button
2. Give the tag a name - e.g., `CookieConsent`
3. Click into Tag Configuration, then select **GTM Consent for CookieConsent** from the Custom section
4. Review the tag configuration and make sure everything matches your CookieConsent configuration - at the very least, you need to update the **Consent Type Mappings** section

Each GTM category can only be mapped to one CookieConsent category, however you can have one CookieConsent category mapped to multiple GTM categories - as shown below.

You likely want to have mappings similar to the following (but check your CookieConsent configuration to be sure!):

| Google Tag Manager | CookieConsent |
| ------------------ | ------------- |
| Ad Storage         | marketing     |
| Ad User Data       | marketing     |
| Ad Personalization | marketing     |
| Analytics Storage  | analytics     |
| Security Storage   | necessary     |

After initialisation, a mapped category with `readOnly: true` is always granted. For other categories, the template follows CookieConsent’s accepted categories. Setting `enabled: true` alone does not grant optional consent before an opt-in decision.

The optional `consent_update` event includes `consent_id`, the original decision time (`consent_timestamp`) and the most recent decision time (`last_consent_timestamp`).

>[!WARNING]
>Use the exact category keys from your configuration, including spelling and case. A missing key leaves the mapped consent type denied.

5. Click into **Triggering**, then select *BOTH* `Consent Events` and `Consent Initialisation - All Pages`
6. Click the **Add** button at the top-right
7. Click the **Save** button at the top-right

## Choosing a page-view trigger

Use one consent tag per container with all mappings, both input triggers and **Once per event**. Keep its event names distinct. Leave the website's `cookieconsent_ready` event in place. Do not add the template's output events to its own triggers.

| Event | Source | Purpose |
| --- | --- | --- |
| `cookieconsent_ready` | Website | Tell the consent tag to check CookieConsent. Other tags on this event may still see earlier consent. |
| `consent_ready` | Template | Run downstream checks once per page after the initial Google consent update, including when all types remain denied. |
| `consent_update` | Template | Respond to the first explicit decision or a later change to mapped consent. Restoring a saved choice does not generate this event. |

Both output events are independently configurable under **Consent Events**. When upgrading, check that **Enable consent ready events** is selected and review existing custom event triggers for collisions. Both events carry the mapped Google states, the active CookieConsent profile’s `consent_mode` (`opt-in` or `opt-out`) and the boolean `consent_explicit`. Mode describes the profile, not the visitor’s choice.

When CookieConsent reports a valid choice, both events also include `consent_id`, `consent_timestamp` and `last_consent_timestamp`. This includes a saved rejection. With no valid choice, including GPC-only defaults, the template omits all three fields. A returning visitor’s ID can appear on every page. Check the relevant consent types before sending any data to a destination. Use `consent_update` alone to log new decisions without counting page loads.

### Google tags using Advanced Consent Mode

Keep the Google tag on **Initialisation – All Pages** with its built-in consent handling if your site permits cookieless measurement. Avoid adding another automatic page view on the consent events.

### Tags that must wait for granted consent

A regular **All Pages** trigger can run before preferences are available. The 500 ms wait does not defer every GTM tag. For a tag that should run at most once per full page, check the following setup in Preview.

1. Create a **Custom Event** trigger with **Use regex matching** and `^(consent_ready|consent_update)$`. Adjust for renamed events and enable both outputs.
2. Replace the downstream tag's All Pages trigger with this trigger. Under **Consent Settings**, require the relevant consent types, such as `analytics_storage`. Choose **Once per page** on this downstream tag.
3. If a recorded decision is required, also add a **Some Custom Events** condition requiring a Data Layer Variable named `consent_explicit` to equal `true`. Keep the consent checks from step 2.

> [!IMPORTANT]
> With **Additional Consent Checks**, GTM currently treats **Once per page** as **Evaluate once per page**. If the trigger matches on `consent_ready` while the required consent is denied, GTM blocks the tag. A later grant on `consent_update` won’t cause the tag to fire on that page. On the next full page load, GTM evaluates the tag again and it can fire if the trigger matches and consent is granted.

For logging a visitor decision, use only `consent_update`. For single-page apps, handle subsequent virtual page views separately.

## Verify readiness in Tag Assistant

Consent Initialisation sets denied defaults for mapped Google types. Set Wait for update to 500 ms when upgrading an existing tag that used zero. Later updates still apply after the wait expires. Check both load orders, including a delay over 500 ms. Expect one initial update even when all defaults remain denied. Readiness never emits `consent_update`. Test returning preferences, GPC without a banner, first consent and withdrawal. A category missing from a regional profile stays denied. Strictly Necessary is a legacy marker and does not write a Google consent type.


## Permissions and data

The template requests write access to the seven supported Google consent types and the two Google settings for URL passthrough and ads data redaction. It reads the current event and readiness flag, calls CookieConsent’s configuration, preference, validity and cookie APIs, and uses the data layer to publish optional events. It makes no network requests and has no direct cookie or local storage permissions. Other tags can read the decision metadata pushed to the data layer.

## Testing and support

Run `node tests/readiness.cjs` with Node.js 18 or later for the multi-event regression suite. The embedded scenarios run separately in the GTM Template Editor. See [the release checklist](TODO.md) for Preview and Gallery checks.

[Report an issue](https://github.com/codewithzac/gtm-consent-for-cookieconsent/issues) with the template revision, CookieConsent version, browser, profile mode and a redacted event sequence. Remove consent identifiers and other visitor data before sharing.
