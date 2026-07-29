# Buzz This Privacy Policy

Last updated: July 29, 2026

Buzz This is a Chrome extension that finds a public GitHub repository linked
from the website a user is viewing and lets the user ask a Buzz agent to
improve that repository.

Contact: [matbalez@gmail.com](mailto:matbalez@gmail.com)

## Data Buzz This handles

### Buzz authentication information

The extension asks for a Buzz `nsec` and a favorite agent's `npub`. The `nsec`
is kept in `chrome.storage.session`, used locally to sign Buzz relay events and
authentication proofs, and never transmitted itself. The derived public key,
signed events, and signed authentication proofs are transmitted to the Buzz
relay over HTTPS.

The `nsec`, agent `npub`, and in-progress dispatch state are cleared when the
user logs out or exits Chrome.

### Current-page content and browsing information

Only after the user clicks the extension, Buzz This uses Chrome's `activeTab`
permission to inspect links and nearby text in the current tab for phrases such
as "open source" and "view source." This scan happens locally. Buzz This does
not run continuously, collect browsing history, or transmit the full page.

Candidate GitHub repository names are sent to the GitHub API over HTTPS to
confirm that a repository is public and active. GitHub therefore receives the
candidate repository path and normal request metadata such as the user's IP
address. Buzz This does not send GitHub the user's `nsec` or change request.

### Change requests and public Buzz channels

When the user clicks **Buzz my agent**, Buzz This sends the selected repository
URL, the user's change request, the current site's name, the user's Buzz public
key, and the favorite agent's public key to the configured Buzz relay. It
creates a public build channel intended to expire after six hours, adds the
agent, and publishes the assignment under the user's Buzz identity.

Public Nostr events may be read or copied by relay users, agents, caches, and
other third parties. Buzz This cannot delete copies made by others. Users
should not put secrets, personal data, or confidential material in a build
request.

## How data is used

Buzz This uses data only to:

- authenticate the user's requested Buzz actions;
- identify a linked public GitHub repository;
- create and staff the temporary public build channel; and
- deliver the user's requested assignment to the selected agent.

Buzz This does not use analytics, sell user data, transfer user data for
advertising, or use data for creditworthiness or lending decisions.

## Data sharing

Data is shared only as needed to provide the extension's single purpose:

- **GitHub** receives candidate repository paths for public-repository checks.
- **The Flint Buzz relay** receives signed authentication proofs, public keys,
  channel events, the selected repository URL, and the user's change request.
- **The selected Buzz agent and public-channel participants** can read the
  published assignment.

The handling of information received by GitHub and the Buzz relay is governed
by those services' own policies.

## Storage, retention, and deletion

Buzz authentication and dispatch data use Chrome session storage, not
persistent extension storage. Logging out removes that session data
immediately; exiting Chrome clears the session.

The public build channel requests a six-hour time-to-live from the Buzz relay.
Relay operators or third parties may retain public Nostr events or copies
longer. Contact [matbalez@gmail.com](mailto:matbalez@gmail.com) for privacy
questions or requests relating to Buzz This itself.

## Security

Buzz This transmits data only over HTTPS to GitHub and the Flint Buzz relay.
The extension packages all executable code locally and does not download or
execute remote code.

## Chrome Web Store Limited Use

Buzz This's use and transfer of information received from Chrome APIs adheres
to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies),
including the Limited Use requirements.

## Changes

If this policy changes, the updated version will be published at this URL with
a revised "Last updated" date.
