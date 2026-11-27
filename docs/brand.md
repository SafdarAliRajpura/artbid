# ArtBid brand guide

<p align="center"><img src="brand/artbid-mark-dark-bg.svg" width="120" alt="ArtBid brush monogram" /></p>

## The mark: brush monogram

An **"A" painted in two confident brush strokes**, crossed by a **gold signature swash**.

- **The two strokes** are the artist's hand: one rises and one falls, each tapered like a loaded brush lifting off the canvas.
- **The swash** is the signature at the bottom of a canvas. It also echoes the gold brushstroke under "won" on the homepage, and it reads as the strike of a winning bid.
- **No clip-art tropes:** no palette, easel, paint splash or gavel. The mark is one letter, painted, and signed.

The strokes are real vector shapes. They were generated as pressure-tapered brush strokes with a soft edge wobble, then smoothed so they stay crisp at any size. The sources are [`brand/logo-generator.py`](brand/logo-generator.py) and [`brand/build-mark.py`](brand/build-mark.py).

## Lockups

| Use | What to show |
|---|---|
| Navigation bar, footer | Mark + wordmark, side by side. The mark is about 1.2× the cap height of the text. |
| Browser tab, app icon | Mark alone on a Gallery Ink tile ([`favicon.svg`](../client/public/favicon.svg), 32 px PNG, 180 px Apple touch icon). |
| Banners, share images, print | Mark + wordmark, large ([`og-default.png`](../client/public/og-default.png)). |
| Loading screen | The mark hangs as the "artwork" inside the frame that the gold line draws. |

**Clear space:** keep at least the height of the swash's thickest point clear on every side.

**Minimum size:** 16 px for the mark alone, and 24 px tall for the full lockup.

**Don't:**
- stretch or rotate the mark
- recolour the swash with anything but a Gilt tone
- put the mark on a busy part of an artwork without a dark or light panel behind it

Standalone files:
- [`artbid-mark-dark-bg.svg`](brand/artbid-mark-dark-bg.svg) (ivory and gold, for dark backgrounds)
- [`artbid-mark-light-bg.svg`](brand/artbid-mark-light-bg.svg) (ink and deep gilt, for light backgrounds)
- [`artbid-mark-mono.svg`](brand/artbid-mark-mono.svg) (single colour: `currentColor`)
- [`artbid-mark-tile.svg`](brand/artbid-mark-tile.svg) (app-icon tile)

## Colour

Four colours. They are neutral enough that the artwork stays the hero, and warm enough to feel like a gallery.

| Name | Hex | Role |
|---|---|---|
| **Gallery Ink** | `#0b0b0d` | Night canvas, ink strokes on light backgrounds |
| **Gesso** | `#f3eee3` | Ivory paper, ink strokes on dark backgrounds, body text at night |
| **Gilt** | `#c9a24d` night · `#7a5a1a` day | The signature swash, "Bid" in the wordmark, accents and calls to action |
| **Vermilion** | `#b4432e` | Used sparingly: the artist's-seal red, for rare emphasis such as print collateral or a "sold" stamp. It never touches the logo itself. |

Gilt shifts to the deeper `#7a5a1a` in the day theme, so the swash and accents keep their contrast on paper. The site's tokens (`--accent`) already do this, and the `LogoMark` component follows them automatically.

## Typography

| Role | Typeface | Notes |
|---|---|---|
| Wordmark and display | **Cormorant Garamond** 600, with its italic | A high-contrast Garamond: literary and gallery-like. "Art" is roman and "*Bid*" is italic in Gilt, so the word itself has a painted flourish. |
| Interface and body | **Inter** 400–600 | A neutral, very readable sans that stays out of the artwork's way. |

Both are already loaded by the site, so the new logo adds no font weight.

## In code

```jsx
import { Logo, LogoMark } from '@/components/brand/Logo';

<Logo />                                  // mark + wordmark (inherits day/night colours)
<LogoMark className="w-10" title="ArtBid" /> // the mark alone
```

The ink strokes use `currentColor` and the swash uses `var(--accent)`, so the mark adapts to the theme. In a `group`, hovering brightens the swash and nudges it 1.5 px, as if the signature was just written.
