(function () {
  var KEY = "yala.site.mode";
  var ORDER = ["system", "light", "dark"];

  function stored() {
    try {
      return localStorage.getItem(KEY);
    } catch (_) {
      return null;
    }
  }

  function save(mode) {
    try {
      if (mode === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, mode);
    } catch (_) {}
  }

  function apply(mode) {
    var root = document.documentElement;
    if (mode === "light" || mode === "dark") root.setAttribute("data-mode", mode);
    else root.removeAttribute("data-mode");
  }

  function current() {
    var value = stored();
    return value === "light" || value === "dark" ? value : "system";
  }

  function nextLabel(mode) {
    if (mode === "system") return "Switch to light mode";
    if (mode === "light") return "Switch to dark mode";
    return "Use system color mode";
  }

  function syncToggle(button) {
    var mode = current();
    var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    button.setAttribute("data-mode-next", next);
    button.setAttribute("aria-label", nextLabel(mode));
    button.title = nextLabel(mode);
  }

  apply(current());

  document.addEventListener("DOMContentLoaded", function () {
    var button = document.querySelector("[data-theme-toggle]");
    if (!button) return;
    syncToggle(button);
    button.addEventListener("click", function () {
      var mode = current();
      var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
      save(next);
      apply(next);
      syncToggle(button);
    });
  });
})();
