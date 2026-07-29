# Chrome Web Store reviewer instructions

The dashboard's Test instructions tab is optional, but Buzz This requires Buzz
credentials to exercise its full flow. Paste the private test credentials from
the release handoff into the placeholders below; do not commit or publish the
test nsec.

## Credentials

- **Test nsec:** `[TEST_NSEC]`
- **Favorite agent npub:** `[TEST_AGENT_NPUB]`
- **Relay:** `wss://flint.communities.buzz.xyz` (preconfigured)

The nsec belongs to a disposable, no-value test identity created only for
Chrome Web Store review.

## Test steps

1. Open https://github.com/matbalez/buzz-this in Chrome.
2. Click the Buzz This toolbar icon.
3. Enter the test nsec and favorite agent npub above, then click
   **Connect & scan this tab**.
4. Confirm the extension reports **Open source detected** and shows
   `matbalez/buzz-this`.
5. Enter this exact test request:

   > Chrome Web Store review test only. Reply in the Buzz build channel to
   > confirm receipt. Do not clone, fork, modify files, or open a pull request.

6. Click **Buzz my agent** once.
7. Confirm the popup progresses through **Creating build channel** and
   **Connecting your agent**, then displays **Assignment dispatched** and a
   channel UUID.

The extension creates one real public Buzz channel intended to expire after
six hours. The test instruction above prevents repository changes.

## Expected network activity

- `https://api.github.com/repos/matbalez/buzz-this` verifies the repository.
- `https://flint.communities.buzz.xyz` authenticates the test identity,
  creates the public channel, adds the test agent, and publishes the
  assignment.

No remote code is downloaded or executed.
