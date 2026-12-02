// Просмотр картинок кейса на весь экран: приближение, перетаскивание, перелистывание
(() => {
  const images = [...document.querySelectorAll(".cs img.cs-shot, .cs img.cx-img")];
  if (!images.length || !window.HTMLDialogElement) return;

  const icon = (path) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

  const zoomOutPath = "M11 5a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM20 20l-4.6-4.6M8.5 11h5";
  const zoomInPath = `${zoomOutPath}M11 8.5v5`;

  const dialog = document.createElement("dialog");
  dialog.className = "lb";
  dialog.setAttribute("aria-label", "Просмотр изображения");
  dialog.innerHTML = `
    <div class="lb__bar">
      <p class="lb__count" aria-live="polite"></p>
      <button type="button" class="lb__btn lb__zoom" aria-label="Приблизить">${icon(zoomInPath)}</button>
      <button type="button" class="lb__btn lb__close" aria-label="Закрыть" autofocus>${icon("M6 6l12 12M18 6L6 18")}</button>
    </div>
    <div class="lb__stage">
      <img class="lb__img" alt="" draggable="false">
      <p class="lb__error" hidden>Не удалось загрузить изображение</p>
    </div>
    <div class="lb__foot">
      <button type="button" class="lb__btn lb__prev" aria-label="Предыдущее изображение">${icon("M15 5l-7 7 7 7")}</button>
      <div class="lb__text">
        <p class="lb__caption"></p>
        <p class="lb__hint"></p>
      </div>
      <button type="button" class="lb__btn lb__next" aria-label="Следующее изображение">${icon("M9 5l7 7-7 7")}</button>
    </div>`;
  document.body.append(dialog);

  const $ = (selector) => dialog.querySelector(selector);
  const stage = $(".lb__stage");
  const view = $(".lb__img");
  const zoomButton = $(".lb__zoom");
  const prevButton = $(".lb__prev");
  const nextButton = $(".lb__next");

  let index = 0;
  let trigger = null; // с какой картинки открыли: туда вернётся фокус
  let savedScroll = 0;
  let ignorePop = false;
  // положение картинки: масштаб и левый верхний угол внутри сцены
  let scale = 1, x = 0, y = 0, fit = 1, max = 4;

  const size = () => ({ W: stage.clientWidth, H: stage.clientHeight, w: view.naturalWidth, h: view.naturalHeight });
  const between = (value, low, high) => Math.min(high, Math.max(low, value));
  const zoomed = () => scale > fit * 1.01;

  function paint(animate) {
    view.classList.toggle("is-animated", !!animate);
    view.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    stage.classList.toggle("is-zoomed", zoomed());
    zoomButton.setAttribute("aria-label", zoomed() ? "Отдалить" : "Приблизить");
    zoomButton.querySelector("path").setAttribute("d", zoomed() ? zoomOutPath : zoomInPath);
  }

  // не даём увести картинку за край: маленькая стоит по центру, большая прилегает к краям
  function keepInside() {
    const { W, H, w, h } = size();
    x = w * scale <= W ? (W - w * scale) / 2 : between(x, W - w * scale, 0);
    y = h * scale <= H ? (H - h * scale) / 2 : between(y, H - h * scale, 0);
  }

  function fitToScreen(animate) {
    const { W, H, w, h } = size();
    if (!w) return;
    fit = Math.min(W / w, H / h, 1.5);
    max = Math.max(fit * 6, 2);
    scale = fit;
    keepInside();
    paint(animate);
  }

  // приблизить так, чтобы точка под пальцем или курсором осталась на месте
  function zoomAt(px, py, next, animate) {
    next = between(next, fit, max);
    x = px - (px - x) * (next / scale);
    y = py - (py - y) * (next / scale);
    scale = next;
    keepInside();
    paint(animate);
  }

  function toggleZoom(px, py) {
    const { W, H, h } = size();
    if (zoomed()) return fitToScreen(true);
    // широкую схему на телефоне увеличиваем до высоты экрана, чтобы подписи читались
    const target = between(Math.max(fit * 2.5, (H / h) * 0.95), fit * 2, fit * 4);
    zoomAt(px ?? W / 2, py ?? H / 2, target, true);
  }

  function show(next) {
    index = between(next, 0, images.length - 1);
    const source = images[index];
    const figure = source.closest("figure");
    // скрытая подпись не показывается и в полноэкранном просмотре
    const label = figure?.querySelector("figcaption");
    const caption = label?.hidden ? "" : label?.textContent.trim() || source.alt;

    view.classList.remove("is-ready");
    $(".lb__error").hidden = true;
    view.onload = () => {
      fitToScreen(false);
      view.classList.add("is-ready");
    };
    view.onerror = () => ($(".lb__error").hidden = false);
    // берём полную картинку, а не обрезанный мобильный вариант
    view.src = source.getAttribute("src");
    view.alt = source.alt;
    if (view.complete && view.naturalWidth) view.onload();

    $(".lb__caption").textContent = caption;
    $(".lb__count").textContent = `${index + 1} / ${images.length}`;
    prevButton.disabled = index === 0;
    nextButton.disabled = index === images.length - 1;
  }

  function open(i, from) {
    trigger = from;
    savedScroll = window.scrollY;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = "hidden";
    document.body.style.paddingRight = `${scrollbar}px`; // страница не дёргается без полосы прокрутки
    $(".lb__hint").textContent = window.matchMedia("(pointer: coarse)").matches
      ? "Сведите пальцы или коснитесь дважды, чтобы приблизить"
      : "Клик или колесо мыши, чтобы приблизить. Esc закрывает";
    dialog.showModal();
    show(i);
    history.pushState({ lightbox: true }, ""); // кнопка «Назад» закроет просмотр, а не уведёт со страницы
  }

  function hide() {
    if (!dialog.open) return;
    dialog.close();
    dialog.style.removeProperty("--lb-fade");
    pointers.clear();
    clearTimeout(tapTimer);
    document.documentElement.style.overflow = "";
    document.body.style.paddingRight = "";
    trigger?.focus({ preventScroll: true });
    window.scrollTo({ top: savedScroll, behavior: "instant" });
  }

  function close() {
    hide();
    if (history.state?.lightbox) {
      ignorePop = true;
      history.back();
    }
  }

  window.addEventListener("popstate", () => {
    if (ignorePop) {
      ignorePop = false;
      requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: "instant" }));
      return;
    }
    hide();
  });

  // Картинки кейса становятся кнопками: открываются мышью, пальцем и с клавиатуры
  images.forEach((image, i) => {
    const target = image.closest("picture") || image;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "zoom";
    button.setAttribute("aria-label", `Открыть на весь экран: ${image.alt}`);
    target.replaceWith(button);
    button.append(target);
    button.addEventListener("click", () => open(i, button));
  });

  // ---------- мышь и пальцы ----------
  const pointers = new Map();
  let start = null, pinch = null, lastTap = null, tapTimer = 0;

  const local = (event) => {
    const box = stage.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const begin = (point, onImage, moved) => {
    start = { ...point, time: Date.now(), imageX: x, imageY: y, onImage, moved, axis: null, dx: 0, dy: 0 };
  };

  stage.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    try { stage.setPointerCapture(event.pointerId); } catch {}
    pointers.set(event.pointerId, local(event));
    if (pointers.size === 1) begin(local(event), event.target === view, false);
    if (pointers.size === 2) {
      clearTimeout(tapTimer);
      const s = spread();
      pinch = { d: s.d, cx: s.x, cy: s.y, scale, x, y };
      start.moved = true;
    }
  });

  stage.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, local(event));

    if (pointers.size >= 2 && pinch) {
      const s = spread();
      const next = between((pinch.scale * s.d) / pinch.d, fit * 0.7, max);
      x = s.x - (pinch.cx - pinch.x) * (next / pinch.scale);
      y = s.y - (pinch.cy - pinch.y) * (next / pinch.scale);
      scale = next;
      paint(false);
      return;
    }

    const point = local(event);
    start.dx = point.x - start.x;
    start.dy = point.y - start.y;
    if (Math.hypot(start.dx, start.dy) > 8) start.moved = true;
    if (!start.moved) return;

    if (zoomed()) {
      x = start.imageX + start.dx;
      y = start.imageY + start.dy;
      keepInside();
      stage.classList.add("is-dragging");
      paint(false);
    } else {
      // без приближения: вбок — перелистнуть, вниз — закрыть
      start.axis ||= Math.abs(start.dx) > Math.abs(start.dy) ? "x" : "y";
      if (start.axis === "x") x = start.imageX + start.dx;
      else {
        y = start.imageY + Math.max(0, start.dy);
        dialog.style.setProperty("--lb-fade", String(between(1 - start.dy / 500, 0.4, 1)));
      }
      paint(false);
    }
  });

  function release(event) {
    if (!pointers.delete(event.pointerId)) return;
    stage.classList.remove("is-dragging");

    if (pointers.size === 1) { // убрали один из двух пальцев: оставшимся можно двигать
      pinch = null;
      const [rest] = [...pointers.values()];
      if (scale < fit) fitToScreen(true);
      begin(rest, true, true);
      return;
    }
    if (pointers.size) return;
    pinch = null;
    dialog.style.removeProperty("--lb-fade");
    if (event.type === "pointercancel") return fitToScreen(true);

    if (!start.moved && Date.now() - start.time < 400) return tap(event);

    if (zoomed()) {
      keepInside();
      paint(true);
    } else if (start.axis === "x" && Math.abs(start.dx) > 60) {
      const next = index + (start.dx < 0 ? 1 : -1);
      next >= 0 && next < images.length ? show(next) : fitToScreen(true);
    } else if (start.axis === "y" && start.dy > 100) {
      close();
    } else {
      fitToScreen(true);
    }
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  function tap(event) {
    const point = local(event);
    if (event.pointerType === "mouse") {
      start.onImage ? toggleZoom(point.x, point.y) : close();
      return;
    }
    const double = lastTap && Date.now() - lastTap.time < 300 && Math.hypot(point.x - lastTap.x, point.y - lastTap.y) < 40;
    clearTimeout(tapTimer);
    if (double) {
      lastTap = null;
      toggleZoom(point.x, point.y);
      return;
    }
    lastTap = { ...point, time: Date.now() };
    // касание мимо картинки закрывает; ждём, не окажется ли оно двойным
    if (!start.onImage && !zoomed()) tapTimer = setTimeout(close, 300);
  }

  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    const point = local(event);
    const speed = event.ctrlKey ? 0.01 : 0.0016; // ctrlKey — щипок на тачпаде
    zoomAt(point.x, point.y, scale * Math.exp(-event.deltaY * speed), false);
  }, { passive: false });

  // ---------- кнопки и клавиатура ----------
  $(".lb__close").addEventListener("click", close);
  zoomButton.addEventListener("click", () => toggleZoom());
  prevButton.addEventListener("click", () => show(index - 1));
  nextButton.addEventListener("click", () => show(index + 1));

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("keydown", (event) => {
    const { W, H } = size();
    const arrows = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (event.key === "Escape") close();
    else if (event.key === "+" || event.key === "=") zoomAt(W / 2, H / 2, scale * 1.4, true);
    else if (event.key === "-") zoomAt(W / 2, H / 2, scale / 1.4, true);
    else if (event.key === "0") fitToScreen(true);
    else if (arrows[event.key] && zoomed()) { // приближено — стрелки двигают картинку
      x += arrows[event.key][0] * 80;
      y += arrows[event.key][1] * 80;
      keepInside();
      paint(true);
    } else if (event.key === "ArrowLeft" && index > 0) show(index - 1);
    else if (event.key === "ArrowRight" && index < images.length - 1) show(index + 1);
    else return;
    event.preventDefault();
  });

  window.addEventListener("resize", () => dialog.open && fitToScreen(false));
})();
