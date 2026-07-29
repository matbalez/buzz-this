# Buzz This

Buzz This is a Chrome Manifest V3 extension that finds the public GitHub
repository behind the website you are viewing, then asks your favorite Buzz
agent to implement an improvement and open a pull request.

## Flow

1. Connect with an nsec and an agent npub. The nsec is kept only in
   `chrome.storage.session`.
2. Open the extension on a website. Buzz This ranks GitHub links using nearby
   open-source language and verifies the selected repository through GitHub.
3. Describe the change. Buzz This creates a public six-hour
   `build-SITENAME` channel on Flint, adds the agent, waits three seconds for
   the new channel subscription to settle, and dispatches the assignment once
   under the user's identity.

Buzz This is open source. [View the source on GitHub](https://github.com/matbalez/buzz-this).

## Develop

```bash
npm install
npm run check
```

Load `dist/` through `chrome://extensions` with **Developer mode → Load
unpacked**.

## Security

Buzz This signs events locally. It does not transmit the nsec itself or persist
it through `chrome.storage.local`. Logging out or closing Chrome clears the
session copy. See the [privacy policy](PRIVACY.md) for the complete data flow.

## Chrome Web Store release

Release listing copy, privacy-field answers, reviewer instructions, and the
submission checklist live in [`docs/`](docs/).
