/*
  TCRA website generator
  ----------------------
  Writes the plain HTML pages into ../site so the shared header/footer stay identical.
  You do NOT need to run this to host the site – the output in /site is ready-to-upload HTML.
  Re-run only if you want to change a page here:   node tools/build.js

  Anything that still needs real information is wrapped in <span class="ph">[...]</span>
  (shown with a yellow highlight). Search the site for  class="ph"  to find every placeholder.
*/
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'site');
const DRAFT = true; // true = adds <meta name="robots" content="noindex"> so Google ignores the draft. Set false at launch.

// Set at launch, once the real domain is known, e.g. 'https://www.example.org' (no trailing slash).
// While empty, the pages leave out canonical / og:url / og:image / absolute logo URLs rather than guess.
const SITE_URL = '';
// Optional link-preview image (path inside /site, ideally 1200x630). Used only when SITE_URL is set.
const OG_IMAGE = null;
// Path of the membership form PDF once uploaded, e.g. 'downloads/tcra-membership-form.pdf'.
// While null, the Join Us page shows a clearly "not yet available" button instead of a dead link.
const MEMBERSHIP_FORM = null;

const SITE = 'Taman Cuepacs Residents Association';
const SHORT = 'TCRA';
const ROS = 'PPM-003-10-20052002';
const ADDRESS_LINES = ['Balai Raya Taman Cuepacs', 'Jalan Koop 5A, Taman Cuepacs', '43200 Cheras, Selangor'];

