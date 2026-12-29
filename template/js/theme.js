/* Colour themes, shared by the site generator (Node) and the form's live preview (browser).
   Any chosen colour is darkened until white text on it is easy to read. */
(function (root) {
  var HEX = /^#[0-9a-f]{6}$/i;
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var hex = function (c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); };
  var mix = function (a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); };
  var luminance = function (h) {
    var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  var readable = function (h) { while ((1.05 / (luminance(h) + 0.05)) < 5) h = mix(h, '#000000', 0.08); return h; };

  var THEME = {
    STYLES: ['classic', 'modern', 'friendly'],
    PRESETS: [
      ['Forest', '#1f5c3a', '#a8520a'], ['Ocean', '#14558f', '#b0541a'], ['Plum', '#5b2a78', '#a83a5c'],
      ['Crimson', '#8c1c2b', '#8a5a00'], ['Teal', '#0f5f63', '#a34a2a'], ['Slate', '#2f3e55', '#96600a']
    ],
    contrast: function (h) { return 1.05 / (luminance(h) + 0.05); },
    variables: function (colour, accent) {
      var main = readable(HEX.test(colour) ? colour : '#1f5c3a');
      var act = readable(HEX.test(accent) ? accent : '#a8520a');
      return {
        '--green-900': mix(main, '#000000', 0.4), '--green-800': mix(main, '#000000', 0.15), '--green-700': main,
        '--green-600': mix(main, '#ffffff', 0.1), '--green-100': mix(main, '#ffffff', 0.87), '--green-50': mix(main, '#ffffff', 0.94),
        '--cream': mix(main, '#ffffff', 0.97), '--sand': mix(main, '#ffffff', 0.91), '--line': mix(main, '#ffffff', 0.8),
        '--accent': act, '--accent-dk': mix(act, '#000000', 0.18)
      };
    },
    css: function (colour, accent) {
      var v = THEME.variables(colour, accent);
      return ':root{' + Object.keys(v).map(function (k) { return k + ':' + v[k]; }).join(';') + '}';
    }
  };
  if (typeof module !== 'undefined') module.exports = THEME; else root.THEME = THEME;
})(this);
