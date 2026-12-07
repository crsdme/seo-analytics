# Before deploy

Checklist items that are easy to miss before production.

## Google API key restrictions

`GOOGLE_API_KEY` (Google Picker) must **not** stay unrestricted in production.

In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) → edit the API key:

1. **Application restrictions → HTTP referrers (web sites)**
   - Add the production frontend origin(s), e.g. `https://your-domain.com/*`
   - Keep localhost only for local/dev keys, or use a separate key for prod
2. **API restrictions → Restrict key**
   - Enable at least: **Google Picker API**, **Google Drive API**

Without referrer restrictions, anyone who steals the key can use your Cloud quota from other sites.

## Google Docs API (Text Editor → Drive)

Pushing Text Editor documents to Drive uses the **Google Docs API** (`docs.googleapis.com`) to write tabs / overwrite body content. Enable it for the same Cloud project as OAuth:

1. Open [Docs API overview](https://console.developers.google.com/apis/api/docs.googleapis.com/overview) for the project
2. Click **Enable**
3. Wait 1–2 minutes, then retry Drive push

Also enable (if not already): **Google Drive API**, **Google Picker API**, and Sheets/Analytics/GSC APIs you actually use.

## Google Picker (`drive.file`)

`GOOGLE_CLOUD_PROJECT_NUMBER` must be the Cloud **Project number** (digits from IAM & Admin → Settings), not the project id string.

It is required for Picker + `drive.file`: without the correct App ID, selected folders are not granted to the app and bind fails with “Folder is not accessible”.

Also bind Drive using the **same** Google account shown in Project settings (`googleConnectionId`).
