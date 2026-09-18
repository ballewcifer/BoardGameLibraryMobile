# Live store listing snapshots

Copies of what's actually published on each store, pulled through the stores' APIs (no console login
needed). The `.md` files one folder up are the source text; these are the record of what was live.

| File | What it is |
|---|---|
| `google-play-listing.before-2026-09-18.json` | Play listing before the 2026-09-18 update (older text, said "full library" in backup) |
| `google-play-listing.live-2026-09-18.json` | Play listing after the update |
| `app-store-listing.before-2026-09-18.json` | App Store draft version text before the update |
| `app-store-listing.live-2026-09-18.json` | App Store draft version text after the update |

## Updating the stores from the listing docs

`scripts/store-listing/` reads the description blocks out of `docs/store/google-play-listing.md` and
`docs/store/apple-app-store-listing.md` and pushes them:

```bash
pip install google-auth requests "pyjwt[crypto]"
python scripts/store-listing/play_pull.py out.json    # read-only snapshot of the Play listing
python scripts/store-listing/play_push.py             # update the Play listing (title, short + full description)
python scripts/store-listing/asc_pull.py out.json     # read-only snapshot of App Store versions + text
python scripts/store-listing/asc_push.py              # update description, promo text, keywords on the editable iOS version
```

They use the same keys as `eas submit` (`credentials/google-play-service-account.json`,
`credentials/AuthKey_QZCD3CG6NH.p8`), which stay gitignored.

Things to know:
- **App Store text can only be edited while a version is in "Prepare for Submission".** The script fails
  if there isn't exactly one.
- **"What's New" is rejected on an app's first version** (Apple's rule). It becomes editable once a
  released version exists; paste it in the console until then.
- **The App Store draft version string** was `2.2.8` when this was written, while builds are `2.6.x`. Set
  it to the build's version in App Store Connect before attaching a build.
- Play listing edits go through Play Console's normal review; the script doesn't send anything for
  production review by itself.

## Adding a build to TestFlight external testing

```bash
python scripts/store-listing/asc_beta.py 2.7.0 27   # <version> <build number>
```

Waits-for-nothing: exits with code 2 if the build is still processing (run it again in a few minutes).
Adds the build to the external group named "Beta Review" and submits it for Beta App Review, which Apple
requires the first time a new version number goes to external testers.
