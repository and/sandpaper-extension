# Live check

Scheduled tests that open real pages with the extension loaded and check each tweak still works. They are how we find out that a site changed its markup, or built the feature in.

They run every day from `.github/workflows/live-check.yml`, and can be started by hand from the Actions tab. When one fails, the workflow opens an issue labelled `live-check` (or comments on the open one). A site that blocks the automated browser is reported as a warning, not a failure.

The same tests also run on every pull request against hand-written stand-in pages in `fixtures/`. That proves the tweak's logic and the test itself, but nothing about the real site.

## Tests

| Test | Tweak | Needs |
| --- | --- | --- |
| `github-conflict-hover.spec.js` | GitHub conflict hover | A signed-in test account (see setup below) |
| `irctc-remember-language.spec.js` | IRCTC remember language | Nothing: the page is public |
| `irctc-compact-header.spec.js` | IRCTC compact header | Nothing: the page is public |
| `settings.spec.js` | The settings page: switching a tweak off stops it | Nothing: always runs on a stand-in page |

## Writing a test for a new tweak

Name it `<site>-<tweak>.spec.js`. Copy `irctc-remember-language.spec.js` for a public page, or `github-conflict-hover.spec.js` for one that needs a sign-in. A test should:

1. Start the browser with `launchWithExtension()` from `extension.js`.
2. With `MOCK=1`, serve a stand-in page from `fixtures/` for the site's address, so the test can run on pull requests. Keep the stand-in small and say at the top that it is hand-written.
3. First check that the rough spot is still there. If the site has fixed it, that check should fail with a message saying the tweak may be able to retire.
4. Then follow the tweak's `how_to_check` steps and check what should happen.
5. If the site cannot be reached or blocks the browser, skip with a "could not check" warning instead of failing.
6. Save only what is needed to diagnose a failure, and never a full page from a signed-in session.

## One-time setup for the GitHub test

The GitHub conflict editor only opens for a signed-in account with write access to a pull request that has conflicts. So the check needs:

1. **A test account.** Use a separate account that owns nothing else. Its session is stored as a secret, so it must not be your main account.
2. **A test repository** owned by that account, with a pull request that is left conflicted for good. Never resolve it.
3. **A repository variable** named `CONFLICT_URL` on this repo, set to that pull request's conflict page, for example `https://github.com/<test-account>/<test-repo>/pull/1/conflicts`.
4. **A repository secret** named `GH_STORAGE_STATE`. Create it by running `npm install`, `npx playwright install chromium` and `npm run auth` on your own computer, signing in to the test account in the window that opens, and running the `gh secret set` command the script prints.

Until both the variable and the secret exist, the scheduled run skips the live part with a warning.

The saved session expires from time to time. When "the page is still a conflict editor" fails, repeat step 4.

## Running it

```
npm run test:harness   # stand-in page, no login: checks only that the harness works
CONFLICT_URL=... GH_STORAGE_STATE=$(base64 < .auth/github.json | tr -d '\n') npm run test:live
```

`tests/live/fixtures/mock-conflict.html` is hand-written, not captured from GitHub. Passing against it proves nothing about the real site.

## What is kept from a run

Only the conflict editor's own markup and a screenshot of it, as the `live-check-results` artifact. The full page is never saved, because it contains the signed-in account's form tokens and artifacts on a public repository are downloadable by anyone.
