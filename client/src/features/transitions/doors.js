/** A tiny event bus so any link can ask the layout's <GalleryDoors /> to play the doors. */
const EVENT = 'artbid:doors';

export function requestDoors(to) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { to } }));
}

export function onDoorsRequest(handler) {
  const listener = (event) => handler(event.detail.to);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** Plain clicks only: let modified clicks (new tab, etc.) behave like normal links. */
export function isPlainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
