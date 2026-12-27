if ("serviceWorker" in navigator) {
  const appScript = document.querySelector('script[src$="app.js"]');
  const root = appScript
    ? new URL(".", appScript.src)
    : new URL(".", window.location.href);
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(new URL("sw.js", root), { scope: root.pathname })
      .catch(() => {});
  });
}

(() => {
  const bar = document.querySelector(".topbar");
  const toggle = document.querySelector("#toggle");
  const rail = document.querySelector("#rail");
  const main = document.querySelector("main");
  if (!bar || !toggle || !rail || !main) return;

  const buttons = [...rail.querySelectorAll("button")];
  const letters = buttons.map((button) => button.dataset.letter);
  const sections = letters.map((letter) =>
    document.getElementById(`letter-${letter}`)
  );
  const onGlossary = sections.every(Boolean);
  const glossaryHome = document.querySelector(".brand-back")
    ? "../index.html"
    : "index.html";
  const SCALE = 0.82;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  let lastY = window.scrollY;
  let dragging = false;
  let dragLetter = null;
  let timer = 0;
  let anchored = false;
  let openY = 0;

  const layoutTop = (el) => {
    let top = 0;
    let node = el;
    while (node) {
      top += node.offsetTop;
      node = node.offsetParent;
    }
    return top;
  };

  const viewScale = () => (anchored ? SCALE : 1);

  const setBarHidden = (hidden) => {
    bar.classList.toggle("is-hidden", hidden);
  };

  const setRailOpen = (open) => {
    rail.classList.toggle("open", open);
    rail.inert = !open;
    rail.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Hide A to Z" : "Show A to Z");
  };

  const jump = (letter) => {
    const section = document.getElementById(`letter-${letter}`);
    if (section) {
      window.scrollTo(0, layoutTop(section) * viewScale() - 56);
      return;
    }
    window.location.href = `${glossaryHome}#letter-${letter}`;
  };

  const currentIndex = () => {
    if (!onGlossary) return -1;
    const scale = viewScale();
    return Math.max(
      0,
      sections.findLastIndex(
        (section) => layoutTop(section) * scale - window.scrollY < 120
      )
    );
  };

  function magnify(y) {
    if (!rail.classList.contains("open")) {
      buttons.forEach((button) => {
        button.style.transform = "";
        button.style.color = "";
      });
      return;
    }

    const { top, height, left } = rail.getBoundingClientRect();
    const step = height / buttons.length;
    const current = currentIndex();
    const scaleNow = main.offsetWidth
      ? main.getBoundingClientRect().width / main.offsetWidth
      : 1;
    const padRight = parseFloat(getComputedStyle(main).paddingRight) || 0;
    const contentRight =
      main.getBoundingClientRect().left +
      (main.offsetWidth - padRight) * scaleNow;
    const maxExtend = Math.max(16, left - contentRight - 10);
    const hoverExtend = 44 * 1.8 + 34;
    const idleExtend = 44 * 0.35 + 4;
    const hoverFactor = Math.min(1, maxExtend / hoverExtend);
    const idleFactor = Math.min(1, maxExtend / idleExtend);

    buttons.forEach((button, i) => {
      const idle = y === undefined;
      const k = idle
        ? Number(i === current)
        : Math.max(
            0,
            1 - Math.abs(y - (top + step * (i + 0.5))) / (step * 3)
          );
      const factor = idle ? idleFactor : hoverFactor;
      const shift = idle ? 4 : 34;
      const grow = idle ? 0.35 : 1.8;
      button.style.transform = `translateX(${-k * shift * factor}px) scale(${
        1 + k * grow * factor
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
    const letter = letterAt(y);
    if (letter !== dragLetter) {
      dragLetter = letter;
      jump(letter);
    }
  }

  const settleOpen = () => {
    main.style.transformOrigin = "0 0";
    window.scrollTo(0, window.scrollY - openY * (1 - SCALE));
    anchored = true;
    magnify();
  };

  toggle.addEventListener("click", () => {
    const open = !rail.classList.contains("open");
    setRailOpen(open);
    clearTimeout(timer);

    if (open) {
      openY = window.scrollY;
      main.style.transformOrigin = `0 ${openY}px`;
      document.body.classList.add("aside");
      if (reduceMotion) settleOpen();
      else timer = window.setTimeout(settleOpen, 320);
    } else {
      if (anchored) {
        const y = window.scrollY / SCALE;
        main.style.transformOrigin = `0 ${y}px`;
        window.scrollTo(0, y);
        anchored = false;
      }
      document.body.classList.remove("aside");
      const resetOrigin = () => {
        if (!rail.classList.contains("open")) {
          main.style.transformOrigin = "0 0";
        }
      };
      if (reduceMotion) resetOrigin();
      else timer = window.setTimeout(resetOrigin, 320);
    }
    magnify();
  });

  rail.addEventListener("pointerdown", (event) => {
    dragging = true;
    rail.setPointerCapture(event.pointerId);
    dragLetter = null;
    drag(event.clientY);
    magnify(event.clientY);
  });

  rail.addEventListener("pointermove", (event) => {
    if (dragging) drag(event.clientY);
    if (dragging || event.pointerType === "mouse") magnify(event.clientY);
  });

  const endDrag = () => {
    dragging = false;
    dragLetter = null;
    magnify();
  };

  rail.addEventListener("pointerup", endDrag);
  rail.addEventListener("pointercancel", endDrag);
  rail.addEventListener("pointerleave", () => {
    if (!dragging) magnify();
  });

  buttons.forEach((button, index) => {
    button.setAttribute("aria-label", `Jump to ${button.dataset.letter}`);

    button.addEventListener("click", (event) => {
      event.preventDefault();
      jump(button.dataset.letter);
      magnify();
    });

    button.addEventListener("focus", () => {
      const { top, height } = rail.getBoundingClientRect();
      magnify(top + (height / buttons.length) * (index + 0.5));
    });

    button.addEventListener("blur", () => {
      if (!dragging) magnify();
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
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        jump(button.dataset.letter);
        return;
      } else {
        return;
      }
      event.preventDefault();
      buttons[next].focus();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !rail.classList.contains("open")) return;
    event.preventDefault();
    toggle.click();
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

  window.addEventListener("resize", () => magnify());

  const jumpFromHash = () => {
    if (!location.hash.startsWith("#letter-")) return;
    const letter = location.hash.slice(8);
    if (letters.includes(letter)) jump(letter);
  };

  window.addEventListener("hashchange", jumpFromHash);
  requestAnimationFrame(() => requestAnimationFrame(jumpFromHash));

  setRailOpen(false);
  magnify();
})();
