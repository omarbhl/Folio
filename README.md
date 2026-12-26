# Folio

**Your profiles. Ready everywhere.**

Folio is a privacy-first Chrome extension for job applications. Save your details and resumes locally, choose a profile, and fill matched fields with a click. You review and submit the application yourself.

## What's new in v1.3.0

**Multiple profiles are here.** Applying for both design and engineering roles? Duplicate your profile, tailor the skills and resume for each role, then switch from the popup before you fill a form. Each profile keeps its own documents, default resume, and activity history.

The update also brings a redesigned popup and Settings page, a timeline editor for work and education, and offline country and city search.

[Download Folio v1.3.0 for Chrome](https://github.com/omarbhl/Folio/releases/download/v1.3.0/Folio-v1.3.0.zip) · [Release notes](https://github.com/omarbhl/Folio/releases/tag/v1.3.0) · [Updating an existing installation](#updating-to-130)

![Folio hero preview](docs/assets/folio-github.png)

## Why Folio Exists

Job applications ask for the same information over and over:

- Name, email, phone, location, links
- Education and work history
- Resume or CV uploads
- Skills and work experience

Folio turns that repetition into a local profile you control. Open the popup, scan the current page, and fill matched fields with one click.

## What It Does

- **One-click autofill:** Detects matching fields on the current page and fills them only after you click the autofill button.
- **Local profile manager:** Store personal info, education, experience, skills, and documents.
- **Resume library:** Upload resumes/CVs, tag them, preview them, zoom in, download, set a default, and delete with confirmation.
- **Resume upload support:** When a website asks for a resume or CV, Folio can attach the selected saved document during autofill.
- **Visible fill indicators:** Fields filled by Folio get a subtle blue outline and pulse so you can instantly see what changed.
- **Autofill activity dashboard:** Track forms filled, fields filled, estimated time saved, and small productivity comparisons.
- **Private by design:** Profile data lives in browser storage. No account, no backend, no telemetry.
- **Themeable settings:** Light, dark, and auto modes with a premium Folio-style interface.
- **Manual control:** Folio never submits applications automatically.

## Profiles

Use the profile switcher in the popup or Settings to choose the identity for autofill. Open **Settings → Profiles** to create a blank profile or use the row menu to edit, duplicate or delete one. A duplicate copies documents and preferences and starts with empty activity. Each profile has its own resume selection. Appearance, blocked sites, and the autofill pause switch are shared.

Existing users see their saved data under **Default Profile**. Folio keeps the original storage key and adds an index when you make a change. **Privacy & data** exports or imports the selected profile. Create a blank profile first to restore a backup separately. **Delete all my data** clears every profile.

### Updating to 1.3.0

Update the existing extension in place. For an unpacked installation, extract the release ZIP into the same extension folder, replacing the old build files, then use **Reload** in Chrome’s extension manager. Your original profile appears as **Default Profile**. Uninstalling the extension can erase local storage.

On first open, Folio checks for the earlier test build's marker and removes verified sample profiles. Edited profiles that no longer match the samples are kept. If a sample was active, Folio selects the first remaining profile.

## Privacy Model

Folio is designed around a simple rule: **your application data should stay yours.**

- Data is stored locally with `chrome.storage.local`.
- The extension does not send your profile to a server.
- There is no analytics or telemetry.
- Autofill only runs after a user action.
- Folio does not click submit buttons.

The current Manifest V3 build asks for page access so Folio can detect fields on job applications, match them with your saved profile, and fill them only when you click autofill. As Folio matures, the goal is to keep that access as understandable and focused as possible while still working across many application websites.

## Roadmap & Progress

Folio is a personal project and still a work in progress, but the core extension is already usable locally.

- [X]  Popup scanning and one-click autofill flow
- [X]  Multiple profiles with independent resumes, preferences, and activity
- [X]  Resume/CV document manager with tags, preview, zoom, download, default selection, and deletion confirmation
- [X]  Resume/CV attachment during autofill when websites ask for uploads
- [X]  Local JSON import/export
- [X]  Country and city selectors
- [X]  Field matching across common English and French labels
- [X]  Autofill metrics for forms filled, fields filled, and estimated time saved
- [X]  Chrome extension build output
- [X]  Redesigned Settings, onboarding, and popup
- [ ]  Auto import using your resume for the first configuration
- [ ]  Better handling for complex custom dropdowns
- [X]  Packaged Chrome extension ZIP

## Install Locally

For a fresh manual installation, use the packaged extension from GitHub Releases. If you already have Folio, follow the [update instructions](#updating-to-130) instead.

1. Go to the [Folio releases page](https://github.com/omarbhl/Folio/releases).
2. Download `Folio-v1.3.0.zip` from **Assets**. The source code archives require a separate build.
3. Unzip it somewhere on your computer.
4. Open `chrome://extensions` in Chrome.
5. Enable **Developer mode**.
6. Click **Load unpacked**.
7. Select the extracted folder containing `manifest.json`.
8. Pin Folio from the extensions menu.

For development builds from source:

```bash
npm install
npm run build
```

## Development

```bash
npm install
npm run dev
npm run build
```

Project structure:

```text
src/popup       Extension popup UI
src/options     Settings and profile manager
src/content     Page scanning and autofill content script
src/shared      Matching, storage, types, profile helpers
public          Manifest, extension icons, static assets
```

## Tech Stack

- React
- TypeScript
- Vite
- Manifest V3
- shadcn/ui + Radix primitives
- Tailwind CSS

## Safety Notes

Folio is an autofill assistant, not an application bot.

It does not submit applications, does not bypass site flows, and does not make decisions for you. Always review filled fields before submitting anything important.

## License

MIT

## A Small Ask

If you like the idea, star the repo. It helps a lot and makes the project feel a little more real.
