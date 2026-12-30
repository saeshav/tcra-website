/**
 * Residents association websites: Google Form -> GitHub -> GitHub Pages.
 *
 * Paste this into Extensions > Apps Script of a new Google Sheet (see README).
 * Script properties needed:
 *   GITHUB_REPO   e.g. yourname/tcra-website
 *   GITHUB_TOKEN  fine-grained token for that one repository, "Contents: read and write"
 *
 * Nothing is published until you select a response row and choose
 * Websites > Publish selected row.
 */

// Question titles. The sheet columns are matched by these exact words.
var Q = {
  name: 'Association name',
  short: 'Short name (e.g. TCRA)',
  area: 'Neighbourhood (e.g. Taman Cuepacs)',
  town: 'Town',
  state: 'State',
  postcode: 'Postcode',
  founded: 'Year established',
  ros: 'ROS registration number',
  address: 'Address (one line per row)',
  phone: 'Public phone number',
  email: 'Public email address',
  about: 'About your association',
  vision: 'Vision',
  mission: 'Mission',
  activities: 'Activities (one per line)',
  hall: 'Community hall name (leave empty if none)',
  committee: 'Committee (one per line, e.g. Chairman: Ali bin Abu)',
  news: 'News (one per line: Title | What happened)',
  consent: 'Permission to publish',
  colour: 'Theme colour',
  accent: 'Accent colour',
  style: 'Style',
  logo: 'Logo',
  committeePhoto: 'Committee photo',
  photos: 'Gallery photos'
};
var REQUIRED = ['name', 'area', 'town', 'state', 'address', 'committee'];
var LONG = ['address', 'about', 'vision', 'mission', 'activities', 'committee', 'news'];
var STATUS = 'Publish status';
var SLUG_COL = 'Web address (optional)';
var MAX_PHOTOS = 8;
var MAX_BYTES = 5 * 1024 * 1024;
var EDIT_COL = 'Edit of website';
var REMOVE_COL = 'Remove photos';
var CODE_SHEET = 'Edit codes';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Websites')
    .addItem('Create the form (first time only)', 'createForm')
    .addItem('Publish selected row', 'publishSelected')
    .addToUi();
}

function createForm() {
  var form = FormApp.create('Residents association website');
  form.setDescription('Everything you enter here (except this form\'s own sign-in details) will appear on a public website. Do not include IC numbers, house numbers of individuals or other private information.');
  ['name', 'short', 'area', 'town', 'state', 'postcode', 'founded', 'ros', 'address', 'phone', 'email', 'about', 'vision', 'mission', 'activities', 'hall', 'committee', 'news'].forEach(function (key) {
    var item = LONG.indexOf(key) >= 0 ? form.addParagraphTextItem() : form.addTextItem();
    item.setTitle(Q[key]).setRequired(REQUIRED.indexOf(key) >= 0);
  });
  var consent = form.addCheckboxItem();
  consent.setTitle(Q.consent)
    .setChoices([consent.createChoice('The committee members and people in the photos agree to these details and photos being published online')])
    .setRequired(true);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, SpreadsheetApp.getActive().getId());
  SpreadsheetApp.getUi().alert('Form created.\n\nNow open it and add three "File upload" questions by hand, titled exactly:\n  ' +
    Q.logo + '\n  ' + Q.committeePhoto + '\n  ' + Q.photos + '\n\n' + form.getEditUrl());
}

/* ---------- Turning a row into a site ---------- */

function lines(text) {
  return String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function slugify(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-+|-+$/g, '');
}

function buildConfig(row) {
  var get = function (key) { return String(row[Q[key]] || '').trim(); };
  REQUIRED.forEach(function (key) {
    if (!get(key)) throw new Error('"' + Q[key] + '" is empty');
  });
  if (!get('consent')) throw new Error('Permission to publish was not given');

  var officers = [], members = [];
  lines(get('committee')).forEach(function (line) {
    var at = line.indexOf(':');
    if (at < 0) { members.push(line); return; }
    var role = line.slice(0, at).trim(), name = line.slice(at + 1).trim();
    if (!name) return;
    if (/^(committee )?member$/i.test(role)) members.push(name); else officers.push([role, name]);
  });

  var cfg = {
    source: 'form',
    draft: true,
    name: get('name'),
    short: get('short') || get('name'),
    brand: [get('area'), 'Residents Association'],
    area: get('area'),
    town: get('town'),
    state: get('state'),
    postcode: get('postcode'),
    founded: get('founded'),
    ros: get('ros'),
    address: lines(get('address')),
    phone: get('phone'),
    email: get('email'),
    about: lines(get('about')),
    activities: lines(get('activities')),
    officers: officers,
    members: members,
    news: lines(get('news')).map(function (line, i) {
      var parts = line.split('|');
      return { id: 'news-' + (i + 1), tag: 'News', title: parts[0].trim(), text: parts.slice(1).join('|').trim() || parts[0].trim() };
    }),
    photos: []
  };
  var hexColour = /^#[0-9a-f]{6}$/i;
  if (hexColour.test(get('colour'))) {
    cfg.theme = { colour: get('colour'), accent: hexColour.test(get('accent')) ? get('accent') : '', style: get('style') };
  }
  if (get('vision')) cfg.vision = { text: get('vision') };
  if (get('mission')) cfg.mission = { text: get('mission') };
  if (get('hall')) cfg.hall = { name: get('hall') };
  return cfg;
}

