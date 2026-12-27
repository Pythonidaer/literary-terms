(() => {
  const bar = document.querySelector(".topbar");
  const toggle = document.querySelector("#toggle");
  const rail = document.querySelector("#rail");
  if (!bar || !toggle || !rail) return;

  const buttons = [...rail.querySelectorAll("button")];
  const letters = buttons.map((button) => button.dataset.letter);
  const sections = letters.map((letter) =>
    document.getElementById(`letter-${letter}`)
  );
  const onGlossary = sections.every(Boolean);
  const glossaryHome = document.querySelector(".brand-back")
    ? "../index.html"
    : "index.html";

  let lastY = window.scrollY;
  let dragging = false;
  let dragLetter = null;

  const setBarHidden = (hidden) => {
    bar.classList.toggle("is-hidden", hidden);
  };

  const setRailOpen = (open) => {
    rail.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) magnify();
  };

  const jump = (letter) => {
    const section = document.getElementById(`letter-${letter}`);
    if (section) {
      window.scrollTo(
        0,
        section.getBoundingClientRect().top + window.scrollY - 56
      );
      return;
    }
    window.location.href = `${glossaryHome}#letter-${letter}`;
  };

  const currentIndex = () => {
    if (!onGlossary) return -1;
    return Math.max(
      0,
      sections.findLastIndex(
        (section) => section.getBoundingClientRect().top < 120
      )
    );
  };

  function magnify(y) {
    const { top, height } = rail.getBoundingClientRect();
    const step = height / buttons.length;
    const current = currentIndex();

    buttons.forEach((button, i) => {
      const idle = y === undefined;
      const k = idle
        ? Number(i === current)
        : Math.max(
            0,
            1 - Math.abs(y - (top + step * (i + 0.5))) / (step * 3)
          );
      button.style.transform = `translateX(${-k * (idle ? 4 : 34)}px) scale(${
        1 + k * (idle ? 0.7 : 1.8)
      })`;
      button.style.color = k > 0.4 ? "#fff" : "";
    });
  }

  const letterAt = (y) => {
    const { top, height } = rail.getBoundingClientRect();
    const i = Math.floor(((y - top) / height) * letters.length);
    return letters[Math.max(0, Math.min(letters.length - 1, i))];
  };

  function drag(y) {
    dragLetter = letterAt(y);
    if (onGlossary) jump(dragLetter);
  }

  toggle.addEventListener("click", () => {
    setRailOpen(!rail.classList.contains("open"));
  });

  rail.addEventListener("pointerdown", (event) => {
    dragging = true;
    rail.setPointerCapture(event.pointerId);
    drag(event.clientY);
    magnify(event.clientY);
  });

  rail.addEventListener("pointermove", (event) => {
    if (dragging) drag(event.clientY);
    if (dragging || event.pointerType === "mouse") magnify(event.clientY);
  });

  const endDrag = () => {
    if (!dragging) {
      magnify();
      return;
    }
    dragging = false;
    if (!onGlossary && dragLetter) jump(dragLetter);
    dragLetter = null;
    magnify();
  };

  rail.addEventListener("pointerup", endDrag);
  rail.addEventListener("pointercancel", endDrag);
  rail.addEventListener("pointerleave", () => {
    if (!dragging) magnify();
  });

  buttons.forEach((button, index) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      jump(button.dataset.letter);
      magnify();
    });

    button.addEventListener("keydown", (event) => {
      let next = index;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        next = Math.min(buttons.length - 1, index + 1);
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        next = Math.max(0, index - 1);
      } else if (event.key === "Home") {
        next = 0;
      } else if (event.key === "End") {
        next = buttons.length - 1;
      } else {
        return;
      }
      event.preventDefault();
      buttons[next].focus();
      magnify();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !rail.classList.contains("open")) return;
    event.preventDefault();
    setRailOpen(false);
    toggle.focus();
  });

  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      const delta = y - lastY;

      if (!dragging) magnify();

      if (Math.abs(delta) < 6) return;

      if (y <= 56) setBarHidden(false);
      else if (delta > 0) setBarHidden(true);
      else setBarHidden(false);

      lastY = y;
    },
    { passive: true }
  );

  const jumpFromHash = () => {
    if (!location.hash.startsWith("#letter-")) return;
    const letter = location.hash.slice(8);
    if (letters.includes(letter)) jump(letter);
  };

  window.addEventListener("hashchange", jumpFromHash);
  requestAnimationFrame(() => requestAnimationFrame(jumpFromHash));

  magnify();
})();
