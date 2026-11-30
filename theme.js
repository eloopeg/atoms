const savedTheme = localStorage.getItem("atmos-theme");
document.documentElement.dataset.theme = savedTheme === "dark" ? "dark" : "light";

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector("#theme-toggle");
  const icon = document.querySelector("#theme-icon");
  const label = document.querySelector("#theme-label");
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function updateTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = theme;
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
    icon.textContent = isDark ? "☀" : "☾";
    label.textContent = isDark ? "Light mode" : "Dark mode";
    themeColor.content = isDark ? "#080e19" : "#f3f6fa";
    localStorage.setItem("atmos-theme", theme);
  }

  updateTheme(document.documentElement.dataset.theme);
  toggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    updateTheme(nextTheme);
  });
});
