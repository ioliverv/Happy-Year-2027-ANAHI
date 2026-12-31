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
    hint.textContent = ticket ? "Desliza para continuar ↓" : "Desliza para seguir leyendo ↓";
    if (ticket) hint.classList.add("reading-hint-ticket");
    reader.after(hint);

    let pending = false;
    let overflowing = false;
    function updateVisibility() {
      hint.classList.toggle("is-visible", overflowing && reader.scrollTop <= 1);
    }
    function measure() {
      pending = false;
      overflowing = reader.clientHeight > 0 && reader.scrollHeight > reader.clientHeight + 2 &&
        /auto|scroll/.test(getComputedStyle(reader).overflowY);
      if (overflowing && !ticket) {
        hint.style.left = `${reader.offsetLeft + reader.offsetWidth / 2}px`;
        hint.style.top = `${reader.offsetTop + reader.clientHeight - 3}px`;
      }
      updateVisibility();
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
    reader.addEventListener("scroll", updateVisibility, { passive: true });
  }
}
