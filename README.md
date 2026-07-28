# Buzz This

Buzz This is a Chrome Manifest V3 extension that finds the public GitHub
repository behind the website you are viewing, then asks your favorite Buzz
agent to implement an improvement and open a pull request.

## MVP flow

1. Connect with an nsec and an agent npub. The nsec is kept only in
   `chrome.storage.session`.
2. Open the extension on a website. Buzz This ranks GitHub links using nearby
   open-source language and verifies the selected repository through GitHub.
3. Describe the change. Buzz This creates a public six-hour
   `build-SITENAME` channel on Flint, adds the agent, and posts the assignment
   under the user's identity with a notifying `p` tag.

## Develop

```bash
npm install
npm run check
```

Load `dist/` through `chrome://extensions` with **Developer mode → Load
unpacked**.

## Security

The MVP signs events locally. It does not transmit the nsec itself or persist it
to disk through `chrome.storage.local`. Closing Chrome clears the session copy.

