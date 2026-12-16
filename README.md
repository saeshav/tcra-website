# TCRA website (Taman Cuepacs Residents Association)

Plain HTML/CSS/JS. No build step, no framework, no database. Upload the contents of `site/` to any web host.

```
site/            the website (upload this)
  index.html about.html committee.html balai-raya.html
  membership.html news.html gallery.html useful-contacts.html contact.html
  css/style.css  js/main.js  images/
tools/build.js   optional: regenerates the pages so header/footer stay identical (node tools/build.js)
```

Original files from the committee (logo .doc, committee .docx, photos) are left untouched in the project root.

## Preview locally
Open `site/index.html` in a browser, or run a static server in `site/`.

## Before launch – placeholders
Every piece of missing information is shown with a **yellow highlight** in square brackets, e.g. `[phone number]`.
Search for `class="ph"` in `site/*.html` (or edit `tools/build.js` and re-run it) to find them all.

Main items to fill in:
- Phone, email, office/hall hours (contact page + footer)
- Balai Raya: activity timetable and fees, hire rates, capacity/facilities, a photo
- Membership: fee, form PDF, documents needed, where to pay
- Real news items and event dates; Constitution PDF; useful contact numbers
- Connect the contact form (see `js/main.js`): set the form's `action` to a form service (Formspree, Netlify Forms, etc.) and remove `data-placeholder`

## To confirm with the committee
- **ROS registration number**: the committee document says `PPM-003-10-20052002` (used in the footer/About page); the logo says "No. Pendaftaran 664".
- Language: currently English only. Bahasa Melayu pages can be added later.
- Hosting/domain not decided yet.

## At launch
- In `tools/build.js` set `DRAFT = false` and re-run, to remove the `noindex` tag (the draft is hidden from Google until then).
- Add `sitemap.xml` / canonical URLs once the domain is known.