const ph = (t) => `<span class="ph">[${t}]</span>`;
// Escape text for use inside an HTML attribute or <title>.
const esc = (s) => s.replace(/&(?!amp;)/g, '&amp;').replace(/"/g, '&quot;');
// "Read more" links need a unique name for screen-reader link lists.
const more = (href, what, label = 'Read more') => `<a href="${href}">${label}<span class="sr-only"> about ${what}</span></a>`;

// Alt text (checked against the actual photos; describes only what is visible).
const ALT = {
  committee: 'Members of the TCRA committee standing side by side in front of a whiteboard',
  protest: 'Residents of all ages holding handwritten placards, including "Provide walkway for our children" and "We senior citizens need proper walkways"',
  tidy: 'Residents tidying a grass verge beside a road',
  cleaning: 'A man using a hoe to clear a litter-strewn patch of roadside in front of terrace houses',
  logo: 'Persatuan Penduduk Taman Cuepacs, Cheras, Selangor logo',
};

const icons = {
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  hall: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 22c0-4 3-9 9-12"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
};

const NAV = [
  ['index.html', 'Home'],
  ['about.html', 'About Us'],
  ['committee.html', 'Committee'],
  ['balai-raya.html', 'Balai Raya'],
  ['news.html', 'News & Events'],
  ['gallery.html', 'Gallery'],
  ['contact.html', 'Contact'],
];

function layout({ file, title, desc, body, hero }) {
  const nav = NAV.map(([href, label]) => {
    const cur = href === file ? ' aria-current="page"' : '';
    return `<li><a href="${href}"${cur}>${esc(label)}</a></li>`;
  }).join('\n          ');
  const joinCur = file === 'membership.html' ? ' aria-current="page"' : '';
  const fullTitle = esc(file === 'index.html' ? `${SITE} | Cheras, Selangor` : `${title} | ${SITE}`);
  const pageUrl = SITE_URL ? `${SITE_URL}/${file === 'index.html' ? '' : file}` : '';
  const ogImage = SITE_URL && OG_IMAGE ? `${SITE_URL}/${OG_IMAGE}` : '';
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE,
    alternateName: SHORT,
    foundingDate: '2002',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Balai Raya Taman Cuepacs, Jalan Koop 5A, Taman Cuepacs',
      postalCode: '43200',
      addressLocality: 'Cheras',
      addressRegion: 'Selangor',
      addressCountry: 'MY',
    },
  };
  // Google needs absolute URLs here, so these are added only once the domain is set.
  if (SITE_URL) { org.url = `${SITE_URL}/`; org.logo = `${SITE_URL}/images/tcra-logo.png`; }
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${fullTitle}</title>
  <meta name="description" content="${esc(desc)}">${DRAFT ? '\n  <meta name="robots" content="noindex, nofollow">' : ''}${pageUrl ? `\n  <link rel="canonical" href="${pageUrl}">` : ''}
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE}">
  <meta property="og:locale" content="en_MY">${pageUrl ? `\n  <meta property="og:url" content="${pageUrl}">` : ''}${ogImage ? `\n  <meta property="og:image" content="${ogImage}">` : ''}
  <meta name="theme-color" content="#1f5c3a">
  <link rel="icon" type="image/png" href="images/tcra-emblem.png">
  <link rel="stylesheet" href="css/style.css">
  <script type="application/ld+json">
  ${JSON.stringify(org)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="${SITE} – home">
        <img src="images/tcra-emblem.png" alt="" width="58" height="46">
        <span class="brand-text"><strong>Taman Cuepacs</strong><span>Residents Association</span></span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav">Menu</button>
      <nav class="main-nav" id="main-nav" aria-label="Main">
        <ul>
          ${nav}
          <li><a class="nav-cta" href="membership.html"${joinCur}>Join Us</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <main id="main" tabindex="-1">
${hero || ''}
${body}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-brand">
            <img src="images/tcra-emblem.png" alt="" width="58" height="46">
            <strong>${SITE}</strong>
          </div>
          <p>Working together for a clean, vibrant and safe neighbourhood in Taman Cuepacs, Cheras.</p>
          <p>ROS Registration No.: ${ROS}</p>
        </div>
        <div>
          <h2>Explore</h2>
          <nav aria-label="Footer">
            <ul class="footer-links">
              ${NAV.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('\n              ')}
              <li><a href="membership.html">Join Us</a></li>
              <li><a href="useful-contacts.html">Useful Contacts</a></li>
            </ul>
          </nav>
        </div>
        <div>
          <h2>Contact</h2>
          <address>
            ${ADDRESS_LINES.join('<br>')}<br>
            Tel: ${ph('phone number')}<br>
            Email: ${ph('email address')}
          </address>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© 2026 ${SITE}. All rights reserved.</span>
        <span>Registered with the Registrar of Societies (ROS), Malaysia.</span>
      </div>
    </div>
  </footer>

  <script src="js/main.js" defer></script>
</body>
</html>
`;
}

function pageHero(title, lead, crumb) {
  return `    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li><li aria-current="page">${crumb || title}</li></ol></nav>
        <h1>${title}</h1>
        <p>${lead}</p>
      </div>
    </section>`;
}

const pages = {};

/* ------------------------------------------------------------------ HOME */
pages['index.html'] = layout({
  file: 'index.html',
  title: 'Home',
  desc: 'Taman Cuepacs Residents Association (TCRA): neighbours in Cheras, Selangor working together for a clean, vibrant and safe community since 2002.',
  hero: `    <section class="hero">
      <div class="container">
        <div class="hero-inner">
          <span class="eyebrow">Cheras, Selangor · Since 2002</span>
          <h1>Good neighbours. A safer, cleaner Taman Cuepacs.</h1>
          <p class="lead">The Taman Cuepacs Residents Association brings residents together through sports, community service, social gatherings and a voice with the authorities.</p>
          <div class="btn-row">
            <a class="btn btn-primary" href="membership.html">Become a member</a>
            <a class="btn btn-outline" href="balai-raya.html">Hire Balai Raya</a>
          </div>
        </div>
      </div>
    </section>
    <section class="facts" aria-label="At a glance">
      <div class="container">
        <ul>
          <li><strong>Since 2002</strong><span>Registered residents association</span></li>
          <li><strong>Elected committee</strong><span>Chosen by members under our Constitution</span></li>
          <li><strong>Open to all residents</strong><span>Every resident of Taman Cuepacs can join</span></li>
          <li><strong>Balai Raya</strong><span>Community hall run and maintained by TCRA</span></li>
        </ul>
      </div>
    </section>`,
  body: `    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">What we do</span>
          <h2>Looking after the people and places of Taman Cuepacs</h2>
          <p>TCRA is run by resident volunteers. Here is how we serve the community.</p>
        </div>
        <div class="grid grid-4">
          <article class="card">
            <div class="icon">${icons.users}</div>
            <h3>Sports &amp; social life</h3>
            <p>Yoga, Tae Kwon Do, dance and table tennis for young and old, plus social gatherings that build community spirit.</p>
            <p class="card-link"><a href="balai-raya.html#activities">See activities</a></p>
          </article>
          <article class="card">
            <div class="icon">${icons.hall}</div>
            <h3>Balai Raya</h3>
            <p>Our community centre, renovated through private sponsorship and managed by TCRA. Available for parties and small functions.</p>
            <p class="card-link"><a href="balai-raya.html#hire">Hire the hall</a></p>
          </article>
          <article class="card">
            <div class="icon">${icons.shield}</div>
            <h3>A voice for residents</h3>
            <p>We take part in consultations on road changes, the MPKj Draft Structure Plan and the Kajang MRT line on behalf of residents.</p>
            <p class="card-link"><a href="about.html#objectives">Our objectives</a></p>
          </article>
          <article class="card">
            <div class="icon">${icons.leaf}</div>
            <h3>Clean &amp; well-kept</h3>
            <p>We invest in the cleanliness, safety and maintenance of public areas and facilities across the Taman.</p>
            <p class="card-link"><a href="news.html#news-cleanup">Latest clean-ups</a></p>
          </article>
        </div>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container split">
        <figure class="photo">
          <img src="images/committee-2026.jpg" alt="${ALT.committee}" width="1280" height="476" loading="lazy">
          <figcaption>Your TCRA committee for 2026–2028.</figcaption>
        </figure>
        <div>
          <span class="eyebrow">Our community</span>
          <h2>Run by neighbours, for neighbours</h2>
          <p>Our committee is elected by registered members in line with the TCRA Constitution. Membership is open to every resident, and the committee's success depends on your participation.</p>
          <ul class="ticks">
            <li>Elected representation of Taman Cuepacs residents</li>
            <li>Better community health, safety and wellbeing</li>
            <li>A preferred place to live in Cheras</li>
          </ul>
          <div class="btn-row">
            <a class="btn btn-ghost" href="committee.html">Meet the committee</a>
            <a class="btn btn-ghost" href="about.html">About TCRA</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">News</span>
          <h2>Latest from the community</h2>
          <p><strong>Note:</strong> these are sample stories to show the layout. ${ph('Replace with real announcements and dates')}</p>
        </div>
        <div class="grid grid-3">
          <article class="card news-card">
            <img src="images/committee-2026.jpg" alt="${ALT.committee}" width="1280" height="476" loading="lazy">
            <div class="news-body">
              <div class="meta"><span class="tag">Announcement</span><span>${ph('date')}</span></div>
              <h3>New committee for 2026–2028</h3>
              <p>The TCRA committee for 2026–2028 has been announced. Meet our Chairman, officers and members.</p>
              <p class="card-link"><a href="committee.html">Meet the committee</a></p>
            </div>
          </article>
          <article class="card news-card">
            <img src="images/cleaning-balai-raya-area.jpg" alt="${ALT.cleaning}" width="960" height="1280" loading="lazy" style="aspect-ratio:16/10;object-position:center 60%">
            <div class="news-body">
              <div class="meta"><span class="tag">Community</span><span>${ph('date')}</span></div>
              <h3>Cleaning up around Balai Raya</h3>
              <p>Overgrown ground and rubbish cleared from the roadside as part of keeping our public areas clean and safe.</p>
              <p class="card-link">${more('news.html#news-cleanup', 'cleaning up around Balai Raya')}</p>
            </div>
          </article>
          <article class="card news-card">
            <img src="images/road-protest.jpg" alt="${ALT.protest}" width="1400" height="788" loading="lazy">
            <div class="news-body">
              <div class="meta"><span class="tag">Advocacy</span><span>${ph('date')}</span></div>
              <h3>Residents speak up for safe walkways</h3>
              <p>Residents gathered to ask for proper walkways so that children and senior citizens can walk safely.</p>
              <p class="card-link">${more('news.html#news-walkways', 'residents speaking up for safe walkways')}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="section section--green">
      <div class="container cta-band">
        <h2>Be part of your community</h2>
        <p>When you become a member you stand with us in making Taman Cuepacs a better place for every resident, and you help choose the committee that serves you.</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="membership.html">How to join</a>
          <a class="btn btn-outline" href="contact.html">Contact us</a>
        </div>
      </div>
    </section>`,
});

/* ----------------------------------------------------------------- ABOUT */
pages['about.html'] = layout({
  file: 'about.html',
  title: 'About Us',
  desc: 'About the Taman Cuepacs Residents Association: our background since 2002, vision, mission and objectives for the Taman Cuepacs community in Cheras.',
  hero: pageHero('About Us', 'Our story, our vision and what we stand for.'),
  body: `    <section class="section">
      <div class="container split split--top">
        <div>
          <span class="eyebrow">Background</span>
          <h2>Serving Taman Cuepacs for over 24 years</h2>
          <p>The Taman Cuepacs Residents Association (TCRA) was established in 2002 and has been actively operating for the last 24 years in Taman Cuepacs Phase 2.</p>
          <p>The Association operates out of the <strong>Balai Raya, Taman Cuepacs</strong>, maintains the community centre and conducts many activities there, including yoga, Tae Kwon Do, dance, table tennis and business training for small entrepreneurs.</p>
          <p>The Balai Raya was renovated and refurbished by TCRA through private sponsorship and is fully managed and maintained by TCRA. The centre can also be hired for private functions.</p>
          <p class="form-note">ROS Registration No.: ${ROS}</p>
        </div>
        <figure class="photo">
          <img src="images/tcra-logo.png" alt="${ALT.logo}" width="828" height="163" style="padding:1.5rem;background:#fff">
          <figcaption><span lang="ms">Persatuan Penduduk Taman Cuepacs, Cheras, Selangor</span></figcaption>
        </figure>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container">
        <div class="grid grid-2">
          <div class="vm">
            <span class="eyebrow">Our Vision</span>
            <h2>A preferred community in Cheras</h2>
            <p>To improve the overall wellbeing of our members and the residents of Taman Cuepacs, who have set up residence and invested their resources in this community. We aim to protect, enhance and enrich this housing estate through good neighbourliness, advocacy, consultation and cooperation, making it a preferred community in Cheras.</p>
          </div>
          <div class="vm">
            <span class="eyebrow">Our Mission</span>
            <h2>Investing in our people</h2>
            <p>To develop the community by investing in our youths and residents, including senior citizens, through sports, community service and social gatherings, and to provide an avenue for members to believe in, invest in and work together for a clean, vibrant and safe neighbourhood.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="objectives">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Our Objectives</span>
          <h2>What we work towards</h2>
        </div>
        <div class="grid grid-2">
          <article class="card">
            <div class="icon">${icons.users}</div>
            <h3>Elected representation</h3>
            <p>The committee is elected in accordance with the TCRA Constitution by registered members, who are residents of Taman Cuepacs. Membership is open to all residents.</p>
            <p>The committee's success depends on your participation. We encourage everyone to be a member and an integral part of the community. By becoming a member and taking part in our mission, you become a leader and a vital member of this community.</p>
          </article>
          <article class="card">
            <div class="icon">${icons.shield}</div>
            <h3>Social good, safety &amp; community health</h3>
            <p>We promote greater unity, good community health and social wellness through sporting activities, cultural events and communal health events. We seek opportunities for economic growth balanced with sustainable development, with community health, safety and environmental care as our motivation.</p>
            <p>TCRA has taken part in, and made valuable contributions to, planned developments such as road closures and expansion, the Draft Structure Plan for MPKj and the Kajang MRT line. We continue to invest in greater cleanliness, safety and maintenance of public areas and facilities in Taman Cuepacs.</p>
          </article>
        </div>
        <div class="callout" style="margin-top:2rem">
          <strong>Our Constitution:</strong> ${ph('upload the TCRA Constitution as a PDF and link it here')}
        </div>
      </div>
    </section>

    <section class="section section--green">
      <div class="container cta-band">
        <h2>Join us in making Taman Cuepacs better</h2>
        <div class="btn-row">
          <a class="btn btn-primary" href="membership.html">Become a member</a>
          <a class="btn btn-outline" href="committee.html">Meet the committee</a>
        </div>
      </div>
    </section>`,
});

/* ------------------------------------------------------------- COMMITTEE */
const initials = (n) => n.replace(/^Dr\.\s*/, '').split(/\s+/).filter((x) => x.length).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
const officers = [
  ['Chairman', 'A. Ramakrishnan'],
  ['Vice Chairman', 'M. Gunaseelan'],
  ['Secretary', 'K. Ramadas'],
  ['Assistant Secretary', 'M. Thirrummurthy'],
  ['Treasurer', 'D. Tamil Selvan'],
];
const members = ['Dr. T. Sundarie', 'Dr. S. Surendran', 'G. Vickneshwaran', 'Mark David Joseph'];
const person = (role, name, lead) => `<article class="card person${lead ? ' person--lead' : ''}">
            <div class="avatar" aria-hidden="true">${initials(name)}</div>
            <p class="role">${role}</p>
            <h3>${name}</h3>
          </article>`;

pages['committee.html'] = layout({
  file: 'committee.html',
  title: 'Committee 2026–2028',
  desc: 'Meet the Taman Cuepacs Residents Association committee for 2026–2028: Chairman, Vice Chairman, Secretary, Treasurer and committee members.',
  hero: pageHero('Committee 2026–2028', 'Resident volunteers, elected by members to serve Taman Cuepacs.', 'Committee'),
  body: `    <section class="section">
      <div class="container">
        <figure class="photo" style="margin-bottom:3rem">
          <img src="images/committee-2026.jpg" alt="${ALT.committee}" width="1280" height="476">
          <figcaption>The TCRA committee 2026–2028.</figcaption>
        </figure>

        <div class="section-head"><span class="eyebrow">Office bearers</span><h2>Chairman &amp; officers</h2></div>
        <div class="grid grid-3">
          ${officers.map(([r, n], i) => person(r, n, i === 0)).join('\n          ')}
        </div>

        <div class="section-head" style="margin-top:3.5rem"><span class="eyebrow">Committee members</span><h2>Members</h2></div>
        <div class="grid grid-4">
          ${members.map((n) => person('Committee Member', n)).join('\n          ')}
        </div>

        <div class="section-head" style="margin-top:3.5rem"><span class="eyebrow">Appointed</span><h2>Appointed member</h2></div>
        <div class="grid grid-4">
          ${person('Appointed Member', 'Dr. S. Sangeetha')}
        </div>

        <div class="callout" style="margin-top:3rem">
          <strong>Want to reach the committee?</strong> Visit the <a href="contact.html">contact page</a> or ask at the Balai Raya.
        </div>
      </div>
    </section>`,
});

/* ----------------------------------------------------------- BALAI RAYA */
pages['balai-raya.html'] = layout({
  file: 'balai-raya.html',
  title: 'Balai Raya',
  desc: 'Balai Raya Taman Cuepacs, the TCRA community centre: yoga, Tae Kwon Do, dance, table tennis, and hall hire for parties and small functions.',
  hero: pageHero('Balai Raya', 'The heart of our community: classes, gatherings and celebrations in Taman Cuepacs.'),
  body: `    <section class="section">
      <div class="container split">
        <div>
          <span class="eyebrow">Our community centre</span>
          <h2>A hall that belongs to the community</h2>
          <p>The Balai Raya was renovated and refurbished by TCRA through private sponsorship, and is fully managed and maintained by the Association. It is where we run our activities, hold meetings and welcome residents.</p>
          <p class="form-note"><strong>Address:</strong> Balai Raya Taman Cuepacs, Jalan Koop 5A, Taman Cuepacs, 43200 Cheras, Selangor.</p>
        </div>
        <div class="photo" style="padding:0">
          <div class="ph-photo" role="img" aria-label="Photo of Balai Raya to be added">
            ${ph('Add a photo of the Balai Raya (outside and inside)')}
          </div>
        </div>
      </div>
    </section>

    <section class="section section--alt" id="activities">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Activities</span>
          <h2>What happens at Balai Raya</h2>
          <p>Everyone is welcome to join. Please contact the committee for current timetables and fees.</p>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Weekly activities table (scrolls sideways on small screens)">
          <table>
            <caption class="sr-only">Weekly activities at Balai Raya</caption>
            <thead><tr><th scope="col">Activity</th><th scope="col">Day &amp; time</th><th scope="col">Who can join</th><th scope="col">Fee</th></tr></thead>
            <tbody>
              <tr><th scope="row">Yoga</th><td>${ph('day / time')}</td><td>${ph('age group')}</td><td>${ph('fee')}</td></tr>
              <tr><th scope="row">Tae Kwon Do</th><td>${ph('day / time')}</td><td>${ph('age group')}</td><td>${ph('fee')}</td></tr>
              <tr><th scope="row">Dance</th><td>${ph('day / time')}</td><td>${ph('age group')}</td><td>${ph('fee')}</td></tr>
              <tr><th scope="row">Table tennis</th><td>${ph('day / time')}</td><td>${ph('age group')}</td><td>${ph('fee')}</td></tr>
              <tr><th scope="row">Business training for small entrepreneurs</th><td>${ph('schedule')}</td><td>${ph('who')}</td><td>${ph('fee')}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section" id="hire">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Hall hire</span>
          <h2>Book the Balai Raya for your event</h2>
          <p>The centre can be hired for private functions such as children's parties, birthdays, engagements and even small weddings.</p>
        </div>
        <div class="grid grid-2">
          <div class="card">
            <h3>Hire rates</h3>
            <div class="table-wrap" style="box-shadow:none;border:1px solid var(--line)">
              <table style="min-width:0">
                <caption class="sr-only">Balai Raya hire rates</caption>
                <thead><tr><th scope="col">Booking</th><th scope="col">Rate</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Residents / members</th><td>${ph('RM ___')}</td></tr>
                  <tr><th scope="row">Non-members</th><td>${ph('RM ___')}</td></tr>
                  <tr><th scope="row">Refundable deposit</th><td>${ph('RM ___')}</td></tr>
                </tbody>
              </table>
            </div>
            <p class="form-note" style="margin-top:1rem">${ph('Capacity, facilities (tables, chairs, kitchen, parking) and hours')}</p>
          </div>
          <div class="card">
            <h3>How to book</h3>
            <ol class="steps">
              <li><strong>Check the date</strong>Contact the committee to see if your date is free. ${ph('contact person / number')}</li>
              <li><strong>Confirm &amp; pay deposit</strong>Secure your booking with the deposit. ${ph('payment method')}</li>
              <li><strong>Enjoy your event</strong>Leave the hall clean and tidy so the next family can use it. ${ph('house rules')}</li>
            </ol>
            <div class="btn-row"><a class="btn btn-primary" href="contact.html">Enquire about booking</a></div>
          </div>
        </div>
      </div>
    </section>`,
});

/* ------------------------------------------------------------ MEMBERSHIP */
pages['membership.html'] = layout({
  file: 'membership.html',
  title: 'Become a Member',
  desc: 'Become a member of the Taman Cuepacs Residents Association. Membership is open to all residents of Taman Cuepacs, Cheras. Find out how to join.',
  hero: pageHero('Join Us', 'Membership is open to all residents of Taman Cuepacs.', 'Join Us'),
  body: `    <section class="section">
      <div class="container split split--top">
        <div>
          <span class="eyebrow">Why join</span>
          <h2>Stand with us for a better neighbourhood</h2>
          <p>Residents who choose to become members stand with us in our effort to make this neighbourhood a better place for every resident. Being a member and taking part in our mission makes you a leader and a vital member of this community.</p>
          <ul class="ticks">
            <li>Take part in electing the committee that represents Taman Cuepacs</li>
            <li>Support activities for youths, families and senior citizens</li>
            <li>Help us speak up on safety, roads, cleanliness and development</li>
            <li>Meet your neighbours and build community spirit</li>
          </ul>
          <p class="form-note">${ph('Add any other member benefits, e.g. discounted Balai Raya hire, if applicable')}</p>
        </div>
        <div class="card">
          <h3>Membership details</h3>
          <div class="table-wrap" style="box-shadow:none;border:1px solid var(--line)">
            <table style="min-width:0">
              <caption class="sr-only">Membership details</caption>
              <tbody>
                <tr><th scope="row">Who can join</th><td>All residents of Taman Cuepacs</td></tr>
                <tr><th scope="row">Annual fee</th><td>${ph('RM ___ per year')}</td></tr>
                <tr><th scope="row">Entrance fee</th><td>${ph('RM ___ / none')}</td></tr>
                <tr><th scope="row">Membership year</th><td>${ph('January – December?')}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="btn-row">${MEMBERSHIP_FORM
            ? `<a class="btn btn-primary" href="${MEMBERSHIP_FORM}" download>Download membership form (PDF)</a>`
            : '<button class="btn btn-primary btn-disabled" type="button" aria-disabled="true" aria-describedby="form-pdf-note">Membership form (PDF) – not available yet</button>'}</div>
          <p class="form-note" id="form-pdf-note" style="margin-top:.8rem">${MEMBERSHIP_FORM ? '' : ph('Upload the membership form PDF, then set MEMBERSHIP_FORM in tools/build.js')}</p>
        </div>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container">
        <div class="section-head"><span class="eyebrow">How to join</span><h2>Four simple steps</h2></div>
        <ol class="steps" style="max-width:46rem">
          <li><strong>Get the form</strong>Download the membership form above, or collect one from the Balai Raya.</li>
          <li><strong>Fill it in</strong>Complete your household details clearly. ${ph('documents needed, e.g. IC copy / proof of address')}</li>
          <li><strong>Submit &amp; pay</strong>Hand it to a committee member with the fee. ${ph('where / how to pay')}</li>
          <li><strong>Welcome!</strong>The committee will confirm your membership. ${ph('how members are informed')}</li>
        </ol>
        <p style="margin-top:2rem">Questions? <a href="contact.html">Contact the committee</a>.</p>
      </div>
    </section>`,
});

/* ------------------------------------------------------------------ NEWS */
pages['news.html'] = layout({
  file: 'news.html',
  title: 'News & Events',
  desc: 'News, announcements and upcoming events from the Taman Cuepacs Residents Association (TCRA) in Cheras, Selangor.',
  hero: pageHero('News &amp; Events', 'Announcements, community stories and what is coming up.'),
  body: `    <section class="section">
      <div class="container">
        <div class="callout" style="margin-bottom:2.5rem"><strong>Sample content:</strong> the stories below show how news will look. ${ph('Replace with real posts and dates; add new items at the top')}</div>

        <div class="split split--top">
          <div>
            <div class="section-head"><span class="eyebrow">Latest news</span><h2>Announcements &amp; stories</h2></div>

            <article class="card news-card" id="news-committee" style="margin-bottom:1.6rem">
              <img src="images/committee-2026.jpg" alt="${ALT.committee}" width="1280" height="476">
              <div class="news-body">
                <div class="meta"><span class="tag">Announcement</span><span>${ph('date')}</span></div>
                <h3>New committee for 2026–2028</h3>
                <p>The Taman Cuepacs Residents Association committee for 2026–2028 has been announced, led by Chairman A. Ramakrishnan. The committee is elected by registered members in line with the TCRA Constitution.</p>
                <p class="card-link"><a href="committee.html">See all committee members</a></p>
              </div>
            </article>

            <article class="card news-card" id="news-tidy" style="margin-bottom:1.6rem">
              <img src="images/community-gotong-royong.jpg" alt="${ALT.tidy}" width="1080" height="607" loading="lazy">
              <div class="news-body">
                <div class="meta"><span class="tag">Community</span><span>${ph('date')}</span></div>
                <h3>Residents pitch in to tidy the neighbourhood</h3>
                <p>Residents and volunteers worked together to clear and tidy a green area, part of TCRA's work to keep public spaces clean, safe and well maintained. ${ph('add event details')}</p>
              </div>
            </article>

            <article class="card news-card" id="news-walkways" style="margin-bottom:1.6rem">
              <img src="images/road-protest.jpg" alt="${ALT.protest}" width="1400" height="788" loading="lazy">
              <div class="news-body">
                <div class="meta"><span class="tag">Advocacy</span><span>${ph('date')}</span></div>
                <h3>Residents speak up for safe walkways</h3>
                <p>Residents of all ages gathered near the school to ask for proper walkways and safer roads for school children and senior citizens. TCRA speaks for residents on road and development matters. ${ph('add outcome / update')}</p>
              </div>
            </article>

            <article class="card news-card" id="news-cleanup">
              <img src="images/cleaning-balai-raya-area.jpg" alt="${ALT.cleaning}" width="960" height="1280" loading="lazy" style="aspect-ratio:16/10;object-position:center 60%">
              <div class="news-body">
                <div class="meta"><span class="tag">Community</span><span>${ph('date')}</span></div>
                <h3>Cleaning up around Balai Raya</h3>
                <p>Overgrown ground and rubbish were cleared from the roadside as part of the effort to keep our public areas clean. ${ph('add event details')}</p>
              </div>
            </article>
          </div>

          <aside id="events" aria-label="Upcoming events">
            <div class="section-head"><span class="eyebrow">Upcoming</span><h2>Events</h2></div>
            <div class="event">
              <div class="event-date"><strong>${ph('dd')}</strong><span>${ph('mon')}</span></div>
              <div><h3>Annual General Meeting</h3><p>${ph('time')} · Balai Raya</p></div>
            </div>
            <div class="event">
              <div class="event-date"><strong>${ph('dd')}</strong><span>${ph('mon')}</span></div>
              <div><h3>${ph('Community event')}</h3><p>${ph('time')} · ${ph('venue')}</p></div>
            </div>
            <div class="event">
              <div class="event-date"><strong>${ph('dd')}</strong><span>${ph('mon')}</span></div>
              <div><h3>${ph('Gotong-royong / clean-up')}</h3><p>${ph('time')} · ${ph('meeting point')}</p></div>
            </div>
            <p class="form-note">Want to be told about events? ${ph('add WhatsApp group / Facebook page link')}</p>
          </aside>
        </div>
      </div>
    </section>`,
});

/* --------------------------------------------------------------- GALLERY */
pages['gallery.html'] = layout({
  file: 'gallery.html',
  title: 'Photo Gallery',
  desc: 'Photos from the Taman Cuepacs Residents Association: community clean-ups, residents speaking up for safe walkways, and our committee.',
  hero: pageHero('Gallery', 'Moments from our community. Select a photo to enlarge it.'),
  body: `    <section class="section">
      <div class="container">
        <div class="gallery">
          <figure><a class="gallery-link" href="images/road-protest.jpg" aria-label="View larger photo: ${ALT.protest}"><img src="images/road-protest.jpg" alt="${ALT.protest}" width="1400" height="788"></a><figcaption>Residents speaking up for safe walkways for school children and senior citizens.</figcaption></figure>
          <figure><a class="gallery-link" href="images/committee-2026.jpg" aria-label="View larger photo: ${ALT.committee}"><img src="images/committee-2026.jpg" alt="${ALT.committee}" width="1280" height="476"></a><figcaption>The TCRA committee 2026–2028.</figcaption></figure>
          <figure><a class="gallery-link" href="images/community-gotong-royong.jpg" aria-label="View larger photo: ${ALT.tidy}"><img src="images/community-gotong-royong.jpg" alt="${ALT.tidy}" width="1080" height="607" loading="lazy"></a><figcaption>Residents working together to tidy the neighbourhood.</figcaption></figure>
          <figure><a class="gallery-link" href="images/cleaning-balai-raya-area.jpg" aria-label="View larger photo: ${ALT.cleaning}"><img src="images/cleaning-balai-raya-area.jpg" alt="${ALT.cleaning}" width="960" height="1280" loading="lazy"></a><figcaption>Cleaning up the roadside near Balai Raya.</figcaption></figure>
        </div>
        <p class="form-note" style="margin-top:1.5rem">${ph('Add more photos: Balai Raya, yoga / Tae Kwon Do / dance classes, community events')}</p>
      </div>
    </section>`,
});

/* -------------------------------------------------------- USEFUL CONTACTS */
pages['useful-contacts.html'] = layout({
  file: 'useful-contacts.html',
  title: 'Useful Contacts',
  desc: 'Useful and emergency contact numbers for residents of Taman Cuepacs, Cheras: police, fire, ambulance, MPKj and utilities.',
  hero: pageHero('Useful Contacts', 'Emergency numbers and local services for Taman Cuepacs residents.', 'Useful Contacts'),
  body: `    <section class="section">
      <div class="container">
        <div class="callout" style="margin-bottom:2rem"><strong>In an emergency</strong> call <strong>999</strong> (police and ambulance) or <strong>994</strong> (fire and rescue / Bomba).</div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Useful contact numbers table (scrolls sideways on small screens)">
          <table>
            <caption class="sr-only">Useful contact numbers</caption>
            <thead><tr><th scope="col">Service</th><th scope="col">Contact</th><th scope="col">Notes</th></tr></thead>
            <tbody>
              <tr><th scope="row">Police / Ambulance (national emergency)</th><td>999</td><td>24 hours</td></tr>
              <tr><th scope="row">Fire &amp; Rescue (Bomba)</th><td>994</td><td>24 hours</td></tr>
              <tr><th scope="row">Nearest police station</th><td>${ph('name &amp; number')}</td><td></td></tr>
              <tr><th scope="row">Majlis Perbandaran Kajang (MPKj)</th><td>${ph('hotline')}</td><td>Rubbish, drains, roads, street lights</td></tr>
              <tr><th scope="row">Tenaga Nasional (electricity faults)</th><td>${ph('number')}</td><td></td></tr>
              <tr><th scope="row">Air Selangor (water)</th><td>${ph('number')}</td><td></td></tr>
              <tr><th scope="row">Nearest clinic / hospital</th><td>${ph('name &amp; number')}</td><td></td></tr>
              <tr><th scope="row">Local councillor / ADUN / MP office</th><td>${ph('name &amp; number')}</td><td></td></tr>
              <tr><th scope="row">TCRA committee</th><td>${ph('number')}</td><td>See <a href="contact.html">Contact</a></td></tr>
            </tbody>
          </table>
        </div>
        <p class="form-note" style="margin-top:1rem">${ph('Please verify and fill in each number before launch')}</p>
      </div>
    </section>`,
});

/* --------------------------------------------------------------- CONTACT */
const mapQ = encodeURIComponent('Balai Raya Taman Cuepacs, Jalan Koop 5A, 43200 Cheras, Selangor');
pages['contact.html'] = layout({
  file: 'contact.html',
  title: 'Contact Us',
  desc: 'Contact the Taman Cuepacs Residents Association: address at Balai Raya Taman Cuepacs, Jalan Koop 5A, 43200 Cheras, Selangor.',
  hero: pageHero('Contact Us', 'Questions, ideas or something to report? We would love to hear from you.', 'Contact'),
  body: `    <section class="section">
      <div class="container split split--top">
        <div>
          <span class="eyebrow">Get in touch</span>
          <h2>Visit or contact the committee</h2>
          <ul class="contact-list">
            <li><span class="icon">${icons.pin}</span><div><strong>Address</strong>${ADDRESS_LINES.join('<br>')}</div></li>
            <li><span class="icon">${icons.phone}</span><div><strong>Phone / WhatsApp</strong>${ph('phone number')}</div></li>
            <li><span class="icon">${icons.mail}</span><div><strong>Email</strong>${ph('email address')}</div></li>
            <li><span class="icon">${icons.clock}</span><div><strong>Office / hall hours</strong>${ph('days and hours')}</div></li>
          </ul>
          <p style="margin-top:1.5rem"><a href="useful-contacts.html">Emergency &amp; useful numbers →</a></p>
        </div>

        <div class="card">
          <h3>Send us a message</h3>
          <form action="#" method="post" data-placeholder novalidate>
            <p class="form-note">Fields marked <strong>(required)</strong> must be filled in.</p>
            <div class="field"><label for="name">Your name <span class="req">(required)</span></label><input type="text" id="name" name="name" autocomplete="name" required aria-describedby="name-error"><p class="field-error" id="name-error"></p></div>
            <div class="field"><label for="email">Email address <span class="req">(required)</span></label><input type="email" id="email" name="email" autocomplete="email" required aria-describedby="email-error"><p class="field-error" id="email-error"></p></div>
            <div class="field"><label for="phone">Phone (optional)</label><input type="tel" id="phone" name="phone" autocomplete="tel"></div>
            <div class="field">
              <label for="topic">What is this about?</label>
              <select id="topic" name="topic">
                <option>General enquiry</option>
                <option>Membership</option>
                <option>Balai Raya booking</option>
                <option>Report a problem in the Taman</option>
                <option>Other</option>
              </select>
            </div>
            <div class="field"><label for="message">Message <span class="req">(required)</span></label><textarea id="message" name="message" required aria-describedby="message-error"></textarea><p class="field-error" id="message-error"></p></div>
            <div class="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
            <button class="btn btn-primary" type="submit">Send message</button>
            <p class="form-note" style="margin-top:.8rem">${ph('Connect the form to an email/form service before launch')}</p>
            <div class="form-status" id="form-status" role="status" aria-live="polite"></div>
          </form>
        </div>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container">
        <div class="section-head"><span class="eyebrow">Find us</span><h2>Balai Raya, Taman Cuepacs</h2></div>
        <iframe class="map" title="Map showing Balai Raya Taman Cuepacs" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
          src="https://maps.google.com/maps?q=${mapQ}&amp;output=embed"></iframe>
        <p style="margin-top:1rem"><a href="https://www.google.com/maps/search/?api=1&amp;query=${mapQ}" target="_blank" rel="noopener">Open in Google Maps (new tab)</a> ${ph('check the pin lands on the Balai Raya')}</p>
      </div>
    </section>`,
});

/* ----------------------------------------------------------------- WRITE */
fs.mkdirSync(OUT, { recursive: true });
for (const [file, html] of Object.entries(pages)) {
  fs.writeFileSync(path.join(OUT, file), html, 'utf8');
  console.log('wrote', file);
}
