/* Theme button: Auto (follows the system setting), Light or Dark.
   The choice is kept in this browser only (localStorage); nothing is sent anywhere. */
(function () {
  var KEY = "theme";
  var THEMES = ["auto", "light", "dark"];
  var LABELS = { auto: "◐ Auto", light: "☀ Light", dark: "☾ Dark" };
  var HELP = { auto: "Colours follow your system", light: "Light colours", dark: "Dark colours" };
  var current = "auto";
  try { current = localStorage.getItem(KEY) || "auto"; } catch (e) { /* storage blocked: stay on Auto */ }
  if (THEMES.indexOf(current) < 0) current = "auto";

  function apply() {
    var root = document.documentElement;
    if (current === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", current);
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    var next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
    button.textContent = LABELS[current];
    button.title = HELP[current] + ". Click for: " + HELP[next].toLowerCase() + ".";
    button.setAttribute("aria-label", "Colour theme: " + HELP[current].toLowerCase() + ". Click for " + HELP[next].toLowerCase() + ".");
  }

  apply();
  document.addEventListener("DOMContentLoaded", function () {
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    button.hidden = false;
    apply();
    button.addEventListener("click", function () {
      current = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
      try {
        if (current === "auto") localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, current);
      } catch (e) { /* storage blocked: the choice lasts for this page only */ }
      apply();
    });
  });
})();
