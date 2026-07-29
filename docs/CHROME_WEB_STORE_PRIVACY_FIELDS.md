# Chrome Web Store privacy fields

## Single purpose

Find the public GitHub repository linked from the current website and dispatch
the user's requested improvement to their selected Buzz agent in a temporary
public build channel.

## Permission justifications

### `activeTab`

Grants temporary access only to the tab where the user clicks Buzz This. The
extension uses that access to inspect source links and nearby open-source
language. It does not run continuously or read other tabs.

### `scripting`

Injects the extension's packaged `content.js` into the user-invoked tab so the
local page scan can run. No remote script is loaded or executed.

### `storage`

Uses `chrome.storage.session` for the user's Buzz nsec, selected agent npub,
and current dispatch status. The data is removed on logout and clears when
Chrome exits. The extension does not use persistent local or sync storage.

### Host permission: `https://api.github.com/*`

Checks candidate GitHub repository paths to confirm that the selected
repository is public, active, and not archived.

### Host permission: `https://flint.communities.buzz.xyz/*`

Authenticates signed Buzz requests, creates the temporary public build channel,
adds the selected agent, and publishes the user's assignment.

## Remote code

Select: **No, I am not using remote code.**

All executable JavaScript is bundled in the extension ZIP. GitHub and the Buzz
relay return data only; the extension does not evaluate or execute responses as
code.

## User-data categories

Disclose these categories:

- **Personally identifiable information** — the user's Buzz public key is a
  persistent online identifier.
- **Authentication information** — the extension handles the user's nsec
  locally in Chrome session storage and transmits signed authentication proofs.
- **Personal communications** — the user's change request is published to the
  selected public Buzz build channel.
- **Web history** — the current site's hostname and selected repository URL are
  used to name and describe the build channel.
- **Website content** — source links and nearby text in the active tab are
  inspected locally to identify a repository.

Do not select health information, financial information, location, or user
activity.

## Data-use certifications

Certify all required Limited Use statements. Buzz This:

- uses data only to provide its disclosed single purpose;
- does not sell user data;
- does not use or transfer data for advertising;
- does not use data for creditworthiness or lending;
- does not allow human access except where the Chrome Web Store policy permits;
  and
- transmits handled data only over secure HTTPS connections.

## Privacy policy

https://github.com/matbalez/buzz-this/blob/main/PRIVACY.md
