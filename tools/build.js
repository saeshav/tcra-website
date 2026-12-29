/*
  Residents association website generator
  ---------------------------------------
  node tools/build.js

  Reads every  sites/<slug>/site.json  (+ images/) and writes ready-to-host HTML to  dist/.
  The site marked "primary": true goes to dist/ itself; the others go to dist/<slug>/.
  Shared styling and scripts come from template/.

  Everything in site.json is treated as untrusted text (it may come from the public form)
  and is HTML-escaped. Missing details show as yellow [placeholders].
*/
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITES = process.env.SITES_DIR || path.join(ROOT, 'sites');
const DIST = process.env.DIST_DIR || path.join(ROOT, 'dist');
const TEMPLATE = path.join(ROOT, 'template');
const THEME = require('../template/js/theme.js');

const SLUG = /^[a-z0-9][a-z0-9-]{0,48}$/;
const FILE = /^[a-z0-9][a-z0-9._-]*\.(jpg|jpeg|png|pdf)$/i;

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ph = (t) => `<span class="ph">[${t}]</span>`;
const orPh = (value, label) => (value ? esc(value) : ph(label));
const more = (href, what, label = 'Read more') => `<a href="${href}">${label}<span class="sr-only"> about ${what}</span></a>`;
const initials = (n) => n.replace(/^Dr\.\s*/, '').split(/\s+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const icons = {
  users: svg('<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  hall: svg('<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>'),
  shield: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>'),
  leaf: svg('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 22c0-4 3-9 9-12"/>'),
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  mail: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/>'),
  pin: svg('<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
  clock: svg('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
};

/* Pixel size of a PNG or JPEG, so images reserve their space while loading. */
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

function buildSite(slug, cfg, outDir) {
  const srcImages = path.join(SITES, slug, 'images');
  const has = (f) => !!f && FILE.test(f) && fs.existsSync(path.join(srcImages, f));

  // Plain-text values, escaped once here.
  const SITE = esc(cfg.name);
  const SHORT = esc(cfg.short || cfg.name);
  const AREA = esc(cfg.area || cfg.name);
  const TOWN = esc(cfg.town || '');
  const STATE = esc(cfg.state || '');
  const PLACE = [TOWN, STATE].filter(Boolean).join(', ');
  const FOUNDED = esc(cfg.founded || '');
  const ADDRESS = (cfg.address || []).map(esc);
  const PHASE = cfg.phase ? ` ${esc(cfg.phase)}` : '';
  const hall = cfg.hall && cfg.hall.name ? cfg.hall : null;
  const HALL = hall ? esc(hall.name) : '';
  const term = cfg.term ? ` ${esc(cfg.term)}` : '';
  const activities = cfg.activities || [];
  const news = (cfg.news || []).map((n, i) => ({ ...n, id: SLUG.test(n.id || '') ? n.id : `news-${i + 1}` }));
  const photos = (cfg.photos || []).filter((p) => has(p.file));
  const altOf = (file) => {
    const p = photos.find((x) => x.file === file);
    return esc((p && p.alt) || (file === cfg.committeePhoto ? `Committee of ${cfg.name}` : `Photo from ${cfg.name}`));
  };
  const img = (file, { alt, lazy, style } = {}) => {
    const size = imageSize(path.join(srcImages, file));
    return `<img src="images/${file}" alt="${alt === undefined ? altOf(file) : alt}"${size ? ` width="${size[0]}" height="${size[1]}"` : ''}${lazy ? ' loading="lazy"' : ''}${style ? ` style="${style}"` : ''}>`;
  };
  const CROP = 'aspect-ratio:16/10;object-position:center 60%';
  const emblem = has(cfg.emblem) ? cfg.emblem : (has(cfg.logo) ? cfg.logo : '');
  const theme = cfg.theme || null;
  const styleName = theme && THEME.STYLES.includes(theme.style) ? theme.style : 'classic';
  const emblemImg = emblem
    ? `<img src="images/${emblem}" alt=""${has(cfg.emblem) ? '' : (theme ? ' class="logo-fit"' : '')} width="58" height="46">`
    : `<span class="badge" aria-hidden="true">${esc(initials(cfg.area || cfg.name))}</span>`;
  const siteUrl = /^https:\/\/[^\s"<>]+$/.test(cfg.siteUrl || '') ? cfg.siteUrl.replace(/\/$/, '') : '';
  const form = /^[a-z0-9/._-]+\.pdf$/i.test(cfg.membershipForm || '') ? cfg.membershipForm : '';

  const NAV = [
    ['index.html', 'Home'],
    ['about.html', 'About Us'],
    ['committee.html', 'Committee'],
    ...(hall ? [['balai-raya.html', HALL]] : []),
    ['news.html', 'News &amp; Events'],
    ['gallery.html', 'Gallery'],
    ['contact.html', 'Contact'],
  ];

  function layout({ file, title, desc, body, hero }) {
    const nav = NAV.map(([href, label]) => `<li><a href="${href}"${href === file ? ' aria-current="page"' : ''}>${label}</a></li>`).join('\n          ');
    const fullTitle = file === 'index.html' ? [SITE, PLACE].filter(Boolean).join(' | ') : `${title} | ${SITE}`;
    const pageUrl = siteUrl ? `${siteUrl}/${file === 'index.html' ? '' : file}` : '';
    const ogImage = siteUrl && has(cfg.ogImage) ? `${siteUrl}/images/${cfg.ogImage}` : '';
    const org = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: cfg.name,
      alternateName: cfg.short || undefined,
      foundingDate: cfg.founded || undefined,
      address: {
        '@type': 'PostalAddress',
        streetAddress: (cfg.address || []).slice(0, -1).join(', ') || (cfg.address || []).join(', '),
        postalCode: cfg.postcode || undefined,
        addressLocality: cfg.town || undefined,
        addressRegion: cfg.state || undefined,
        addressCountry: 'MY',
      },
    };
    if (siteUrl) { org.url = `${siteUrl}/`; if (has(cfg.logo)) org.logo = `${siteUrl}/images/${cfg.logo}`; }
    const jsonLd = JSON.stringify(org).replace(/</g, '\\u003c');
    return `<!DOCTYPE html>
<html lang="en"${styleName === 'classic' ? '' : ` data-style="${styleName}"`}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${fullTitle}</title>
  <meta name="description" content="${desc}">${cfg.draft !== false ? '\n  <meta name="robots" content="noindex, nofollow">' : ''}${pageUrl ? `\n  <link rel="canonical" href="${pageUrl}">` : ''}
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${desc}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE}">
  <meta property="og:locale" content="en_MY">${pageUrl ? `\n  <meta property="og:url" content="${pageUrl}">` : ''}${ogImage ? `\n  <meta property="og:image" content="${ogImage}">` : ''}
  <meta name="theme-color" content="${theme ? THEME.variables(theme.colour, theme.accent)['--green-700'] : '#1f5c3a'}">${emblem ? `\n  <link rel="icon" href="images/${emblem}">` : ''}
  <link rel="stylesheet" href="css/style.css">${theme ? `\n  <style>${THEME.css(theme.colour, theme.accent)}</style>` : ''}
  <script type="application/ld+json">
  ${jsonLd}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="${SITE} – home">
        ${emblemImg}
        <span class="brand-text"><strong>${esc((cfg.brand || [])[0] || cfg.area || cfg.name)}</strong><span>${esc((cfg.brand || [])[1] || 'Residents Association')}</span></span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav">Menu</button>
      <nav class="main-nav" id="main-nav" aria-label="Main">
        <ul>
          ${nav}
          <li><a class="nav-cta" href="membership.html"${file === 'membership.html' ? ' aria-current="page"' : ''}>Join Us</a></li>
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
            ${emblemImg}
            <strong>${SITE}</strong>
          </div>
          <p>Working together for a clean, vibrant and safe neighbourhood in ${AREA}${TOWN ? `, ${TOWN}` : ''}.</p>
          ${cfg.ros ? `<p>ROS Registration No.: ${esc(cfg.ros)}</p>` : ''}
        </div>
        <div>
          <h2>Explore</h2>
          <nav aria-label="Footer">
            <ul class="footer-links">
              ${NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('\n              ')}
              <li><a href="membership.html">Join Us</a></li>
              <li><a href="useful-contacts.html">Useful Contacts</a></li>
            </ul>
          </nav>
        </div>
        <div>
          <h2>Contact</h2>
          <address>
            ${ADDRESS.join('<br>')}<br>
            Tel: ${orPh(cfg.phone, 'phone number')}<br>
            Email: ${orPh(cfg.email, 'email address')}
          </address>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} ${SITE}. All rights reserved.</span>
        ${cfg.ros ? '<span>Registered with the Registrar of Societies (ROS), Malaysia.</span>' : ''}
      </div>
    </div>
  </footer>

  <script src="js/main.js" defer></script>
</body>
</html>
`;
  }

  const pageHero = (title, lead, crumb) => `    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li><li aria-current="page">${crumb || title}</li></ol></nav>
        <h1>${title}</h1>
        <p>${lead}</p>
      </div>
    </section>`;

  const pages = {};

  /* HOME */
  const homeNews = news.filter((n) => n.home !== false).sort((a, b) => (a.homeOrder || 1) - (b.homeOrder || 1)).slice(0, 3);
  const newsMeta = (n) => `<div class="meta"><span class="tag">${esc(n.tag || 'News')}</span><span>${orPh(n.date, 'date')}</span></div>`;
  const sampleNote = cfg.sampleNews ? `<p><strong>Note:</strong> these are sample stories to show the layout. ${ph('Replace with real announcements and dates')}</p>` : '';
  const facts = [
    FOUNDED ? [`Since ${FOUNDED}`, 'Registered residents association'] : ['Residents association', `Serving ${AREA}`],
    ['Elected committee', 'Chosen by members under our Constitution'],
    ['Open to all residents', `Every resident of ${AREA} can join`],
    hall ? [HALL, `Community hall run and maintained by ${SHORT}`] : ['Community first', 'Run by resident volunteers'],
  ];
  const whatCard = (icon, title, text, link) => `<article class="card">
            <div class="icon">${icon}</div>
            <h3>${title}</h3>
            <p>${text}</p>
            <p class="card-link">${link}</p>
          </article>`;
  const cards = [
    whatCard(icons.users, 'Sports &amp; social life', esc(cfg.socialSummary || (activities.length ? `${activities.join(', ')}, plus social gatherings that build community spirit.` : 'Activities and social gatherings that build community spirit.')), hall ? '<a href="balai-raya.html#activities">See activities</a>' : '<a href="news.html">Latest news</a>'),
    hall ? whatCard(icons.hall, HALL, esc(hall.summary || `Our community hall, looked after by ${cfg.short || cfg.name}.`), '<a href="balai-raya.html#hire">Hire the hall</a>') : '',
    whatCard(icons.shield, 'A voice for residents', esc(cfg.advocacySummary || 'We speak up for residents with the local council and authorities.'), '<a href="about.html#objectives">Our objectives</a>'),
    whatCard(icons.leaf, 'Clean &amp; well-kept', 'We invest in the cleanliness, safety and maintenance of public areas and facilities across the Taman.', `<a href="news.html${news.some((n) => n.id === 'news-cleanup') ? '#news-cleanup' : ''}">Latest clean-ups</a>`),
  ].filter(Boolean);
  const heroStyle = has(cfg.heroImage) ? ` style="background-image:url('images/${cfg.heroImage}')"` : '';

  pages['index.html'] = layout({
    file: 'index.html',
    title: 'Home',
    desc: `${SITE} (${SHORT}): neighbours${PLACE ? ` in ${PLACE}` : ''} working together for a clean, vibrant and safe community${FOUNDED ? ` since ${FOUNDED}` : ''}.`,
    hero: `    <section class="hero"${heroStyle}>
      <div class="container">
        <div class="hero-inner">
          <span class="eyebrow">${[PLACE, FOUNDED ? `Since ${FOUNDED}` : ''].filter(Boolean).join(' · ')}</span>
          <h1>${esc(cfg.headline || `Good neighbours. A safer, cleaner ${cfg.area || cfg.name}.`)}</h1>
          <p class="lead">The ${SITE} brings residents together through sports, community service, social gatherings and a voice with the authorities.</p>
          <div class="btn-row">
            <a class="btn btn-primary" href="membership.html">Become a member</a>
            ${hall ? `<a class="btn btn-outline" href="balai-raya.html">Hire ${HALL}</a>` : '<a class="btn btn-outline" href="contact.html">Contact us</a>'}
          </div>
        </div>
      </div>
    </section>
    <section class="facts" aria-label="At a glance">
      <div class="container">
        <ul>
          ${facts.map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>`,
    body: `    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">What we do</span>
          <h2>Looking after the people and places of ${AREA}</h2>
          <p>${SHORT} is run by resident volunteers. Here is how we serve the community.</p>
        </div>
        <div class="grid grid-4">
          ${cards.join('\n          ')}
        </div>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container${has(cfg.committeePhoto) ? ' split' : ''}">
        ${has(cfg.committeePhoto) ? `<figure class="photo">
          ${img(cfg.committeePhoto, { lazy: true })}
          <figcaption>Your ${SHORT} committee${term ? ` for${term}` : ''}.</figcaption>
        </figure>` : ''}
        <div>
          <span class="eyebrow">Our community</span>
          <h2>Run by neighbours, for neighbours</h2>
          <p>Our committee is elected by registered members in line with the ${SHORT} Constitution. Membership is open to every resident, and the committee's success depends on your participation.</p>
          <ul class="ticks">
            <li>Elected representation of ${AREA} residents</li>
            <li>Better community health, safety and wellbeing</li>
            <li>A preferred place to live${TOWN ? ` in ${TOWN}` : ''}</li>
          </ul>
          <div class="btn-row">
            <a class="btn btn-ghost" href="committee.html">Meet the committee</a>
            <a class="btn btn-ghost" href="about.html">About ${SHORT}</a>
          </div>
        </div>
      </div>
    </section>
${homeNews.length ? `
    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">News</span>
          <h2>Latest from the community</h2>
          ${sampleNote}
        </div>
        <div class="grid grid-3">
          ${homeNews.map((n) => `<article class="card news-card">
            ${has(n.image) ? img(n.image, { lazy: true, style: n.crop ? CROP : '' }) : ''}
            <div class="news-body">
              ${newsMeta(n)}
              <h3>${esc(n.title)}</h3>
              <p>${esc(n.summary || n.text)}</p>
              <p class="card-link">${n.homeLink ? `<a href="${n.link === 'committee.html' ? n.link : `news.html#${n.id}`}">${esc(n.homeLink)}</a>` : more(`news.html#${n.id}`, esc(n.about || n.title))}</p>
            </div>
          </article>`).join('\n          ')}
        </div>
      </div>
    </section>
` : ''}
    <section class="section section--green">
      <div class="container cta-band">
        <h2>Be part of your community</h2>
        <p>When you become a member you stand with us in making ${AREA} a better place for every resident, and you help choose the committee that serves you.</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="membership.html">How to join</a>
          <a class="btn btn-outline" href="contact.html">Contact us</a>
        </div>
      </div>
    </section>`,
  });

  /* ABOUT */
  const about = cfg.about && cfg.about.length ? cfg.about : [`The ${cfg.name} brings together the residents of ${cfg.area || 'our neighbourhood'}.`];
  const vm = (label, block) => (block && block.text ? `<div class="vm">
            <span class="eyebrow">Our ${label}</span>
            <h2>${esc(block.title || `Our ${label.toLowerCase()}`)}</h2>
            <p>${esc(block.text)}</p>
          </div>` : '');
  const visionMission = [vm('Vision', cfg.vision), vm('Mission', cfg.mission)].filter(Boolean);
  const objectives = cfg.objectives && cfg.objectives.length ? cfg.objectives : ['We promote unity, safety, health and environmental care through community activities.'];

  pages['about.html'] = layout({
    file: 'about.html',
    title: 'About Us',
    desc: `About the ${SITE}: our background${FOUNDED ? ` since ${FOUNDED}` : ''}, vision, mission and objectives for the ${AREA} community${TOWN ? ` in ${TOWN}` : ''}.`,
    hero: pageHero('About Us', 'Our story, our vision and what we stand for.'),
    body: `    <section class="section">
      <div class="container${has(cfg.logo) ? ' split split--top' : ''}">
        <div>
          <span class="eyebrow">Background</span>
          <h2>Serving ${AREA}${cfg.years ? ` for over ${esc(cfg.years)} years` : ''}</h2>
          ${about.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
          ${cfg.ros ? `<p class="form-note">ROS Registration No.: ${esc(cfg.ros)}</p>` : ''}
        </div>
        ${has(cfg.logo) ? `<figure class="photo">
          ${img(cfg.logo, { alt: esc(cfg.logoAlt || `${cfg.name} logo`), style: 'padding:1.5rem;background:#fff' })}
          <figcaption${cfg.logoCaptionLang === 'ms' ? ' lang="ms"' : ''}>${esc(cfg.logoCaption || cfg.name)}</figcaption>
        </figure>` : ''}
      </div>
    </section>
${visionMission.length ? `
    <section class="section section--alt">
      <div class="container">
        <div class="grid grid-2">
          ${visionMission.join('\n          ')}
        </div>
      </div>
    </section>
` : ''}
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
            <p>The committee is elected in accordance with the ${SHORT} Constitution by registered members, who are residents of ${AREA}. Membership is open to all residents.</p>
            <p>The committee's success depends on your participation. We encourage everyone to be a member and an integral part of the community. By becoming a member and taking part in our mission, you become a leader and a vital member of this community.</p>
          </article>
          <article class="card">
            <div class="icon">${icons.shield}</div>
            <h3>Social good, safety &amp; community health</h3>
            ${objectives.map((p) => `<p>${esc(p)}</p>`).join('\n            ')}
          </article>
        </div>
        <div class="callout" style="margin-top:2rem">
          <strong>Our Constitution:</strong> ${ph(`upload the ${SHORT} Constitution as a PDF and link it here`)}
        </div>
      </div>
    </section>

    <section class="section section--green">
      <div class="container cta-band">
        <h2>Join us in making ${AREA} better</h2>
        <div class="btn-row">
          <a class="btn btn-primary" href="membership.html">Become a member</a>
          <a class="btn btn-outline" href="committee.html">Meet the committee</a>
        </div>
      </div>
    </section>`,
  });

  /* COMMITTEE */
  const person = (role, name, lead) => `<article class="card person${lead ? ' person--lead' : ''}">
            <div class="avatar" aria-hidden="true">${esc(initials(name))}</div>
            <p class="role">${esc(role)}</p>
            <h3>${esc(name)}</h3>
          </article>`;
  const group = (eyebrow, heading, cardsHtml, cols, first) => (cardsHtml.length ? `        <div class="section-head"${first ? '' : ' style="margin-top:3.5rem"'}><span class="eyebrow">${eyebrow}</span><h2>${heading}</h2></div>
        <div class="grid grid-${cols}">
          ${cardsHtml.join('\n          ')}
        </div>
` : '');

  pages['committee.html'] = layout({
    file: 'committee.html',
    title: `Committee${term}`,
    desc: `Meet the ${SITE} committee${term ? ` for${term}` : ''}: Chairman, Vice Chairman, Secretary, Treasurer and committee members.`,
    hero: pageHero(`Committee${term}`, `Resident volunteers, elected by members to serve ${AREA}.`, 'Committee'),
    body: `    <section class="section">
      <div class="container">
        ${has(cfg.committeePhoto) ? `<figure class="photo" style="margin-bottom:3rem">
          ${img(cfg.committeePhoto)}
          <figcaption>The ${SHORT} committee${term}.</figcaption>
        </figure>` : ''}

${group('Office bearers', 'Chairman &amp; officers', (cfg.officers || []).map(([r, n], i) => person(r, n, i === 0)), 3, true)}
${group('Committee members', 'Members', (cfg.members || []).map((n) => person('Committee Member', n)), 4)}
${group('Appointed', 'Appointed member', (cfg.appointed || []).map((n) => person('Appointed Member', n)), 4)}
        <div class="callout" style="margin-top:3rem">
          <strong>Want to reach the committee?</strong> Visit the <a href="contact.html">contact page</a>${hall ? ` or ask at the ${HALL}` : ''}.
        </div>
      </div>
    </section>`,
  });

  /* HALL */
  if (hall) {
    pages['balai-raya.html'] = layout({
      file: 'balai-raya.html',
      title: HALL,
      desc: `${HALL}, the ${SHORT} community centre: activities for residents, and hall hire for parties and small functions.`,
      hero: pageHero(HALL, `The heart of our community: classes, gatherings and celebrations in ${AREA}.`),
      body: `    <section class="section">
      <div class="container split">
        <div>
          <span class="eyebrow">Our community centre</span>
          <h2>A hall that belongs to the community</h2>
          <p>${esc(hall.text || `The ${hall.name} is where we run our activities, hold meetings and welcome residents.`)}</p>
          <p class="form-note"><strong>Address:</strong> ${ADDRESS.join(', ')}.</p>
        </div>
        <div class="photo" style="padding:0">
          ${has(hall.photo) ? img(hall.photo, { alt: `The ${HALL}` }) : `<div class="ph-photo" role="img" aria-label="Photo of ${HALL} to be added">
            ${ph(`Add a photo of the ${HALL} (outside and inside)`)}
          </div>`}
        </div>
      </div>
    </section>

    <section class="section section--alt" id="activities">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Activities</span>
          <h2>What happens at ${HALL}</h2>
          <p>Everyone is welcome to join. Please contact the committee for current timetables and fees.</p>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Weekly activities table (scrolls sideways on small screens)">
          <table>
            <caption class="sr-only">Weekly activities at ${HALL}</caption>
            <thead><tr><th scope="col">Activity</th><th scope="col">Day &amp; time</th><th scope="col">Who can join</th><th scope="col">Fee</th></tr></thead>
            <tbody>
              ${(activities.length ? activities.map(esc) : [ph('activity')]).map((a) => `<tr><th scope="row">${a}</th><td>${ph('day / time')}</td><td>${ph('age group')}</td><td>${ph('fee')}</td></tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section" id="hire">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Hall hire</span>
          <h2>Book the ${HALL} for your event</h2>
          <p>${esc(hall.hireText || 'The hall can be hired for private functions.')}</p>
        </div>
        <div class="grid grid-2">
          <div class="card">
            <h3>Hire rates</h3>
            <div class="table-wrap" style="box-shadow:none;border:1px solid var(--line)">
              <table style="min-width:0">
                <caption class="sr-only">${HALL} hire rates</caption>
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
  }

  /* MEMBERSHIP */
  pages['membership.html'] = layout({
    file: 'membership.html',
    title: 'Become a Member',
    desc: `Become a member of the ${SITE}. Membership is open to all residents of ${AREA}${TOWN ? `, ${TOWN}` : ''}. Find out how to join.`,
    hero: pageHero('Join Us', `Membership is open to all residents of ${AREA}.`, 'Join Us'),
    body: `    <section class="section">
      <div class="container split split--top">
        <div>
          <span class="eyebrow">Why join</span>
          <h2>Stand with us for a better neighbourhood</h2>
          <p>Residents who choose to become members stand with us in our effort to make this neighbourhood a better place for every resident. Being a member and taking part in our mission makes you a leader and a vital member of this community.</p>
          <ul class="ticks">
            <li>Take part in electing the committee that represents ${AREA}</li>
            <li>Support activities for youths, families and senior citizens</li>
            <li>Help us speak up on safety, roads, cleanliness and development</li>
            <li>Meet your neighbours and build community spirit</li>
          </ul>
          <p class="form-note">${ph(`Add any other member benefits${hall ? `, e.g. discounted ${HALL} hire, if applicable` : ''}`)}</p>
        </div>
        <div class="card">
          <h3>Membership details</h3>
          <div class="table-wrap" style="box-shadow:none;border:1px solid var(--line)">
            <table style="min-width:0">
              <caption class="sr-only">Membership details</caption>
              <tbody>
                <tr><th scope="row">Who can join</th><td>All residents of ${AREA}</td></tr>
                <tr><th scope="row">Annual fee</th><td>${orPh(cfg.fee, 'RM ___ per year')}</td></tr>
                <tr><th scope="row">Entrance fee</th><td>${ph('RM ___ / none')}</td></tr>
                <tr><th scope="row">Membership year</th><td>${ph('January – December?')}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="btn-row">${form
    ? `<a class="btn btn-primary" href="${form}" download>Download membership form (PDF)</a>`
    : '<button class="btn btn-primary btn-disabled" type="button" aria-disabled="true" aria-describedby="form-pdf-note">Membership form (PDF) – not available yet</button>'}</div>
          <p class="form-note" id="form-pdf-note" style="margin-top:.8rem">${form ? '' : ph('Upload the membership form PDF, then set membershipForm in site.json')}</p>
        </div>
      </div>
    </section>

    <section class="section section--alt">
      <div class="container">
        <div class="section-head"><span class="eyebrow">How to join</span><h2>Four simple steps</h2></div>
        <ol class="steps" style="max-width:46rem">
          <li><strong>Get the form</strong>Download the membership form above, or collect one from ${hall ? `the ${HALL}` : 'a committee member'}.</li>
          <li><strong>Fill it in</strong>Complete your household details clearly. ${ph('documents needed, e.g. IC copy / proof of address')}</li>
          <li><strong>Submit &amp; pay</strong>Hand it to a committee member with the fee. ${ph('where / how to pay')}</li>
          <li><strong>Welcome!</strong>The committee will confirm your membership. ${ph('how members are informed')}</li>
        </ol>
        <p style="margin-top:2rem">Questions? <a href="contact.html">Contact the committee</a>.</p>
      </div>
    </section>`,
  });

  /* NEWS */
  const event = (day, mon, title, detail) => `<div class="event">
              <div class="event-date"><strong>${day}</strong><span>${mon}</span></div>
              <div><h3>${title}</h3><p>${detail}</p></div>
            </div>`;
  pages['news.html'] = layout({
    file: 'news.html',
    title: 'News &amp; Events',
    desc: `News, announcements and upcoming events from the ${SITE} (${SHORT})${PLACE ? ` in ${PLACE}` : ''}.`,
    hero: pageHero('News &amp; Events', 'Announcements, community stories and what is coming up.'),
    body: `    <section class="section">
      <div class="container">
        ${cfg.sampleNews ? `<div class="callout" style="margin-bottom:2.5rem"><strong>Sample content:</strong> the stories below show how news will look. ${ph('Replace with real posts and dates; add new items at the top')}</div>` : ''}

        <div class="split split--top">
          <div>
            <div class="section-head"><span class="eyebrow">Latest news</span><h2>Announcements &amp; stories</h2></div>

            ${news.length ? news.map((n, i) => `<article class="card news-card" id="${n.id}"${i < news.length - 1 ? ' style="margin-bottom:1.6rem"' : ''}>
              ${has(n.image) ? img(n.image, { lazy: i > 0, style: n.crop ? CROP : '' }) : ''}
              <div class="news-body">
                ${newsMeta(n)}
                <h3>${esc(n.title)}</h3>
                <p>${esc(n.text || n.summary)}${n.todo ? ` ${ph(esc(n.todo))}` : ''}</p>${n.pageLink && n.link === 'committee.html' ? `\n                <p class="card-link"><a href="committee.html">${esc(n.pageLink)}</a></p>` : ''}
              </div>
            </article>`).join('\n\n            ') : '<p>No news yet. Please check back soon.</p>'}
          </div>

          <aside id="events" aria-label="Upcoming events">
            <div class="section-head"><span class="eyebrow">Upcoming</span><h2>Events</h2></div>
            ${event(ph('dd'), ph('mon'), 'Annual General Meeting', `${ph('time')}${hall ? ` · ${HALL}` : ''}`)}
            ${event(ph('dd'), ph('mon'), ph('Community event'), `${ph('time')} · ${ph('venue')}`)}
            ${event(ph('dd'), ph('mon'), ph('Gotong-royong / clean-up'), `${ph('time')} · ${ph('meeting point')}`)}
            <p class="form-note">Want to be told about events? ${ph('add WhatsApp group / Facebook page link')}</p>
          </aside>
        </div>
      </div>
    </section>`,
  });

  /* GALLERY */
  pages['gallery.html'] = layout({
    file: 'gallery.html',
    title: 'Photo Gallery',
    desc: `Photos from the ${SITE}: community activities, events and our committee.`,
    hero: pageHero('Gallery', 'Moments from our community. Select a photo to enlarge it.'),
    body: `    <section class="section">
      <div class="container">
        <div class="gallery">
          ${photos.map((p, i) => `<figure><a class="gallery-link" href="images/${p.file}" aria-label="View larger photo: ${altOf(p.file)}">${img(p.file, { lazy: i > 1 })}</a><figcaption>${esc(p.caption || '')}</figcaption></figure>`).join('\n          ')}
        </div>
        <p class="form-note" style="margin-top:1.5rem">${photos.length ? ph('Add more photos of activities and community events') : ph('Add photos of activities and community events')}</p>
      </div>
    </section>`,
  });

  /* USEFUL CONTACTS */
  const row = (service, contact, notes = '') => `<tr><th scope="row">${service}</th><td>${contact}</td><td>${notes}</td></tr>`;
  pages['useful-contacts.html'] = layout({
    file: 'useful-contacts.html',
    title: 'Useful Contacts',
    desc: `Useful and emergency contact numbers for residents of ${AREA}${TOWN ? `, ${TOWN}` : ''}: police, fire, ambulance, local council and utilities.`,
    hero: pageHero('Useful Contacts', `Emergency numbers and local services for ${AREA} residents.`, 'Useful Contacts'),
    body: `    <section class="section">
      <div class="container">
        <div class="callout" style="margin-bottom:2rem"><strong>In an emergency</strong> call <strong>999</strong> (police and ambulance) or <strong>994</strong> (fire and rescue / Bomba).</div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Useful contact numbers table (scrolls sideways on small screens)">
          <table>
            <caption class="sr-only">Useful contact numbers</caption>
            <thead><tr><th scope="col">Service</th><th scope="col">Contact</th><th scope="col">Notes</th></tr></thead>
            <tbody>
              ${[
    row('Police / Ambulance (national emergency)', '999', '24 hours'),
    row('Fire &amp; Rescue (Bomba)', '994', '24 hours'),
    row('Nearest police station', ph('name &amp; number')),
    row(esc(cfg.council || 'Local council'), ph('hotline'), 'Rubbish, drains, roads, street lights'),
    row('Tenaga Nasional (electricity faults)', ph('number')),
    row(esc(cfg.water || 'Water supplier'), ph('name &amp; number')),
    row('Nearest clinic / hospital', ph('name &amp; number')),
    row('Local councillor / ADUN / MP office', ph('name &amp; number')),
    row(`${SHORT} committee`, orPh(cfg.phone, 'number'), 'See <a href="contact.html">Contact</a>'),
  ].join('\n              ')}
            </tbody>
          </table>
        </div>
        <p class="form-note" style="margin-top:1rem">${ph('Please verify and fill in each number before launch')}</p>
      </div>
    </section>`,
  });

  /* CONTACT */
  const mapQ = encodeURIComponent((cfg.address || []).join(', '));
  const contact = (icon, label, value) => `<li><span class="icon">${icon}</span><div><strong>${label}</strong>${value}</div></li>`;
  pages['contact.html'] = layout({
    file: 'contact.html',
    title: 'Contact Us',
    desc: `Contact the ${SITE}: address at ${ADDRESS.join(', ')}.`,
    hero: pageHero('Contact Us', 'Questions, ideas or something to report? We would love to hear from you.', 'Contact'),
    body: `    <section class="section">
      <div class="container split split--top">
        <div>
          <span class="eyebrow">Get in touch</span>
          <h2>Visit or contact the committee</h2>
          <ul class="contact-list">
            ${contact(icons.pin, 'Address', ADDRESS.join('<br>'))}
            ${contact(icons.phone, 'Phone / WhatsApp', orPh(cfg.phone, 'phone number'))}
            ${contact(icons.mail, 'Email', orPh(cfg.email, 'email address'))}
            ${contact(icons.clock, 'Office / hall hours', orPh(cfg.hours, 'days and hours'))}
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
                ${hall ? `<option>${HALL} booking</option>` : ''}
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
        <div class="section-head"><span class="eyebrow">Find us</span><h2>${hall ? `${HALL}, ${AREA}` : AREA}</h2></div>
        <iframe class="map" title="Map showing ${hall ? `${HALL} ${AREA}` : AREA}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
          src="https://maps.google.com/maps?q=${mapQ}&amp;output=embed"></iframe>
        <p style="margin-top:1rem"><a href="https://www.google.com/maps/search/?api=1&amp;query=${mapQ}" target="_blank" rel="noopener">Open in Google Maps (new tab)</a> ${ph('check the pin is in the right place')}</p>
      </div>
    </section>`,
  });

  fs.mkdirSync(outDir, { recursive: true });
  for (const [file, html] of Object.entries(pages)) fs.writeFileSync(path.join(outDir, file), html, 'utf8');
  for (const dir of ['css', 'js']) fs.cpSync(path.join(TEMPLATE, dir), path.join(outDir, dir), { recursive: true });
  if (fs.existsSync(srcImages)) fs.cpSync(srcImages, path.join(outDir, 'images'), { recursive: true });
  return Object.keys(pages).length;
}

/* Build every site. A broken one is reported and skipped, so it cannot block the others. */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
let failed = 0;
let primarySeen = false;
for (const slug of fs.readdirSync(SITES).sort()) {
  try {
    if (slug === 'create') throw new Error('"create" is reserved for the form page');
    if (!SLUG.test(slug)) throw new Error('folder name must be lower-case letters, numbers and hyphens');
    const cfg = JSON.parse(fs.readFileSync(path.join(SITES, slug, 'site.json'), 'utf8'));
    if (!cfg.name) throw new Error('"name" is missing');
    const primary = cfg.primary === true && !primarySeen;
    if (primary) primarySeen = true;
    const count = buildSite(slug, cfg, primary ? DIST : path.join(DIST, slug));
    console.log(`built ${slug}: ${count} pages${primary ? ' (at the root)' : ''}`);
  } catch (err) {
    failed++;
    console.error(`FAILED ${slug}: ${err.message}`);
  }
}
/* The "create your website" page. */
const settings = JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'settings.json'), 'utf8'));
const endpoint = /^https:\/\/script\.google\.com\/[\w\/.-]+\/exec$/.test(settings.formEndpoint || '') ? settings.formEndpoint : '';
const createDir = path.join(DIST, 'create');
fs.cpSync(path.join(TEMPLATE, 'create'), createDir, { recursive: true });
fs.writeFileSync(path.join(createDir, 'index.html'), fs.readFileSync(path.join(createDir, 'index.html'), 'utf8').replace('{{ENDPOINT}}', endpoint), 'utf8');
for (const file of ['css/style.css', 'js/theme.js']) fs.cpSync(path.join(TEMPLATE, file), path.join(createDir, path.basename(file)));
console.log(`built the create page${endpoint ? '' : ' (not connected: set formEndpoint in template/settings.json)'}`);
if (failed) process.exitCode = 1;
