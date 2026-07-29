# Chrome Web Store submission checklist

Account: `matbalez@gmail.com`

## Before upload

- [ ] Sign in to the Chrome Web Store Developer Dashboard with
      `matbalez@gmail.com`.
- [ ] Enroll the account as a Chrome Web Store developer and pay Google's
      one-time registration fee.
- [ ] Enable 2-Step Verification on the account.
- [ ] Merge the release pull request so the homepage, support page, and privacy
      policy URLs are public.
- [ ] Load the final `dist/` directory unpacked and complete the smoke test.

## Upload

- [ ] Click **Add new item**.
- [ ] Upload `buzz-this-0.1.0.zip`.
- [ ] Confirm the dashboard parses Manifest V3 version `0.1.0`.

## Store listing

- [ ] Paste the fields and detailed description from
      `docs/CHROME_WEB_STORE_LISTING.md`.
- [ ] Select **Developer Tools** and **English**.
- [ ] Upload the 128×128 store icon.
- [ ] Upload the 1280×800 screenshot.
- [ ] Upload the 440×280 small promotional tile.
- [ ] Optionally upload the 1400×560 marquee tile.
- [ ] Leave promotional video blank for v0.1.

## Privacy

- [ ] Paste the single-purpose and permission justifications from
      `docs/CHROME_WEB_STORE_PRIVACY_FIELDS.md`.
- [ ] Select **No remote code**.
- [ ] Make the five listed user-data disclosures.
- [ ] Certify the Limited Use statements.
- [ ] Set the privacy policy URL to
      https://github.com/matbalez/buzz-this/blob/main/PRIVACY.md.

## Distribution and review

- [ ] Select **Unlisted** visibility for the v0.1 beta.
- [ ] Select all intended regions.
- [ ] Paste the private reviewer credentials and instructions supplied in the
      release handoff.
- [ ] Submit for review with deferred/manual publishing if the dashboard offers
      it.
- [ ] After approval, inspect the listing and publish manually.
- [ ] Share the unlisted store URL with beta testers.

Official references:

- https://developer.chrome.com/docs/webstore/register/
- https://developer.chrome.com/docs/webstore/prepare
- https://developer.chrome.com/docs/webstore/cws-dashboard-listing/
- https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions
- https://developer.chrome.com/docs/webstore/publish
