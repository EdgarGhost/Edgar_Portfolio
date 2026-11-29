// Раскрытие разделов по клику на заголовок
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const easing = "cubic-bezier(.33, 0, .2, 1)";
const running = new WeakMap(); // идущие анимации каждого раздела

function toggleSection(button) {
  const section = button.closest(".acc");
  const panel = document.getElementById(button.getAttribute("aria-controls"));
  const content = panel.firstElementChild;
  const open = button.getAttribute("aria-expanded") !== "true";

  // Запоминаем, что видно сейчас: повторный клик на полпути продолжит с этого места
  const fromHeight = panel.getBoundingClientRect().height;
  const interrupted = running.has(panel);
  const fromOpacity = interrupted ? getComputedStyle(content).opacity : open ? 0 : 1;
  running.get(panel)?.forEach((animation) => animation.cancel());
  running.delete(panel);

  button.setAttribute("aria-expanded", String(open));
  section.classList.toggle("is-open", open);
  panel.inert = !open;
  panel.style.visibility = "";

  const instant = reducedMotion.matches || document.documentElement.classList.contains("no-motion");
  if (instant || !panel.animate) {
    updateNav();
    return;
  }

  // Двигаем только ту часть, что помещается на экране: так скорость одинакова
  // и у короткого раздела, и у длинного «Опыта работы»
  const visible = Math.max(0, window.innerHeight - panel.getBoundingClientRect().top) + 40;
  const full = content.getBoundingClientRect().height;
  const start = Math.min(fromHeight, visible);
  const end = open ? Math.min(full, visible) : 0;
  const duration = Math.round(Math.min(560, 340 + Math.abs(end - start) * 0.25));

  if (!open) panel.style.visibility = "visible"; // пока сворачивается, содержимое видно

  const resize = panel.animate(
    [{ height: `${start}px` }, { height: `${end}px` }],
    { duration, easing, fill: "both" }
  );
  const fade = content.animate(
    [
      { opacity: fromOpacity, transform: open && !interrupted ? "translateY(-12px)" : "none" },
      { opacity: open ? 1 : 0, transform: open ? "none" : "translateY(-12px)" },
    ],
    {
      duration: open ? duration : duration * 0.7,
      delay: open && !interrupted ? 60 : 0,
      easing: open ? "ease-out" : "ease-in",
      fill: "both",
    }
  );
  running.set(panel, [resize, fade]);

  resize.onfinish = () => {
    // даём тексту доиграть появление и только потом снимаем анимации
    Promise.allSettled([fade.finished]).then(() => {
      if (running.get(panel)?.[0] !== resize) return;
      running.delete(panel);
      resize.cancel();
      fade.cancel();
      panel.style.visibility = "";
      updateNav();
    });
  };
}

document.querySelectorAll(".acc__toggle").forEach((button) => {
  button.addEventListener("click", () => toggleSection(button));
});

// Пока ссылки не заданы (href="#"), клик не должен прокручивать страницу наверх
document.querySelectorAll('a[href="#"]').forEach((link) => {
  link.addEventListener("click", (event) => event.preventDefault());
});

// Подсветка текущего раздела в нижней навигации
const cases = document.getElementById("cases");
const aboutLink = document.querySelector('.nav a[href="#about"]');
const casesLink = document.querySelector('.nav a[href="#cases"]');

function updateNav() {
  const inCases = cases.getBoundingClientRect().top < window.innerHeight / 2;
  [[aboutLink, !inCases], [casesLink, inCases]].forEach(([link, active]) => {
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

window.addEventListener("scroll", updateNav, { passive: true });
window.addEventListener("resize", updateNav);
updateNav();

// Перед переходом в кейс запоминаем место и открытые разделы, чтобы вернуться ровно туда
document.querySelectorAll("a[data-case]").forEach((link) => {
  link.addEventListener("click", () => {
    const open = [...document.querySelectorAll('.acc__toggle[aria-expanded="true"]')]
      .map((button) => button.getAttribute("aria-controls"));
    sessionStorage.setItem("returnTo", JSON.stringify({ y: window.scrollY, open }));
  });
});

function restorePosition() {
  const saved = sessionStorage.getItem("returnTo");
  const fromHistory = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if (!saved || !(sessionStorage.getItem("restore") || fromHistory)) return;
  sessionStorage.removeItem("restore");

  const { y, open } = JSON.parse(saved);
  const root = document.documentElement;
  root.classList.add("no-motion"); // открываем разделы и прокручиваем без анимации
  open.forEach((id) => {
    const button = document.querySelector(`.acc__toggle[aria-controls="${id}"]`);
    if (button && button.getAttribute("aria-expanded") !== "true") button.click();
  });
  window.scrollTo(0, y);
  updateNav();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("no-motion")));
}

window.addEventListener("load", restorePosition);

// Мобильная версия: показать остальные задачи в карточке кейса
document.querySelectorAll(".table-more").forEach((button) => {
  button.addEventListener("click", () => {
    const open = button.closest(".table-wrap").classList.toggle("is-expanded");
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Свернуть задачи" : button.dataset.more;
  });
});