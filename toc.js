// Легенда кейса: где ты сейчас и что есть на странице.
// Разделы берутся из заголовков: data-toc="Название" — раздел, data-toc-sub="Название" — подраздел.
(() => {
  const headings = [...document.querySelectorAll("[data-toc], [data-toc-sub]")];
  if (!headings.length) return;

  const sections = [];
  headings.forEach((heading, i) => {
    heading.id ||= `part-${i + 1}`;
    if (heading.dataset.toc) sections.push({ title: heading.dataset.toc, target: heading, subs: [] });
    if (heading.dataset.tocSub && sections.length) sections.at(-1).subs.push({ title: heading.dataset.tocSub, target: heading });
  });

  const list = () => `<ol class="toc__list">${sections
    .map((section, i) => `
      <li class="toc__item">
        <a class="toc__link" href="#${section.target.id}" data-section="${i}">${section.title}</a>
        ${section.subs.length ? `<div class="toc__subs"><ol>${section.subs
          .map((sub, j) => `<li><a href="#${sub.target.id}" data-section="${i}" data-sub="${j}">${sub.title}</a></li>`)
          .join("")}</ol></div>` : ""}
      </li>`)
    .join("")}</ol>`;

  // широкий экран: колонка слева от текста
  const rail = document.createElement("nav");
  rail.className = "toc";
  rail.setAttribute("aria-label", "Содержание кейса");
  rail.innerHTML = `<div class="toc__track" aria-hidden="true"><span></span></div>${list()}`;

  // узкий экран: полоса прогресса, плашка и список снизу
  const bar = document.createElement("div");
  bar.className = "tocbar";
  bar.innerHTML = `
    <div class="tocbar__line" aria-hidden="true"><span></span></div>
    <button type="button" class="tocbar__pill" aria-haspopup="dialog">
      <span class="tocbar__title"></span><span class="tocbar__count"></span>
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>
    </button>`;

  const sheet = document.createElement("dialog");
  sheet.className = "tocsheet";
  sheet.setAttribute("aria-label", "Содержание кейса");
  sheet.innerHTML = `<div class="tocsheet__body"><div class="tocsheet__head"><p>Содержание</p><button type="button" aria-label="Закрыть">✕</button></div>${list()}</div>`;

  document.body.append(rail, bar, sheet);

  const track = rail.querySelector(".toc__track");
  const fill = track.firstElementChild;
  const items = [...rail.querySelectorAll(".toc__item")];
  const OFFSET = 88; // на какой высоте от верха экрана раздел считается текущим после перехода

  const visibleTop = (element) => {
    // заголовок внутри закрытого раздела считаем по самому разделу
    const closed = element.closest("[inert]");
    return (closed ? closed.closest(".acc") : element).getBoundingClientRect().top;
  };

  let current = -1;
  let currentSub = -1;

  function update() {
    const line = Math.max(OFFSET + 8, Math.min(180, window.innerHeight * 0.3)); // выше — чтобы короткие подразделы не перескакивали
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const atEnd = window.scrollY >= max - 2;

    let index = 0;
    sections.forEach((section, i) => { if (visibleTop(section.target) <= line) index = i; });
    if (atEnd) index = sections.length - 1;

    let sub = -1;
    // подзаголовки из закрытого раздела не считаются текущими
    sections[index].subs.forEach((item, j) => { if (!item.target.closest("[inert]") && visibleTop(item.target) <= line) sub = j; });

    if (index !== current || sub !== currentSub) {
      current = index;
      currentSub = sub;
      [rail, sheet].forEach((root) => {
        root.querySelectorAll(".toc__item").forEach((item, i) => {
          item.classList.toggle("is-current", i === index);
          item.classList.toggle("is-done", i < index);
        });
        root.querySelectorAll("a").forEach((link) => {
          const here = +link.dataset.section === index &&
            (link.dataset.sub === undefined ? true : +link.dataset.sub === sub);
          if (link.dataset.sub !== undefined) link.classList.toggle("is-current", here);
          if (here) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      });
      bar.querySelector(".tocbar__title").textContent = sections[index].title;
      bar.querySelector(".tocbar__count").textContent = `${index + 1} из ${sections.length}`;
    }

    // доля пройденного внутри текущего раздела
    const start = visibleTop(sections[index].target);
    const end = index + 1 < sections.length
      ? visibleTop(sections[index + 1].target)
      : document.querySelector(".cs-content").getBoundingClientRect().bottom;
    const part = atEnd ? 1 : Math.min(1, Math.max(0, (line - start) / Math.max(1, end - start)));

    // линия идёт от точки к точке
    const dot = (item) => item.offsetTop + 12;
    const first = dot(items[0]);
    const last = dot(items.at(-1));
    const from = dot(items[index]);
    const to = index + 1 < items.length ? dot(items[index + 1]) : from;
    track.style.top = `${first}px`;
    track.style.height = `${last - first}px`;
    fill.style.height = `${Math.min(last - first, from - first + (to - from) * part)}px`;

    bar.querySelector(".tocbar__line span").style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    bar.classList.toggle("is-visible", window.scrollY > 240);
  }

  function go(link) {
    const section = sections[+link.dataset.section];
    const target = link.dataset.sub === undefined ? section.target : section.subs[+link.dataset.sub].target;
    // если пункт ведёт в раскрывающийся раздел, сначала раскрываем его
    const opens = target.dataset.tocOpen && document.getElementById(target.dataset.tocOpen);
    const acc = target.closest(".acc") || opens?.closest(".acc");
    const closed = acc && !acc.classList.contains("is-open");
    if (closed) acc.querySelector(".acc__toggle").click();
    const move = () => window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - OFFSET });
    closed ? setTimeout(move, 620) : move();
  }

  [rail, sheet].forEach((root) => root.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-section]");
    if (!link) return;
    event.preventDefault();
    if (sheet.open) sheet.close();
    go(link);
  }));

  bar.querySelector(".tocbar__pill").addEventListener("click", () => {
    sheet.showModal();
    sheet.querySelector(".toc__item.is-current")?.scrollIntoView({ block: "nearest" });
  });
  sheet.querySelector(".tocsheet__head button").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (event) => { if (event.target === sheet) sheet.close(); });

  let waiting = false;
  const schedule = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; update(); });
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  rail.addEventListener("transitionend", schedule);
  document.addEventListener("acc:change", schedule);
  update();
})();
