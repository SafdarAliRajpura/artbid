import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, Skeleton } from '@/components/ui';
import { cardFileName, cardUrl, copyText, pageUrl, whatsappUrl } from './share';

/**
 * The share sheet: a preview of the lot's story card, then the ways to send it on. The card is
 * fetched once and that same image is previewed, shared and saved. Feedback stays inside the
 * sheet: toasts render outside it, where an open modal dialog hides them.
 */
export function ShareSheet({ open, onClose, type, id, title, heading = 'Share', text }) {
  const [card, setCard] = useState({ status: 'idle', blob: null, url: null });
  const [sharing, setSharing] = useState(false);
  // 'idle' | 'copied' | 'manual' (copying was blocked: show the link to copy by hand)
  const [copyState, setCopyState] = useState('idle');
  const [notice, setNotice] = useState('');
  const linkField = useRef(null);
  const link = pageUrl(type, id);

  useEffect(() => {
    if (open) return;
    setCopyState('idle');
    setNotice('');
  }, [open]);

  useEffect(() => {
    if (copyState === 'manual') linkField.current?.select();
    if (copyState !== 'copied') return undefined;
    const timer = setTimeout(() => setCopyState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [copyState]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    let objectUrl = null;
    setCard({ status: 'loading', blob: null, url: null });
    fetch(cardUrl(type, id), { signal: controller.signal })
      .then((response) => {
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('No card');
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setCard({ status: 'success', blob, url: objectUrl });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setCard({ status: 'error', blob: null, url: null });
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, type, id]);

  const file = card.blob ? new File([card.blob], cardFileName(title), { type: card.blob.type || 'image/png' }) : null;
  const canShareFile = Boolean(file && navigator.canShare?.({ files: [file] }));
  const canShare = typeof navigator.share === 'function';

  async function share() {
    setSharing(true);
    setNotice('');
    try {
      // With the card attached when the device allows it; the link goes in the message either way
      await navigator.share(canShareFile ? { files: [file], title, text: `${text}\n${link}` } : { title, text, url: link });
    } catch (err) {
      if (err?.name !== 'AbortError') setNotice("Couldn't open sharing on this device. Copy the link instead.");
    } finally {
      setSharing(false);
    }
  }

  async function copy(event) {
    const copied = await copyText(link, event.currentTarget.closest('dialog') ?? undefined);
    setCopyState(copied ? 'copied' : 'manual');
    if (copied) setNotice('');
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={heading}
      description="A card made for stories and chats, with a link back to this page."
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex justify-center">
        {card.status === 'success' ? (
          <img
            src={card.url}
            alt={`Share card for ${title}`}
            className="aspect-[9/16] h-[min(52vh,26rem)] rounded-lg object-contain shadow-frame motion-safe:animate-fade-in"
          />
        ) : card.status === 'error' ? (
          <p className="rounded-lg border border-line px-4 py-8 text-center text-sm text-fg-muted">
            The card couldn't be drawn just now. The link below still works.
          </p>
        ) : (
          <Skeleton className="aspect-[9/16] h-[min(52vh,26rem)] rounded-lg" />
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        {canShare && (
          <Button onClick={share} loading={sharing} disabled={card.status === 'loading'} className="col-span-2">
            Share…
          </Button>
        )}
        <Button
          as="a"
          variant="secondary"
          href={card.url ?? undefined}
          download={cardFileName(title)}
          disabled={card.status !== 'success'}
          aria-disabled={card.status !== 'success' || undefined}
          className={card.status !== 'success' ? 'pointer-events-none opacity-50' : undefined}
        >
          Save image
        </Button>
        <Button variant="secondary" onClick={copy}>
          {copyState === 'copied' ? (
            <>
              <svg viewBox="0 0 20 20" className="size-4 text-success" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 10.5 3.5 3.5 7.5-8" />
              </svg>
              Copied
            </>
          ) : (
            'Copy link'
          )}
        </Button>
        <Button as="a" variant="secondary" href={whatsappUrl(text, link)} target="_blank" rel="noopener noreferrer" className="col-span-2">
          Send on WhatsApp
        </Button>
      </div>

      {copyState === 'manual' && (
        <div className="mt-4">
          <label htmlFor={`share-link-${id}`} className="text-sm text-fg-muted">
            Copying was blocked here. Select the link and copy it yourself:
          </label>
          <input
            ref={linkField}
            id={`share-link-${id}`}
            readOnly
            value={link}
            onFocus={(event) => event.target.select()}
            className="mt-2 h-11 w-full rounded-md border border-line-strong bg-surface-sunken px-3.5 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
        </div>
      )}
      <p aria-live="polite" className={notice ? 'mt-3 text-sm text-fg-muted' : 'sr-only'}>
        {notice || (copyState === 'copied' ? 'Link copied' : '')}
      </p>
    </Dialog>
  );
}
