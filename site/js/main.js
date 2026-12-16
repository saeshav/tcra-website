/* TCRA site scripts – no dependencies */
(function () {
  'use strict';

  // ---- Mobile navigation ----
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('main-nav');
  var header = document.querySelector('.site-header');
  if (toggle && nav) {
    var setMenu = function (open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    toggle.addEventListener('click', function () {
      setMenu(!nav.classList.contains('open'));
    });
    // Escape closes the menu and puts focus back on the Menu button
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
      }
    });
    // Tabbing out of the header, or clicking elsewhere, closes the menu too
    header.addEventListener('focusout', function (e) {
      if (nav.classList.contains('open') && e.relatedTarget && !header.contains(e.relatedTarget)) setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !header.contains(e.target)) setMenu(false);
    });
    // Back to the wide layout: reset so the button state is never out of step
    if (window.matchMedia) {
      var wide = window.matchMedia('(min-width: 1101px)');
      var onWide = function (m) { if (m.matches) setMenu(false); };
      if (wide.addEventListener) wide.addEventListener('change', onWide);
    }
  }

  // ---- Contact form (placeholder until a form service is connected) ----
  // To go live: set the <form action="..."> to your form service URL
  // (e.g. Formspree, Netlify Forms) and remove the data-placeholder attribute.
  var form = document.querySelector('form[data-placeholder]');
  if (form) {
    var status = document.getElementById('form-status');
    var rules = {
      name: function (v) { return v.trim() ? '' : 'Please enter your name.'; },
      email: function (v) {
        if (!v.trim()) return 'Please enter your email address.';
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'This email address does not look right. It should look like name@example.com.';
      },
      message: function (v) { return v.trim() ? '' : 'Please write your message.'; }
    };
    var showError = function (field, msg) {
      var err = document.getElementById(field.id + '-error');
      if (err) err.textContent = msg ? 'Error: ' + msg : '';
      if (msg) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
    };
    var setStatus = function (text, isError) {
      if (!status) return;
      status.textContent = text;
      status.classList.toggle('show', !!text);
      status.classList.toggle('error', !!text && isError);
    };
    // Clear a field's error as soon as it is corrected
    Object.keys(rules).forEach(function (id) {
      var field = document.getElementById(id);
      if (field) field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true' && !rules[id](field.value)) showError(field, '');
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null, count = 0;
      Object.keys(rules).forEach(function (id) {
        var field = document.getElementById(id);
        if (!field) return;
        var msg = rules[id](field.value);
        showError(field, msg);
        if (msg) { count++; if (!firstBad) firstBad = field; }
      });
      if (firstBad) {
        setStatus(count === 1 ? 'There is 1 problem with your message. Please fix it and send again.' : 'There are ' + count + ' problems with your message. Please fix them and send again.', true);
        firstBad.focus();
        return;
      }
      setStatus('Preview only: the form is not connected yet, so nothing was sent. For now, please use the contact details on this page.', false);
    });
  }

  // ---- Gallery lightbox ----
  var links = document.querySelectorAll('.gallery-link');
  if (links.length) {
    var box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'lightbox-caption');
    box.innerHTML = '<button type="button">Close<span class="sr-only"> photo</span></button><img alt=""><p id="lightbox-caption"></p>';
    document.body.appendChild(box);
    var bigImg = box.querySelector('img');
    var cap = box.querySelector('p');
    var btn = box.querySelector('button');
    var last = null;
    // Everything behind the dialog is made inert so Tab and screen readers stay inside it
    var setBackground = function (on) {
      Array.prototype.forEach.call(document.body.children, function (el) {
        if (el === box || el.tagName === 'SCRIPT') return;
        if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
      });
      document.documentElement.classList.toggle('lightbox-open', on);
    };
    var close = function () {
      box.classList.remove('open');
      setBackground(false);
      if (last) last.focus();
    };
    links.forEach(function (a) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.addEventListener('click', function (e) {
        e.preventDefault(); // without JavaScript the link simply opens the full-size photo
        var img = a.querySelector('img');
        last = a;
        bigImg.src = a.getAttribute('href');
        bigImg.alt = img ? img.alt : '';
        var fc = a.closest('figure') && a.closest('figure').querySelector('figcaption');
        cap.textContent = fc ? fc.textContent : '';
        box.classList.add('open');
        setBackground(true);
        btn.focus();
      });
    });
    btn.addEventListener('click', close);
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (!box.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      // The close button is the only control in the dialog: keep focus on it
      else if (e.key === 'Tab') { e.preventDefault(); btn.focus(); }
    });
  }
})();
