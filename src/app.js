const menu = document.querySelector(".menu-toggle");
const header = document.querySelector(".topbar");
if (menu && header) {
  menu.addEventListener("click", () => {
    const open = header.classList.toggle("menu-open");
    menu.setAttribute("aria-expanded", String(open));
    menu.textContent = open ? "×" : "☰";
  });
  header.querySelectorAll("nav a").forEach(link => link.addEventListener("click", () => {
    header.classList.remove("menu-open");
    menu.setAttribute("aria-expanded", "false");
    menu.textContent = "☰";
  }));
}