import { afterEach, describe, expect, it, vi } from 'vitest';
import { auctionShareText, cardFileName, cardUrl, copyText, whatsappUrl } from '../share';

const lot = (extra) => ({ artwork: { title: 'Mohini on a Swing' }, profile: { displayName: 'Raja Ravi Varma' }, ...extra });

describe('sharing', () => {
  it('names the card file after the work', () => {
    expect(cardFileName('Fuji from Kanaya on the Tōkaidō')).toBe('artbid-fuji-from-kanaya-on-the-tokaido.png');
    expect(cardFileName('***')).toBe('artbid-artwork.png');
  });

  it('says what is happening to the lot', () => {
    expect(auctionShareText(lot({ status: 'live' }))).toBe('Bidding is live on “Mohini on a Swing” by Raja Ravi Varma at ArtBid');
    expect(auctionShareText(lot({ status: 'scheduled' }))).toContain('goes under the hammer soon');
    expect(auctionShareText(lot({ status: 'ended', winner: { id: 'u1' } }))).toContain('sold at auction');
    expect(auctionShareText(lot({ status: 'ended', winner: { id: 'u1' } }), { isWinner: true })).toBe(
      'I just won “Mohini on a Swing” by Raja Ravi Varma at auction on ArtBid!'
    );
  });

  it('builds the card and WhatsApp links', () => {
    expect(cardUrl('auctions', 'abc')).toBe('/api/card?type=auctions&id=abc&format=story');
    expect(whatsappUrl('Look', 'https://x.test/a')).toBe('https://wa.me/?text=Look%20https%3A%2F%2Fx.test%2Fa');
  });

  describe('copying the link', () => {
    const original = { clipboard: navigator.clipboard, execCommand: document.execCommand };
    const stub = (clipboard, execCommand) => {
      Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
      document.execCommand = execCommand;
    };
    afterEach(() => stub(original.clipboard, original.execCommand));

    it('uses the clipboard when it can', async () => {
      const writeText = vi.fn().mockResolvedValue();
      const execCommand = vi.fn();
      stub({ writeText }, execCommand);
      await expect(copyText('https://artbid.example/a/1')).resolves.toBe(true);
      expect(writeText).toHaveBeenCalledWith('https://artbid.example/a/1');
      expect(execCommand).not.toHaveBeenCalled();
    });

    it('falls back to a field inside the dialog, then gives focus back', async () => {
      const dialog = document.createElement('dialog');
      const button = document.createElement('button');
      dialog.append(button);
      document.body.append(dialog);
      button.focus();
      let copiedFrom = null;
      stub({ writeText: vi.fn().mockRejectedValue(new Error('blocked')) }, (command) => {
        copiedFrom = { command, value: dialog.querySelector('textarea')?.value };
        return true;
      });

      await expect(copyText('https://artbid.example/a/1', dialog)).resolves.toBe(true);
      expect(copiedFrom).toEqual({ command: 'copy', value: 'https://artbid.example/a/1' });
      expect(dialog.querySelector('textarea')).toBeNull();
      expect(document.activeElement).toBe(button);
      dialog.remove();
    });

    it('says so when nothing could copy', async () => {
      stub(undefined, () => false);
      await expect(copyText('https://artbid.example/a/1')).resolves.toBe(false);
    });
  });
});
