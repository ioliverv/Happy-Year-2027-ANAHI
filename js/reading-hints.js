// Place hints outside the scrollable text so they never create their own overflow.
export function initReadingHints() {
  const readers = document.querySelectorAll(
    ".scene-ticket, .cg-content, .book-page-right, .book-note-slot, .mr-scroll-area, " +
    ".fs-note, .wish-modal-note-box, .letter-scroll-inner"
  );

  for (const reader of readers) {
    const hint = document.createElement("span");
    hint.className = "reading-hint";
    hint.setAttribute("aria-hidden", "true");
    const ticket = reader.matches(".scene-ticket");
    const label = document.createElement("span");
    const action = document.createElement("strong");
    const detail = document.createElement("span");
    action.textContent = "Desliza";
    detail.textContent = ticket ? " para continuar" : " para seguir leyendo";
    label.append(action, detail);
    hint.append(label);
    if (ticket) hint.classList.add("reading-hint-ticket");
    reader.after(hint);

    // Mobile browsers fade their overlay scrollbars even with custom CSS.
    const track = document.createElement("span");
    track.className = "reading-track";
    track.setAttribute("aria-hidden", "true");
    const thumb = document.createElement("span");
    track.append(thumb);
    hint.after(track);
    let range = 0;
    let travel = 0;
    function updateThumb() {
      if (!travel) return;
      const progress = Math.max(0, Math.min(1, reader.scrollTop / range));
      thumb.style.transform = `translateY(${progress * travel}px)`;
    }

    let pending = false;
    let reminder = null;
    function onScroll() {
      updateThumb();
      hint.classList.remove("is-visible");
      clearTimeout(reminder);
      reminder = setTimeout(() => {
        reminder = null;
        schedule();
      }, 2000);
    }
    function measure() {
      pending = false;
      const style = getComputedStyle(reader);
      range = reader.scrollHeight - reader.clientHeight;
      const overflowing = reader.clientHeight > 0 && range > 2 && /auto|scroll/.test(style.overflowY);
      const gutter = reader.offsetWidth - reader.clientWidth -
        parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
      // Keep a native draggable scrollbar when the browser reserves space for it.
      track.hidden = !overflowing || gutter > 1;
      travel = 0;
      if (overflowing) {
        hint.classList.toggle("is-compact", reader.clientWidth < 260 || reader.clientHeight < 85);
        if (ticket) {
          const rect = reader.getBoundingClientRect();
          hint.style.left = `${rect.left}px`;
          hint.style.width = `${rect.width}px`;
          hint.style.bottom = `${window.innerHeight - rect.bottom}px`;
        } else {
          hint.style.left = `${reader.offsetLeft + reader.clientLeft}px`;
          hint.style.top = `${reader.offsetTop + reader.clientTop + reader.clientHeight}px`;
          hint.style.width = `${reader.clientWidth}px`;
          hint.style.height = `${Math.min(82, reader.clientHeight * 0.55)}px`;
        }
        if (!track.hidden) {
          const rect = ticket ? reader.getBoundingClientRect() : null;
          const top = rect ? rect.top : reader.offsetTop + reader.clientTop;
          const left = rect ? rect.left : reader.offsetLeft + reader.clientLeft;
          const height = Math.max(1, reader.clientHeight - 16);
          const size = Math.max(Math.min(20, height / 2), height * reader.clientHeight / reader.scrollHeight);
          track.style.position = ticket ? "fixed" : "absolute";
          track.style.top = `${top + 8}px`;
          track.style.left = `${left + reader.clientWidth - 7}px`;
          track.style.height = `${height}px`;
          thumb.style.height = `${size}px`;
          travel = height - size;
          updateThumb();
        }
      }
      const moreBelow = overflowing && reader.scrollHeight - reader.clientHeight - reader.scrollTop > 2;
      hint.classList.toggle("is-visible", moreBelow && reminder === null);
    }
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(measure);
    }
    new ResizeObserver(schedule).observe(reader);
    new MutationObserver(schedule).observe(reader, {
      childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"]
    });
    document.fonts?.ready.then(schedule);
    reader.addEventListener("scroll", onScroll, { passive: true });
  }
}
