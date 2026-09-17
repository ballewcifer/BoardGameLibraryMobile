# Submission credentials setup

`eas submit` (and the iOS one-time credential generation) needs two secret files that are
**deliberately not in git** — the whole `credentials/` folder is gitignored (`*.p8`,
`credentials/`). You download each from your own Apple / Google account and drop it into
`credentials/` in the repo root, using the exact filenames below so they match `eas.json`.

```
BoardGameLibraryMobile/
└── credentials/
    ├── AuthKey_QZCD3CG6NH.p8            # iOS  — App Store Connect API key
    └── google-play-service-account.json # Android — Play service account key
```

Both keys are also stored in **EAS's own credential service** (`eas credentials`) as of 2026-09-17, so a
fresh machine with `eas login` run should be able to submit even without this local `credentials/` folder.
In practice the exact fallback order between "local file present" and "EAS-stored key" wasn't fully
consistent when we tested it — safest assumption is that a local file, when present and matching the path
in `eas.json`, wins. If a submission ever fails with an Apple/Google 401 (seen once on 2026-09-17 — the
EAS-stored iOS key had gone stale), the fix is to re-run `eas credentials --platform ios`, answer **no**
to "Do you want to log in to your Apple account?" (that path hits an unrelated TLS certificate error in some
environments and isn't needed just to update the API key), and provide the existing `.p8` file, Key ID, and
Issuer ID by hand when prompted.

Contact email used for both stores: **ballewcifer@gmail.com** (Play Console requires one even
with a support URL).

---

## 1. iOS — App Store Connect API key (`AuthKey_QZCD3CG6NH.p8`)

`eas.json` already references key id `QZCD3CG6NH`, so reuse that key if it still exists;
otherwise create a new one and update `eas.json` (`ascApiKeyId` / `ascApiKeyPath`).

1. App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API**
   (Team Keys).
2. If key `QZCD3CG6NH` is listed, you already downloaded it once — Apple only lets you
   download a `.p8` **once**, so find your saved copy. If it's lost, revoke it and create a
   new key (**+**, role: **App Manager** or **Admin**), then download the new `.p8` and update
   `ascApiKeyId`, `ascApiKeyIssuerId`, and `ascApiKeyPath` in `eas.json`.
3. Put the file at `credentials/AuthKey_<KEYID>.p8`.

The issuer id (`ascApiKeyIssuerId` in `eas.json`) is shown at the top of that same API Keys
page. `ascAppId` (`6802402057`) is the app's Apple ID from the app's **App Information** page.

### iOS one-time signing credentials (separate from the API key)

The `store-v*` CI can't sign an iOS build until EAS has a Distribution Certificate +
Provisioning Profile for this app. Generate them **once** from a machine signed into the Apple
Developer account (a Mac is easiest):

```bash
npx eas login
npx eas build --platform ios --profile production
```

Let EAS generate/manage the credentials when prompted. They're then stored on Expo's servers
and reused automatically by CI — nothing extra goes into GitHub secrets for signing.

---

## 2. Android — Play service account key (`google-play-service-account.json`)

1. **Google Play Console** → **Setup** → **API access** (or **Users and permissions**).
2. Link/create a Google Cloud project, then in **Google Cloud Console** → **IAM & Admin** →
   **Service Accounts**, create a service account and add a **JSON key** (Keys → Add key →
   Create new key → JSON). Download it.
3. Back in Play Console → **Users and permissions** → invite that service account's email and
   grant it release permissions for this app (at minimum: **Release to testing tracks** and
   **Manage store presence**).
4. Save the downloaded JSON as `credentials/google-play-service-account.json`.

`eas.json` submits to the **`alpha`** track by default — change `submit.production.android.track`
if you want `internal`, `beta`, or `production`.

---

## 3. Submit

With both files in place and EAS logged in:

```bash
# build the store artifacts (or push a store-v* tag to build them in CI)
npx eas build --platform all --profile production

# then submit the finished builds
npx eas submit --platform ios     --profile production
npx eas submit --platform android --profile production
```

`eas submit` can also take `--path <file>` to submit a specific `.aab`/`.ipa` you already
downloaded from a CI Release instead of rebuilding.
