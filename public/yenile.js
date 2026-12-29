// Sayt yenilənəndə açıq qalan səhifə köhnə faylı tapmır (ağ ekran və ya «Nəsə səhv getdi»).
// Belə halda səhifə özü yenilənir: bir dəqiqədə ən çoxu 3 dəfə ki, sonsuz təkrar olmasın.
// CSP daxili skripti bağladığı üçün ayrıca fayldır.
(function () {
  var KEY = 'mimedu.reload';
  var waiting = false;

  function reload() {
    if (waiting) return;
    var state = { count: 0, at: 0 };
    try {
      state = JSON.parse(sessionStorage.getItem(KEY)) || state;
      if (Date.now() - state.at > 60000) state = { count: 0, at: Date.now() };
      if (state.count >= 3) return;
      state.count += 1;
      sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      return; // Say saxlanmırsa yeniləmirik — sonsuz təkrar ola bilərdi.
    }
    waiting = true;
    setTimeout(function () { location.reload(); }, state.count * 1500);
  }

  window.addEventListener('vite:preloadError', reload);
  window.addEventListener('error', function (event) {
    var el = event.target;
    if (el && el.tagName === 'SCRIPT' && el.src.indexOf(location.origin + '/assets/') === 0) reload();
  }, true);
})();
