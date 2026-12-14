# Release checklist

## Test the candidate

- Import the root `template.tpl` in a separate GTM web workspace. In **Tests**, run all 20 scenarios. The setup mocks the page, CookieConsent and GTM APIs. The GPC case supplies the categories resolved by CookieConsent. It does not simulate a browser privacy signal.
- Run `node tests/readiness.cjs`. These tests exercise repeated calls on the same page, including late readiness and duplicate decision callbacks.
- Preview with CookieConsent 3.2.0 and the current supported version. Check both load orders, readiness after 500 ms and missing CookieConsent. Confirm denied defaults precede any update, with a single readiness event after synchronisation.
- Verify opt-in, opt-out, GPC with and without an explicit decision, restoration, withdrawal and timestamp changes. Inspect both event payloads and native consent state. Check permissions in Preview because mocked tests do not exercise them.
- Check migration from an existing tag, including saved mapping rows, event names, both input triggers and the wait setting. Remove test-only tags before publishing a container.

## Prepare the Gallery release

1. Confirm the maintainer name, icon rights, Apache copyright notice and support links. Keep GitHub Issues and email notifications enabled.
2. Read the [Gallery terms and submission instructions](https://developers.google.com/tag-platform/tag-manager/templates/gallery). The publisher must personally accept the terms in the Template Editor under **Info** before submitting.
3. Export the agreed template as `template.tpl`. Preserve the exported terms section. Check that the **INFO** section still contains `"categories": ["UTILITY"]`. Review the diff for unexpected changes to settings, permissions and tests. Reimport the final file and rerun the checks.
4. Commit the final export. Merge the reviewed template into `main`. In a separate commit, point the first entry of `metadata.yaml` at the full SHA of the commit containing the verified template on `main`. If squashing or rebasing, use the resulting SHA. Check both URLs and confirm that only one template exists at the repository root.
5. Submit the repository URL in the Community Template Gallery using the publisher’s GitHub account. Monitor GitHub Issues during review.

For later updates, prepend a version with the new template commit and change notes. Keep previously published entries and check that each referenced commit contains the intended template.
