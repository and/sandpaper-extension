# Live check

A scheduled test that opens real pages with the extension loaded and checks each tweak still works. It is how we find out that a site changed its markup, or built the feature in.

It runs every day from `.github/workflows/live-check.yml`, and can be started by hand from the Actions tab. When it fails it opens an issue labelled `live-check` (or comments on the open one).

## One-time setup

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
