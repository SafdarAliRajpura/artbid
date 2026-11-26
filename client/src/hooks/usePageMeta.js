import { useEffect } from 'react';

const SITE = 'ArtBid';

function setMeta(selector, attr, value) {
  if (!value) return;
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    const [, key, name] = /\[(\w+)="([^"]+)"\]/.exec(selector);
    tag.setAttribute(key, name);
    document.head.appendChild(tag);
  }
  tag.setAttribute(attr, value);
}

/**
 * Page-specific title and description once data has loaded ("Ink & Ember by Zoya Merchant ·
 * ArtBid" instead of "Artwork · ArtBid"). Helps tabs, bookmarks, history and search results.
 * Link previews in chat apps are served separately (see client/api/share.js), since their
 * crawlers don't run JavaScript.
 */
export function usePageMeta({ title, description } = {}) {
  useEffect(() => {
    if (title) document.title = `${title} · ${SITE}`;
    if (description) {
      const text = description.length > 160 ? `${description.slice(0, 157)}…` : description;
      setMeta('meta[name="description"]', 'content', text);
      setMeta('meta[property="og:description"]', 'content', text);
    }
    if (title) setMeta('meta[property="og:title"]', 'content', `${title} · ${SITE}`);
  }, [title, description]);
}
