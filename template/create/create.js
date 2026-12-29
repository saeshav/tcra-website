(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $('create');
  var status = $('status');
  var FIELDS = ['name', 'short', 'area', 'town', 'state', 'postcode', 'founded', 'ros', 'address', 'phone', 'email',
    'about', 'vision', 'mission', 'activities', 'hall', 'committee', 'news', 'colour', 'accent', 'style'];
  var files = { logo: [], committeePhoto: [], photos: [] };

  function say(message, isError) {
    status.textContent = message;
    status.className = 'form-status show' + (isError ? ' error' : '');
  }

  /* ---------- Preview ---------- */
  function update() {
    var preview = $('preview');
    var vars = THEME.variables($('colour').value, $('accent').value);
    Object.keys(vars).forEach(function (k) { preview.style.setProperty(k, vars[k]); });
    preview.dataset.style = $('style').value;
    var area = $('area').value.trim();
    $('p-area').textContent = area || 'Your neighbourhood';
    $('p-title').textContent = 'Good neighbours. A safer, cleaner ' + (area || 'neighbourhood') + '.';
    $('p-about').textContent = $('about').value.trim().slice(0, 140) || 'Sports, community service and a voice with the authorities.';

    var old = $('p-logo'), logo = files.logo[0], mark;
    if (logo) {
      mark = document.createElement('img');
      mark.alt = '';
      mark.src = logo.url;
    } else {
      mark = document.createElement('span');
      mark.className = 'badge';
      mark.textContent = (area || 'R A').split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
    }
    mark.id = 'p-logo';
    old.replaceWith(mark);
    $('p-hero').style.backgroundImage = files.photos[0] ? 'url("' + files.photos[0].url + '")' : '';

    Array.prototype.forEach.call(document.querySelectorAll('.swatch'), function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.colour === $('colour').value && b.dataset.accent === $('accent').value));
    });
  }

  THEME.PRESETS.forEach(function (p) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.dataset.colour = p[1];
    button.dataset.accent = p[2];
    var dot = document.createElement('i');
    dot.style.background = 'linear-gradient(135deg,' + p[1] + ' 60%,' + p[2] + ' 60%)';
    button.append(dot, p[0]);
    button.addEventListener('click', function () { $('colour').value = p[1]; $('accent').value = p[2]; update(); });
    $('swatches').append(button);
  });

  /* ---------- Photos: shrunk in the browser, which also removes camera and location data ---------- */
  function shrink(file, max, keepPng) {
    return new Promise(function (resolve, reject) {
      var source = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        var scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        var url = keepPng && file.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(source);
        resolve({ url: url, data: url.slice(url.indexOf(',') + 1) });
      };
      image.onerror = function () { URL.revokeObjectURL(source); reject(new Error(file.name + ' is not a photo this page can read. Use JPG or PNG.')); };
      image.src = source;
    });
  }

  function showThumbs() {
    $('thumbs').replaceChildren.apply($('thumbs'), files.committeePhoto.concat(files.photos).map(function (f) {
      var img = document.createElement('img');
      img.src = f.url;
      img.alt = 'Chosen photo';
      return img;
    }));
  }

  var working = Promise.resolve();
  [['logo', 600, 1, true], ['committeePhoto', 1600, 1], ['photos', 1600, 8]].forEach(function (spec) {
    $(spec[0]).addEventListener('change', function (e) {
      var chosen = Array.prototype.slice.call(e.target.files, 0, spec[2]);
      var tooMany = e.target.files.length > spec[2];
      working = working.then(function () {
        return Promise.all(chosen.map(function (f) { return shrink(f, spec[1], spec[3]); })).then(function (done) {
          files[spec[0]] = done;
          status.className = 'form-status';
          status.textContent = '';
          if (tooMany) say('Only the first ' + spec[2] + ' photos will be used.');
          showThumbs();
          update();
        }).catch(function (err) {
          e.target.value = '';
          files[spec[0]] = [];
          showThumbs();
          update();
          say(err.message, true);
        });
      });
    });
  });

  form.addEventListener('input', update);

  /* ---------- Send ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var missing = Array.prototype.filter.call(form.querySelectorAll('[required]'), function (el) {
      var bad = el.type === 'checkbox' ? !el.checked : !el.value.trim();
      el.setAttribute('aria-invalid', String(bad));
      return bad;
    });
    if (missing.length) {
      say('Please fill in the ' + missing.length + ' required item(s) marked in red.', true);
      missing[0].focus();
      return;
    }
    var endpoint = form.dataset.endpoint;
    if (!endpoint) { say('This form is not connected yet.', true); return; }

    var button = $('send');
    button.disabled = true;
    say('Sending. Photos can take a minute, please keep this page open.');
    working.then(function () {
      var fields = { consent: 'Agreed' };
      FIELDS.forEach(function (id) { fields[id] = $(id).value.trim(); });
      var data = {};
      Object.keys(files).forEach(function (k) { data[k] = files[k].map(function (f) { return f.data; }); });
      // text/plain keeps this a "simple" request, which Apps Script accepts from another site.
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ code: $('code').value.trim(), fields: fields, files: data })
      });
    }).then(function (res) { return res.json(); }).then(function (result) {
      if (!result.ok) throw new Error(result.error || 'Something went wrong.');
      say('Sent. We will check your details and then publish your website.');
    }).catch(function (err) {
      button.disabled = false;
      say('Not sent: ' + err.message, true);
    });
  });

  update();
})();
