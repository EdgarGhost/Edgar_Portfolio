// Раскрытие разделов по клику на заголовок: главная и кейс Bash Today
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const running = new WeakMap(); // идущая анимация каждого раздела

  // кривая cubic-bezier(.33, 0, .2, 1): мягкий разгон и торможение
  const bezier = (x1, y1, x2, y2) => {
    const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
    return (x) => {
      let low = 0, high = 1;
      for (let i = 0; i < 22; i++) {
        const mid = (low + high) / 2;
        if (at(x1, x2, mid) < x) low = mid;
        else high = mid;
      }
      return at(y1, y2, low);
    };
  };
  const easing = bezier(0.33, 0, 0.2, 1);
  const clamp = (value) => Math.min(1, Math.max(0, value));

  // Одна анимация ведёт и высоту, и текст покадрово. Временные стили в конце всегда снимаются,
  // поэтому раздел не может остаться открытым, но невидимым
  function stop(panel) {
    const current = running.get(panel);
    if (!current) return;
    cancelAnimationFrame(current.frame);
    clearTimeout(current.timer);
    running.delete(panel);
  }

  function settle(panel) {
    stop(panel);
    const content = panel.firstElementChild;
    panel.style.height = "";
    panel.style.visibility = "";
    content.style.opacity = "";
    content.style.transform = "";
    document.dispatchEvent(new Event("acc:change"));
  }

  function toggleSection(button) {
    const section = button.closest(".acc");
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    const content = panel.firstElementChild;
    const open = button.getAttribute("aria-expanded") !== "true";

    // Запоминаем, что видно сейчас: повторный клик на полпути продолжит с этого места
    const interrupted = running.has(panel);
    const fromHeight = panel.getBoundingClientRect().height;
    const fromOpacity = interrupted ? parseFloat(content.style.opacity || "1") : open ? 0 : 1;
    stop(panel);

    button.setAttribute("aria-expanded", String(open));
    section.classList.toggle("is-open", open);
    panel.inert = !open;

    const instant = reducedMotion.matches || document.documentElement.classList.contains("no-motion");
    if (instant || document.hidden) {
      settle(panel);
      return;
    }

    // Двигаем только ту часть, что помещается на экране: так скорость одинакова
    // и у короткого раздела, и у длинного «Опыта работы»
    panel.style.height = "";
    const visible = Math.max(0, window.innerHeight - panel.getBoundingClientRect().top) + 40;
    const full = content.getBoundingClientRect().height;
    const start = Math.min(fromHeight, visible);
    const end = open ? Math.min(full, visible) : 0;
    const duration = Math.round(Math.min(560, 340 + Math.abs(end - start) * 0.25));
    const delay = open && !interrupted ? 60 : 0; // текст появляется чуть позже самого блока
    const total = duration + delay;

    if (!open) panel.style.visibility = "visible"; // пока сворачивается, содержимое видно

    const draw = (elapsed) => {
      panel.style.height = `${start + (end - start) * easing(clamp(elapsed / duration))}px`;
      const text = open ? clamp((elapsed - delay) / duration) : clamp(elapsed / (duration * 0.7));
      const eased = open ? 1 - (1 - text) ** 2 : text ** 2;
      content.style.opacity = String(open ? fromOpacity + (1 - fromOpacity) * eased : fromOpacity * (1 - eased));
      const shift = open ? (interrupted ? 0 : 1 - eased) : eased;
      content.style.transform = shift ? `translateY(${-12 * shift}px)` : "";
    };

    const began = performance.now();
    const current = { frame: 0, timer: 0 };
    running.set(panel, current);
    draw(0);

    const step = () => {
      const elapsed = performance.now() - began;
      if (elapsed >= total) return settle(panel);
      draw(elapsed);
      current.frame = requestAnimationFrame(step);
    };
    current.frame = requestAnimationFrame(step);
    // если вкладка в фоне и кадры не идут, всё равно доводим до конца
    current.timer = setTimeout(() => settle(panel), total + 250);
  }

  document.querySelectorAll(".acc__toggle").forEach((button) => {
    button.addEventListener("click", () => toggleSection(button));
  });
})();
