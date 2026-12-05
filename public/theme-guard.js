// Runs while the HTML is parsed, before anything paints: resolves the stored choice or the device setting into
// html[data-theme], so the page never flashes the wrong appearance. A separate file, like /intro-guard.js, so the
// Content-Security-Policy can stay `script-src 'self'`. Without JS the page is light.
try {
  (function () {
    var d = document.documentElement;
    var q = matchMedia("(prefers-color-scheme: dark)");
    var apply = function () {
      var s = localStorage.getItem("theme");
      d.dataset.theme = s === "light" || s === "dark" ? s : q.matches ? "dark" : "light";
    };
    apply();
    // The app rail, also before paint so the panel does not jump: the reader's own choice, else icons only below
    // 80rem (tablets, open foldables, landscape phones) and labels on wider screens. Follows rotation and resizing.
    var wide = matchMedia("(min-width: 80rem)");
    var rail = function () {
      var s = localStorage.getItem("rail");
      d.dataset.rail = s === "open" || s === "closed" ? s : wide.matches ? "open" : "closed";
    };
    rail();
    wide.addEventListener("change", rail);
    q.addEventListener("change", apply);
    window.addEventListener("dhirwa-theme", apply);
  })();
} catch {}
