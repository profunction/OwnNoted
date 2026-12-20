// Move the wheel to the next scrollable ancestor when an inner panel is at its edge.
document.addEventListener("wheel", event => {
  if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey ||
      event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

  const page = document.scrollingElement;
  const down = event.deltaY > 0;
  let atInnerEdge = false;
  for (const node of event.composedPath()) {
    if (!(node instanceof HTMLElement)) continue;
    const isPage = node === page;
    const isDialog = node instanceof HTMLDialogElement;
    const max = node.scrollHeight - node.clientHeight;
    const scrollable = isPage || /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY);
    if (max > 1 && scrollable) {
      const canScroll = down ? node.scrollTop < max - 1 : node.scrollTop > 1;
      if (canScroll) {
        if (atInnerEdge) {
          const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
            event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? node.clientHeight : 1;
          event.preventDefault();
          node.scrollTop += event.deltaY * unit;
        }
        return;
      }
      atInnerEdge = true;
    }
    if (isDialog || isPage) return;
  }
}, { passive: false });
