# Folio Privacy Policy

Last updated December 26, 2026 · Folio 1.3.0

Folio helps you fill job applications using profiles and resumes you save in Chrome. Folio works without an account. Folio saves profiles, documents, and activity locally in Chrome. You choose when to fill a form, attach a file, or export your data.

**When you use autofill, the website can read the details and files Folio puts into the form, even before you submit it.** Check the website, active profile, and selected resume before you fill. Folio never submits an application for you.

## What Folio stores and why

Folio uses `chrome.storage.local` in your current Chrome profile. It does not sync these records through a Folio account or send them to a Folio server.

- **Profiles and setup drafts.** Folio saves the details you enter or import, such as your name, contact information, location, professional links, education, work experience, and skills. It uses this information to display your profile and match supported fields. It may save unfinished setup so you can resume later.
- **Documents.** Folio stores files you add, including their contents, names, file types, sizes, tags, and usage details. This lets you preview, select, download, and attach a resume.
- **Settings.** Folio remembers profile names, colors, avatars, the selected profile, default resumes, autofill preferences, and the appearance setting.
- **Activity.** Each profile keeps counts of forms and fields filled, document usage, and up to 50 recent activity entries. An entry may include a timestamp, the website hostname where you used autofill, a document name, or a description of a profile change. Folio uses these records to show recent actions and estimate time saved. It does not record a general history of websites you visit.

Anyone with access to the same unlocked Chrome profile may be able to view these records. Switching Folio profiles does not restrict access to other saved profiles.

## What happens on a website

When autofill is enabled and you open Folio, it scans the active tab for supported fields and file inputs. Switching profiles or scanning again can repeat this check. Folio processes field types, names, labels, placeholders, nearby text, autocomplete hints, existing field values, and file input requirements locally. It excludes password inputs from matching.

Folio uses these details to find matches, preview suggested values, and avoid replacing existing answers unless you choose to do so. It does not save a copy of the page or the scanned field values in your activity history.

When you request autofill, Folio places matched values into the form and can attach the selected resume if it detects a compatible upload field. The website may save those values or upload the file immediately. The website’s own privacy policy governs its handling of that information.

## Sharing and external services

Folio does not sell user data, use it for advertising or credit decisions, or send it to an analytics service. The developer does not receive your stored profiles, resumes, activity log, or scanned page content through Folio.

Country and city lookup uses data packaged with the extension. Links to GitHub or the Chrome Web Store open external websites only when you choose to follow them.

The optional **Copy agent prompt** action copies instructions to your clipboard. Folio does not send your resume to an AI service. If you choose to share a resume or other information with an external service to prepare an import, that service’s privacy practices apply.

## Your controls and data retention

Folio keeps saved information locally until you edit, replace, or delete it, clear the extension’s storage, or uninstall the extension. Older activity entries roll off as new ones are added.

- **Edit or delete a profile.** Use Settings to edit saved details and documents. In **Profiles**, you can delete a profile when another profile remains. Duplicating a profile makes a separate copy of its details and documents. Removing the original does not remove the copy.
- **Export or import.** Under **Privacy & data**, you can export the selected profile to a JSON file or review an import before confirming. A full backup can include personal details, document contents, preferences, and activity. Keep exported files private. Restoring a full backup replaces the selected profile’s data.
- **Delete everything in Folio.** Choose **Privacy & data → Delete all my data** and confirm. This removes all profiles, documents, activity, preferences, and setup drafts from Folio in this Chrome profile.
- **Pause autofill.** Turn off autofill in the popup or Preferences. Pausing leaves saved profiles in place.

Deleting data in Folio does not delete exported files, downloaded documents, or information already shared with websites or other services.

## Chrome permissions

| Permission | How Folio uses it |
| --- | --- |
| `storage` | Saves profiles, documents, drafts, settings, and activity locally. |
| `activeTab` | Allows temporary access to the tab where you invoke Folio, including the site hostname. |
| `scripting` | Runs the form scanner and requested autofill or file attachment on that tab. |

Folio’s use of information received from Google APIs follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), including its Limited Use requirements.

## Children’s privacy

Folio is intended for job applicants and is not directed to children under 13. The developer does not knowingly collect personal information from children.

## Changes and contact

We will update this page and the date above when Folio’s data practices change.

For privacy questions, [open an issue on Folio’s GitHub repository](https://github.com/omarbhl/Folio/issues/new). Issues are public. Please leave out personal details, resumes, exported profiles, and screenshots containing private information.
