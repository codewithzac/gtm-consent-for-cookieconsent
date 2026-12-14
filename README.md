# gtm-consent-for-cookieconsent
A GTM tag template to set the standard GTM consent types using CookieConsent user preferences.

## Introduction
This template is designed to make it very easy to honour user consent preferences set via [CookieConsent by Orest Bida](https://cookieconsent.orestbida.com/) in a Google Tag Manager container.

>[!NOTE]
>Before using this template, you need to have CookieConsent up and running on your website *first*, with all of the consent categories already configured - this template doesn't load any of the JS or CSS for the consent manager!

## Download Template file
Either:
- Click the **<> Code** button above, select **Download ZIP**, or
- Go to the latest release in **Releases** on the right, then download the latest **Source code (zip)**

Extract the ZIP file, then find the `GTM Consent for CookieConsent.tpl` file within.

## Installation
1. Go to your GTM container
2. Navigate to the **Templates** menu, then click the **New** button in the Tag Templates box
3. Click the **...** menu at the top-right, then select **Import**
4. Choose the `GTM Consent for CookieConsent.tpl` file from before, then wait for it to import
5. Click the **Save** button at the top-right, then click **X** at the top-left to return to the main GTM interface

## Configure GTM container for consent
If you haven't already done so, you need to configure your GTM container for consent mode:
1. Navigate to the **Admin** tab
2. Select **Container Settings** on the right
3. Ensure **Enable consent overview** is checked
4. Click the **Save** button at the top-right if you needed to check this box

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
>If there are mismatches between the tag configuration and CookieConsent configuration, weird behaviour is almost guaranteed..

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

Both output events are independently configurable under **Consent Events**. When upgrading, check that **Enable Consent Ready Events** is selected and review existing custom event triggers for collisions. Both events carry the mapped Google states, the active CookieConsent profile’s `consent_mode` (`opt-in` or `opt-out`) and the boolean `consent_explicit`. Mode describes the profile, not the visitor’s choice.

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

Consent Initialisation sets denied defaults for mapped Google types. Set Wait for Update to 500 ms when upgrading an existing tag that used zero. Later updates still apply after the wait expires. Check both load orders, including a delay over 500 ms. Expect one initial update even when all defaults remain denied. Readiness never emits `consent_update`. Test returning preferences, GPC without a banner, first consent and withdrawal. A category missing from a regional profile stays denied. Strictly Necessary is a legacy marker and does not write a Google consent type.
