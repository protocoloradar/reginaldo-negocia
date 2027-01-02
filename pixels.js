/* Pixels de anúncio do Reginaldo Negocia: Meta e TikTok.
   PageView em todas as páginas. Lead quando a pessoa envia o e-mail no /kit e na captura da /arena. */
(function () {
  var META_PIXEL = '1173367028644409';
  var TIKTOK_PIXEL = 'DCSJVIJC77UD7OPEAGUG';

  // Meta
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', META_PIXEL);
  window.fbq('track', 'PageView');

  // TikTok
  if (TIKTOK_PIXEL.indexOf('__') !== 0) {
    !function (w, d, t) {
      w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
      ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
      ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
      for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
      ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; };
      ttq.load = function (e, n) {
        var r = 'https://analytics.tiktok.com/i18n/pixel/events.js', o = n && n.partner;
        ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r; ttq._t = ttq._t || {}; ttq._t[e] = +new Date; ttq._o = ttq._o || {}; ttq._o[e] = n || {};
        n = document.createElement('script'); n.type = 'text/javascript'; n.async = !0; n.src = r + '?sdkid=' + e + '&lib=' + t;
        e = document.getElementsByTagName('script')[0]; e.parentNode.insertBefore(n, e);
      };
      ttq.load(TIKTOK_PIXEL);
      ttq.page();
    }(window, document, 'ttq');
  }

  // Lead: só no /kit e na /arena, quando o formulário de e-mail é enviado (o navegador já validou os campos obrigatórios)
  var pag = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  if (pag === '/kit' || pag === '/arena') {
    var origem = pag.slice(1);
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f || !f.matches || !f.matches('form.kit-form, #captura-form')) return;
      try { window.fbq('track', 'Lead', { content_name: origem }); } catch (x) {}
      try { if (window.ttq && window.ttq.track) window.ttq.track('SubmitForm', { content_name: origem }); } catch (x) {}
    }, true);
  }
})();
