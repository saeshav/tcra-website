# Residents association websites (pilot)

One template, one data file per association. A committee fills in a Google Form, you check it, and the site is published to GitHub Pages.

```
sites/<name>/site.json + images/   one folder per association (taman-cuepacs is the first)
template/                          shared styling and scripts
tools/build.js                     builds everything into dist/   (node tools/build.js)
apps-script/Code.gs                Google Form -> GitHub
.github/workflows/publish.yml      builds and publishes on every push to main
```

Addresses: the TCRA site stays at the Pages root; form-submitted sites appear at `<Pages address>/<name>/`.

Preview locally: `node tools/build.js`, then serve `dist/` with any static web server.

## One-time setup

1. **Push** this repository to GitHub.
2. **Pages source:** repository Settings > Pages > Build and deployment > Source: **GitHub Actions**. (The old `gh-pages` branch is then no longer used.)
3. **Token:** GitHub Settings > Developer settings > Fine-grained tokens. Give it access to this repository only, with **Contents: Read and write**, and an expiry date.
4. **Sheet:** create a new Google Sheet, open Extensions > Apps Script, paste in `apps-script/Code.gs` and save.
5. In Apps Script, Project Settings > Script properties, add `GITHUB_REPO` (`owner/repository`) and `GITHUB_TOKEN`. Anyone who can edit the Sheet can reach the token, so do not share edit access.
6. Reload the Sheet, then **Websites > Create the form**. Approve the permissions Google asks for.
7. Open the form and add three **File upload** questions titled exactly `Logo`, `Committee photo` and `Gallery photos` (images only, 5 MB maximum). Google does not allow a script to add these.

## The form on the website (recommended)

Committees use `<Pages address>/create/`: no Google sign-in, a choice of colours, style and logo, and a live preview. Submissions land in the "Website submissions" tab of the same Sheet.

1. Paste the latest `apps-script/Code.gs` into Apps Script and save.
2. Script properties: add `ACCESS_CODE`, a word you give to each committee.
3. **Deploy > New deployment > Web app.** Execute as: **Me**. Who has access: **Anyone**. Copy the address ending in `/exec`.
4. Put that address in `template/settings.json` as `formEndpoint`, then commit and push.

After changing the script later, use **Deploy > Manage deployments > Edit > New version**, so the address stays the same.

Look options are saved per site as `"theme": { "colour": "#14558f", "accent": "#b0541a", "style": "classic | modern | friendly" }`.

## Publishing a submission

1. Open the response Sheet and read the row. Check the text and photos (open the tab the submission is in).
2. Optional: type a web address in the "Web address (optional)" column (otherwise the neighbourhood name is used).
3. Click a cell in the row, then **Websites > Publish selected row**.
4. The site is live a few minutes later. The result is written in "Publish status".

To change a site, edit the row and publish it again. To remove one, delete its folder under `sites/` and push (it remains in the Git history; ask GitHub support or recreate the repository if it must be erased).

## Committees changing their site

Publishing a site creates an edit code, shown in the message and kept in the "Edit codes" tab. Give it to that committee only. On `/create/` they open "Already have a website?", enter the web address ending and the code, change what they need and send. The change arrives as a new row (column "Edit of website"); publish it like any other. Photos they do not replace or remove are kept. To cancel a code, delete its row; publishing the site again makes a new one.

## Limits of the pilot

- The repository is public: everything published, including photos, is visible to anyone.
- Photos must be JPG or PNG (iPhone HEIC files need converting). Camera location data is removed before upload.
- Membership fee, hall rates, activity times and the contact form still show placeholders.
- Form-built sites are marked `noindex`, so search engines skip them.
- GitHub Pages is not meant for running a commercial hosting service. Move to a proper platform before charging anyone.

## Editing the TCRA site

Edit `sites/taman-cuepacs/site.json`, then commit and push. Yellow `[placeholders]` mark missing details. Set `"draft": false` at launch and `"siteUrl"` once the domain is known.

To confirm with the committee: the ROS number (document says `PPM-003-10-20052002`, logo says "No. Pendaftaran 664").
