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

## Create Consent Update trigger *(optional)*
If you have consent logging requirements, or tags that need to respond to consent changes on the page:
1. Navigate to the **Triggers** menu, click the **New** button
2. Give the trigger a name - e.g., `Consent Update`
3. Click into **Trigger Configuration**, then select **Custom Event** from the Other section
4. Enter `consent_update` into the **Event name** box
5. Click the **Save** button at the top-right

## Create Consent Type variable and All Pages - Explicit Consent trigger *(optional)*
If you have tags that need to behave differently on page load for default consent vs. consent updates (typically needed if the default consent is granted, but you only want to fire a tag if the user actually saves that preference as well) - you'll need to create a **Custom JavaScript** variable and trigger. Sadly, this doesn't work in a template, as it reads the `google_tag_data` global object.
### Variable
1. Navigate to the **Variables** menu
2. In the **User-Defined Variables** section, click the **New** button
3. Give the variable a name - e.g., `Consent Type`
4. Click into **Variable Configuration**, then select **Custom JavaScript**
5. Paste the code below, then click the **Save** button at the top-right

```javascript
function() {
  var tagData = window.google_tag_data;
  if (!tagData.ics) return;
  if (tagData.ics.usedUpdate) return 'explicit';
  if (tagData.ics.usedDefault) return 'implicit';
}
```
### Trigger
1. Navigate to the **Triggers** menu, click the **New** button
2. Give the trigger a name - e.g., `All Pages - Explicit Consent`
3. Click into **Trigger Configuration**, then select **Page View** from the Page View section
4. Choose **Some Page Views**
5. In the first drop down, choose **Consent Type**
6. In the second drop down, choose **equals**
7. In the text box, enter `explicit`
8. Click the **Save** button at the top-right

## Next steps
Before publishing, test your configuration carefully to make sure everything works:
- Check each of your tags for Advanced Settings > Consent Settings, to make sure that consent is configured appropriately
- If you created the **Consent Update** trigger above, consider which tags need this added to their Triggering section, if any
- If you created the **All Pages - Explicit Consent** trigger above, consider which tags need this added to their Triggering section, if any
- Use GTM's Preview Mode to ensure that tags are being blocked / updated according to the user consent preferences and tag settings
- Test as many different consent flows as possible: no consent set, consent choices set, consent choices updated

## Verify readiness in Tag Assistant

Consent Initialisation sets denied defaults for mapped Google types. Set Wait for Update to 500 ms when upgrading an existing tag that used zero. Later updates still apply after the wait expires. Check both load orders, including a delay over 500 ms. Expect one initial update even when all defaults remain denied. Readiness never emits `consent_update`. Test returning preferences, GPC without a banner, first consent and withdrawal. A category missing from a regional profile stays denied. Strictly Necessary is a legacy marker and does not write a Google consent type.
