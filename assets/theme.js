/* The two buttons in the top bar. Nothing is sent anywhere.
   Theme: dark by default; the choice is kept in this browser only (localStorage).
   Language: a plain link to the same page in the other language; this script only keeps the reader's place. */
(function () {
  var KEY = "theme";
  var root = document.documentElement;
  var SAY = root.lang === "es"
    ? { light: "Cambiar a modo claro", dark: "Cambiar a modo oscuro" }
    : { light: "Switch to light mode", dark: "Switch to dark mode" };
  var theme = "dark";
  try { if (localStorage.getItem(KEY) === "light") theme = "light"; } catch (e) { /* storage blocked: stay dark */ }

  function apply() {
    root.setAttribute("data-theme", theme);
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    var say = SAY[theme === "dark" ? "light" : "dark"];
    button.title = say;
    button.setAttribute("aria-label", say);
  }

  /* The section at the top of the screen; both languages use the same section ids. */
  function currentSection() {
    var id = "";
    document.querySelectorAll("main section[id]").forEach(function (section) {
      if (section.getBoundingClientRect().top <= 120) id = section.id;
    });
    return id;
  }

  apply();  /* runs in <head>, before the page is drawn: no flash of the other theme */
  document.addEventListener("DOMContentLoaded", function () {
    var button = document.getElementById("theme-toggle");
    if (button) {
      button.hidden = false;
      apply();
      button.addEventListener("click", function () {
        theme = theme === "dark" ? "light" : "dark";
        try { localStorage.setItem(KEY, theme); } catch (e) { /* storage blocked: lasts for this page only */ }
        apply();
      });
    }
    var language = document.getElementById("lang-switch");
    if (language) language.addEventListener("click", function () { language.hash = currentSection(); });
  });
})();