/* ---------- Photos ---------- */

// Removes hidden camera data (including GPS location) before a photo goes online.
// The rotation flag is kept, so portrait photos do not turn sideways.
function cleanImage(bytes) {
  var b = bytes.map(function (x) { return x & 0xff; });
  var signed = function (list) { return list.map(function (x) { return x > 127 ? x - 256 : x; }); };
  var u16 = function (i) { return (b[i] << 8) | b[i + 1]; };
  var u32 = function (i) { return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0; };
  var out, i;

  if (b[0] === 0x89 && b[1] === 0x50) { // PNG
    out = b.slice(0, 8);
    for (i = 8; i + 12 <= b.length;) {
      var len = u32(i);
      var type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      if (['eXIf', 'tEXt', 'zTXt', 'iTXt'].indexOf(type) < 0) out = out.concat(b.slice(i, i + 12 + len));
      i += 12 + len;
    }
    return { ext: 'png', bytes: signed(out) };
  }
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Photos must be JPG or PNG');

  var orientation = 1, kept = [];
  for (i = 2; i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda;) {
    var marker = b[i + 1], size = u16(i + 2);
    if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78) { // "Ex"if
      var tiff = i + 10, little = b[tiff] === 0x49;
      var r16 = function (p) { return little ? b[p] | (b[p + 1] << 8) : u16(p); };
      var r32 = function (p) { return little ? (r16(p) | (r16(p + 2) << 16)) >>> 0 : u32(p); };
      var ifd = tiff + r32(tiff + 4);
      for (var e = 0, n = r16(ifd); e < n; e++) {
        var at = ifd + 2 + e * 12;
        if (r16(at) === 0x0112) orientation = r16(at + 8);
      }
    }
    // Drop APP1 (EXIF/XMP), APP13 (IPTC) and comments; keep everything else.
    if (marker !== 0xe1 && marker !== 0xed && marker !== 0xfe) kept = kept.concat(b.slice(i, i + 2 + size));
    i += 2 + size;
  }
  out = [0xff, 0xd8];
  if (orientation > 1 && orientation <= 8) {
    out = out.concat([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1,
      0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
  }
  return { ext: 'jpg', bytes: signed(out.concat(kept, b.slice(i))) };
}

function readUploads(cell, limit) {
  var ids = String(cell || '').split(',').map(function (s) {
    var m = s.match(/[-\w]{25,}/);
    return m && m[0];
  }).filter(Boolean).slice(0, limit);
  if (!ids.length && String(cell || '').trim()) throw new Error('Could not read an uploaded photo link: ' + cell);
  return ids.map(function (id) {
    var file = DriveApp.getFileById(id);
    if (file.getSize() > MAX_BYTES) throw new Error(file.getName() + ' is larger than 5 MB');
    return cleanImage(file.getBlob().getBytes());
  });
}

/* ---------- GitHub ---------- */

function github(method, path, body) {
  var props = PropertiesService.getScriptProperties();
  var repo = props.getProperty('GITHUB_REPO'), token = props.getProperty('GITHUB_TOKEN');
  if (!repo || !token) throw new Error('Set GITHUB_REPO and GITHUB_TOKEN in Project Settings > Script properties');
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + path, {
    method: method,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    contentType: 'application/json',
    payload: body ? JSON.stringify(body) : undefined,
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code === 404 && method === 'get') return null;
  if (code >= 300) throw new Error('GitHub said ' + code + ': ' + res.getContentText().slice(0, 200));
  return JSON.parse(res.getContentText());
}

function readSite(slug) {
  var file = github('get', '/contents/sites/' + slug + '/site.json?ref=main');
  return file && JSON.parse(Utilities.newBlob(Utilities.base64Decode(file.content.replace(/\s/g, ''))).getDataAsString());
}

/* ---------- Editing a published site ---------- */

// Each site has its own code, kept in a tab only you can see.
function findCode(slug) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(CODE_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return '';
  var found = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getDisplayValues().filter(function (r) { return r[0] === slug; })[0];
  return found ? found[2] : '';
}

function issueCode(slug, name) {
  var code = findCode(slug);
  if (code) return code;
  var book = SpreadsheetApp.getActive();
  var sheet = book.getSheetByName(CODE_SHEET);
  if (!sheet) {
    var current = book.getActiveSheet();
    sheet = book.insertSheet(CODE_SHEET);
    sheet.appendRow(['Web address', 'Association', 'Edit code']);
    book.setActiveSheet(current);
  }
  code = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  sheet.appendRow([asText(slug), asText(name), asText(code)]);
  return code;
}

// The reverse of buildConfig: what the form shows when a committee edits its site.
function toFields(cfg) {
  var join = function (list) { return (list || []).join('\n'); };
  var theme = cfg.theme || {};
  return {
    name: cfg.name, short: cfg.short === cfg.name ? '' : cfg.short, area: cfg.area, town: cfg.town, state: cfg.state,
    postcode: cfg.postcode, founded: cfg.founded, ros: cfg.ros, address: join(cfg.address), phone: cfg.phone, email: cfg.email,
    about: join(cfg.about), vision: cfg.vision ? cfg.vision.text : '', mission: cfg.mission ? cfg.mission.text : '',
    activities: join(cfg.activities), hall: cfg.hall ? cfg.hall.name : '',
    committee: join((cfg.officers || []).map(function (o) { return o[0] + ': ' + o[1]; })
      .concat((cfg.members || []).map(function (m) { return 'Member: ' + m; }))),
    news: join((cfg.news || []).map(function (n) { return n.text && n.text !== n.title ? n.title + ' | ' + n.text : n.title; })),
    colour: theme.colour || '', accent: theme.accent || '', style: theme.style || ''
  };
}

function galleryOf(cfg) {
  return (cfg.photos || []).filter(function (p) { return p.file !== cfg.committeePhoto; });
}

// New details replace old ones. Photos stay unless replaced or removed, and anything
// you added to site.json by hand (which the form does not ask about) is kept.
function mergeEdit(old, cfg, removed) {
  var gone = function (key) { return removed.indexOf(key) >= 0; };
  var logo = cfg.logo || (gone('logo') ? '' : old.logo);
  var committee = cfg.committeePhoto || (gone('committeePhoto') ? '' : old.committeePhoto);
  var gallery = galleryOf(cfg);
  if (!gallery.length && !gone('photos')) gallery = galleryOf(old);

  var out = {};
  Object.keys(old).forEach(function (k) { out[k] = old[k]; });
  ['theme', 'vision', 'mission', 'hall', 'logo', 'committeePhoto', 'heroImage'].forEach(function (k) { delete out[k]; });
  Object.keys(cfg).forEach(function (k) { out[k] = cfg[k]; });

  var extend = function (a, b) {
    var x = {};
    [a || {}, b].forEach(function (o) { Object.keys(o).forEach(function (k) { x[k] = o[k]; }); });
    return x;
  };
  if (cfg.vision) out.vision = extend(old.vision, cfg.vision);
  if (cfg.mission) out.mission = extend(old.mission, cfg.mission);
  if (cfg.hall && old.hall && old.hall.name === cfg.hall.name) out.hall = extend(old.hall, cfg.hall);
  out.news = cfg.news.map(function (n) {
    var before = (old.news || []).filter(function (o) { return o.title === n.title; })[0];
    return before ? extend(before, { text: n.text }) : n;
  });

  if (logo) out.logo = logo;
  if (committee) out.committeePhoto = committee;
  out.photos = (committee ? [{ file: committee, caption: 'Our committee' }] : []).concat(gallery);
  if (gallery.length) out.heroImage = gallery[0].file;
  return out;
}

// One commit containing the site's data and photos. Old photos that are no longer used are removed.
function commitSite(slug, cfg, images, isEdit) {
  var head = github('get', '/git/ref/heads/main').object.sha;
  var baseTree = github('get', '/git/commits/' + head).tree.sha;
  var folder = 'sites/' + slug + '/';

  var old = readSite(slug);
  if (old && (old.source !== 'form' || (!isEdit && old.name !== cfg.name))) {
    throw new Error('The web address "' + slug + '" already belongs to another site. Type a different one in "' + SLUG_COL + '".');
  }

  var tree = [{ path: folder + 'site.json', mode: '100644', type: 'blob', content: JSON.stringify(cfg, null, 2) + '\n' }];
  var keep = {};
  [cfg.logo, cfg.committeePhoto, cfg.heroImage, cfg.emblem, cfg.ogImage, cfg.hall && cfg.hall.photo]
    .concat((cfg.photos || []).map(function (p) { return p.file; }), (cfg.news || []).map(function (n) { return n.image; }))
    .forEach(function (name) { if (name) keep[name] = true; });
  images.forEach(function (img) {
    var blob = github('post', '/git/blobs', { content: Utilities.base64Encode(img.bytes), encoding: 'base64' });
    tree.push({ path: folder + 'images/' + img.name, mode: '100644', type: 'blob', sha: blob.sha });
  });
  (github('get', '/contents/' + folder + 'images?ref=main') || []).forEach(function (f) {
    if (!keep[f.name]) tree.push({ path: folder + 'images/' + f.name, mode: '100644', type: 'blob', sha: null });
  });

  var newTree = github('post', '/git/trees', { base_tree: baseTree, tree: tree });
  var commit = github('post', '/git/commits', { message: 'Publish website: ' + slug, tree: newTree.sha, parents: [head] });
  github('patch', '/git/refs/heads/main', { sha: commit.sha });
}

/* ---------- Menu action ---------- */

function column(sheet, headers, title) {
  var i = headers.indexOf(title);
  if (i < 0) {
    i = headers.length;
    headers.push(title);
    sheet.getRange(1, i + 1).setValue(title);
  }
  return i + 1;
}

function publishSelected() {
  var ui = SpreadsheetApp.getUi();
  var sheet = SpreadsheetApp.getActiveSheet();
  var r = sheet.getActiveRange().getRow();
  if (r < 2) { ui.alert('Click a response row first.'); return; }

  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  var slugCol = column(sheet, headers, SLUG_COL);
  var statusCol = column(sheet, headers, STATUS);
  var values = sheet.getRange(r, 1, 1, headers.length).getDisplayValues()[0];
  var row = {};
  headers.forEach(function (h, i) { row[h] = values[i]; });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var cfg = buildConfig(row);
    var editOf = slugify(row[EDIT_COL]);
    var slug = editOf || slugify(row[SLUG_COL] || cfg.area);
    if (!slug) throw new Error('Type a web address in "' + SLUG_COL + '" using letters and numbers');

    if (slug === 'create') throw new Error('"create" is reserved. Type a different web address.');
    var uploads = [Q.logo, Q.committeePhoto, Q.photos].map(function (h) { return String(row[h] || '').split(',').filter(function (s) { return s.trim(); }).length; });
    var old = readSite(slug);
    if (editOf && (!old || old.source !== 'form')) throw new Error('There is no website to edit at /' + slug + '/');
    var kind = editOf ? 'CHANGES to an existing website (photos not replaced are kept)' : (old ? 'This REPLACES the existing website at this address' : 'New website');
    var ok = ui.alert('Publish to the public internet?', kind + '\n' + cfg.name + '\nWeb address ending: /' + slug + '/\nNew photos: logo ' + uploads[0] + ', committee ' + uploads[1] + ', gallery ' + uploads[2] + '\n\nHave you checked the text and photos?', ui.ButtonSet.YES_NO);
    if (ok !== ui.Button.YES) return;

    var images = [];
    var add = function (name, img) { var file = name + '.' + img.ext; images.push({ name: file, bytes: img.bytes }); return file; };
    readUploads(row[Q.logo], 1).forEach(function (img) { cfg.logo = add('logo', img); });
    readUploads(row[Q.committeePhoto], 1).forEach(function (img) {
      cfg.committeePhoto = add('committee', img);
      cfg.photos.push({ file: cfg.committeePhoto, caption: 'Our committee' });
    });
    readUploads(row[Q.photos], MAX_PHOTOS).forEach(function (img, i) {
      var file = add('photo-' + (i + 1), img);
      cfg.photos.push({ file: file, caption: '' });
      if (i === 0) cfg.heroImage = file;
    });

    if (editOf) cfg = mergeEdit(old, cfg, String(row[REMOVE_COL] || '').split(','));
    commitSite(slug, cfg, images, !!editOf);
    var code = issueCode(slug, cfg.name);
    sheet.getRange(r, slugCol).setValue(slug);
    sheet.getRange(r, statusCol).setValue('Published ' + new Date().toLocaleString());
    ui.alert('Sent. The site will be live in a few minutes at the Pages address followed by /' + slug + '/\n\nEdit code for the committee: ' + code + '\n(also in the "' + CODE_SHEET + '" tab)');
  } catch (err) {
    sheet.getRange(r, statusCol).setValue('Failed: ' + err.message);
    ui.alert('Not published: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Submissions from the website's own form ----------
   Deploy > New deployment > Web app, execute as: Me, access: Anyone.
   Also needs the script property ACCESS_CODE (a word you give to each committee).
   Submissions only go into the sheet; publishing still needs your approval. */

var WEB_SHEET = 'Website submissions';
var WEB_LIMIT = 200;

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// Stored with a leading apostrophe so that nothing typed by a visitor can run as a sheet formula.
function asText(value) {
  var s = String(value == null ? '' : value).slice(0, 5000);
  return s ? "'" + s : '';
}

function uploadFolder() {
  var found = DriveApp.getFoldersByName('RA website uploads');
  return found.hasNext() ? found.next() : DriveApp.createFolder('RA website uploads');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var data = JSON.parse(e.postData.contents);
    var editing = data.action === 'load' || data.action === 'edit';
    var slug = '';
    if (editing) {
      slug = slugify(data.slug);
      var expected = slug && findCode(slug);
      if (!expected || String(data.editCode || '').trim() !== expected) return reply({ ok: false, error: 'That web address and edit code do not match.' });
      if (data.action === 'load') {
        var site = readSite(slug);
        if (!site || site.source !== 'form') return reply({ ok: false, error: 'This website cannot be edited here.' });
        return reply({ ok: true, fields: toFields(site), images: {
          logo: site.logo || '', committeePhoto: site.committeePhoto || '',
          photos: galleryOf(site).map(function (p) { return p.file; })
        } });
      }
    } else {
      var code = PropertiesService.getScriptProperties().getProperty('ACCESS_CODE');
      if (!code || String(data.code || '').trim() !== code) return reply({ ok: false, error: 'That access code is not right.' });
    }

    var row = {};
    Object.keys(Q).forEach(function (key) { row[Q[key]] = String((data.fields || {})[key] || '').slice(0, 5000); });
    buildConfig(row); // same checks as at publishing time

    var images = [];
    [['logo', 1], ['committeePhoto', 1], ['photos', MAX_PHOTOS]].forEach(function (spec) {
      ((data.files || {})[spec[0]] || []).slice(0, spec[1]).forEach(function (base64) {
        var bytes = Utilities.base64Decode(base64);
        if (bytes.length > MAX_BYTES) throw new Error('A photo is larger than 5 MB');
        images.push({ key: spec[0], img: cleanImage(bytes) });
      });
    });

    lock.waitLock(30000);
    var book = SpreadsheetApp.getActive();
    var sheet = book.getSheetByName(WEB_SHEET) || book.insertSheet(WEB_SHEET);
    var titles = ['Timestamp'].concat(Object.keys(Q).map(function (key) { return Q[key]; }), [SLUG_COL, STATUS, EDIT_COL, REMOVE_COL]);
    if (sheet.getLastRow() === 0) sheet.appendRow(titles);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    titles.forEach(function (title) { column(sheet, headers, title); }); // adds any column an older sheet lacks
    if (editing) {
      row[EDIT_COL] = slug;
      row[REMOVE_COL] = (data.remove || []).filter(function (k) { return ['logo', 'committeePhoto', 'photos'].indexOf(k) >= 0; }).join(',');
    }
    if (sheet.getLastRow() > WEB_LIMIT) throw new Error('The form is full. Please contact us.');

    var folder = uploadFolder();
    var links = {};
    images.forEach(function (item, i) {
      var type = item.img.ext === 'png' ? 'image/png' : 'image/jpeg';
      var file = folder.createFile(Utilities.newBlob(item.img.bytes, type, Date.now() + '-' + item.key + '-' + i + '.' + item.img.ext));
      (links[item.key] = links[item.key] || []).push(file.getUrl());
    });
    Object.keys(links).forEach(function (key) { row[Q[key]] = links[key].join(', '); });

    sheet.appendRow(headers.map(function (h) { return h === 'Timestamp' ? new Date() : asText(row[h]); }));
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
