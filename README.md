<div align="center">

<img src="docs/screenshots/hero.jpg" alt="ArtBid homepage: the Night Gallery, a dark exhibition room with spot-lit framed artworks around the headline 'Original art, won in real time.'" width="100%" />

# ArtBid

**Original art, won in real time.**

A live auction house for digital art. Artists hang their work and run timed auctions. Collectors walk a 3D gallery, bid live and win with a single click.

[![Live demo](https://img.shields.io/badge/Live_demo-artbid--tau.vercel.app-c9a24d?style=for-the-badge)](https://artbid-tau.vercel.app)

![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb) ![Vite](https://img.shields.io/badge/Vite_6-1e1e2e?logo=vite&logoColor=ffd62e) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-0f172a?logo=tailwindcss&logoColor=38bdf8) ![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white) ![Node.js](https://img.shields.io/badge/Node_20+-1b2b1b?logo=nodedotjs&logoColor=5fa04e) ![Express](https://img.shields.io/badge/Express_5-222222?logo=express&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-10261b?logo=mongodb&logoColor=47a248) ![Socket.IO](https://img.shields.io/badge/Socket.IO-111111?logo=socketdotio&logoColor=white) ![Tests](https://img.shields.io/badge/tests-187_passing-2e7d32)

[Live demo](https://artbid-tau.vercel.app) · [Highlights](#highlights) · [Screenshots](#screenshots) · [Run it locally](#getting-started)

</div>

---

## Contents

- [Demo](#demo)
- [Highlights](#highlights)
- [Screenshots](#screenshots)
- [Features](#features)
- [Architecture](#architecture)
- [How bidding stays correct](#how-bidding-stays-correct)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Credits](#credits)

## Demo

<div align="center">
<img src="docs/screenshots/demo.gif" alt="Animated tour: the homepage spotlight following the cursor, walking the 3D gallery from painting to painting, the gallery doors opening onto an auction room, and the artwork turning in its 3D frame" width="100%" />
</div>

> The API runs on Render's free tier, so the first visit after a quiet spell can take about 30 seconds while the server wakes up.

## Highlights

<table>
  <tr>
    <td width="33%" valign="top"><b>A real 3D gallery</b><br/>A WebGL hall built with three.js. Walk it with the mouse or keyboard, step up to a painting and bid from the wall.</td>
    <td width="33%" valign="top"><b>Live, race-safe bidding</b><br/>Socket.IO updates, a server-synced countdown and anti-sniping. Atomic updates mean two bids can never both win.</td>
    <td width="33%" valign="top"><b>Auction-room theatre</b><br/>A 3D saleroom where paddles rise from the seats, a draggable gold frame, a rolling price and a burning countdown fuse.</td>
  </tr>
  <tr>
    <td valign="top"><b>Designed like a museum</b><br/>The Night Gallery homepage, sign-in scenes animated in code, a light-switch theme toggle, gallery-door transitions and smooth motion on every page.</td>
    <td valign="top"><b>Built for both sides</b><br/>An artist studio with a sales chart, a collector "My bids" board, notifications and a 3D winner reveal.</td>
    <td valign="top"><b>Production-minded</b><br/>Session revocation, private emails, rate limits, CSP, fast loads on slow networks, accessible UI and 187 automated tests.</td>
  </tr>
</table>

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/3d-gallery-tour.jpg" alt="3D gallery: a spot-lit painting up close with its info card" /><p align="center"><sub><b>3D gallery</b>: step up to any work and bid from the wall</sub></p></td>
    <td width="50%"><img src="docs/screenshots/auction-room.jpg" alt="Auction room with the artwork turned in a 3D gold frame" /><p align="center"><sub><b>Auction room</b>: drag to turn the 3D frame, bid live</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/auctions.jpg" alt="Auction floor with stats, tabs and a featured lot" /><p align="center"><sub><b>Auction floor</b>: live stats, featured lot, bid stream</sub></p></td>
    <td><img src="docs/screenshots/studio.jpg" alt="Artist studio dashboard with greeting, quick actions and key numbers" /><p align="center"><sub><b>Artist studio</b>: quick actions, key numbers, sales chart</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/saleroom.jpg" alt="3D saleroom: rows of red seats facing a stage with the lot on an easel, the auctioneer's podium and a big screen showing the price and clock, with the bid panel beside it" /><p align="center"><sub><b>3D saleroom</b>: take a seat and bid as paddles rise around you</sub></p></td>
    <td><img src="docs/screenshots/how-it-works.jpg" alt="How it works: a framed painting under a spotlight in a 3D corridor, with a live price card, a raised paddle and the step 'Raise your paddle'" /><p align="center"><sub><b>How it works</b>: scroll through an auction in 3D</sub></p></td>
  </tr>
</table>

<details>
<summary><b>More screenshots</b>: gallery, artist page, my bids, notifications, sign in and sign up, theme switch, loading screens</summary>
<br/>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/gallery.jpg" alt="Gallery page with an exhibition hero and a spot-lit gold frame" /><p align="center"><sub><b>Gallery</b>: exhibition layout with mediums as rooms</sub></p></td>
    <td width="50%"><img src="docs/screenshots/artist-profile.jpg" alt="Artist profile with a studio header, statement and stats" /><p align="center"><sub><b>Artist profile</b>: the studio of Zoya Merchant</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/my-bids.jpg" alt="My bids with a summary and colour-coded bid cards" /><p align="center"><sub><b>My bids</b>: leading, outbid, won, at a glance</sub></p></td>
    <td><img src="docs/screenshots/notifications.jpg" alt="Notifications timeline grouped by day" /><p align="center"><sub><b>Notifications</b>: a timeline grouped by day</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/3d-gallery.jpg" alt="The full 3D gallery hall with framed works on both walls" /><p align="center"><sub><b>The 3D hall</b>: the newest works under spotlights</sub></p></td>
    <td><img src="docs/screenshots/theme-switch.jpg" alt="Theme switch caught mid-way: a ring of gold light sweeps across the homepage as the cream day theme gives way to night" /><p align="center"><sub><b>Theme switch</b>: the lights go down in a ring of gold</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/sign-in.jpg" alt="Sign-in page: an evening auction room with a collector holding paddle 27 under a spotlight, beside the sign-in form" /><p align="center"><sub><b>Sign in</b>: "The Evening Sale", animated in code</sub></p></td>
    <td><img src="docs/screenshots/sign-up.jpg" alt="Sign-up page for artists: a painter at an easel, seen from behind, laying vermilion and gold strokes on a canvas beside the form" /><p align="center"><sub><b>Sign up</b>: the painter at work, drawn live in code</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/loading-screen.jpg" alt="Loading screen: a gold line has drawn two thirds of a picture frame hanging from a nail, with the ArtBid wordmark inside and 66% below" /><p align="center"><sub><b>Loading screen</b>: the frame is drawn as the app really loads</sub></p></td>
    <td><img src="docs/screenshots/page-loader.jpg" alt="In-app page loader: a gold segment tracing a small frame above the words Loading artist" /><p align="center"><sub><b>Page loader</b>: the same motif while a page fetches data</sub></p></td>
  </tr>
</table>

</details>

## Features

### For collectors

- **Auction floor:** live, upcoming and results tabs, a featured lot, live stats ("next hammer in…"), a stream of incoming bids, and "closing soon" markers.
- **Auction rooms:** a draggable 3D frame, an odometer-style rolling price, a countdown fuse, quick bids, haptics on outbid and opt-in sound.
- **3D saleroom** (`?view=3d` on any auction, shareable): the lot on an easel, the auctioneer's podium and a big screen with the price and clock. Every live bid raises a numbered paddle from a seat (yours in gold), and the hammer dims the house when the lot sells. The bid panel floats beside the room, or sits in a sheet on phones.
- **My bids:** where you stand (leading, outbid, won, committed), colour-coded cards and a one-tap "Bid again".
- **Bidders by name:** bids, leaders and winners show the bidder's display name and avatar. Emails and account ids never leave the server.
- **Notifications:** a timeline grouped by day, live toasts, and a 3D winner reveal with light rays and confetti.

### For artists

- **Studio dashboard:** a greeting with quick actions, key numbers (sold, live, bids received, total raised) and an accessible sales chart.
- **Profile and portfolio:** avatar, cover, statement and links. The public studio page shows live auctions and a salon-style portfolio.
- **Uploads and auctions:** artworks are auto-optimised to WebP. Auctions can start now or be scheduled, and can be cancelled before they start.

### Exploring the art

- **3D gallery** (`/virtual-gallery`): drag to look around, scroll or use W A S D to walk, click a frame to step closer.
- **The Night Gallery homepage:** a salon hang lit by a spotlight that follows the cursor, a walkable gallery wall, the artist of the week and a live ticker.
- **Gallery page:** mediums as "rooms", a salon wall with depth parallax, quick view, and a full-screen viewer with deep zoom and "view in a room".
- **How it works** (`/how-it-works`): a scroll-driven 3D walk down a gallery corridor through four stations: discover, follow, bid and win. The frame lifts off the wall to a SOLD stamp and confetti. A progress rail jumps between stations, and the full rules sit below.
- **Curated exhibitions**, shared-element transitions where the artwork glides into its page, and **gallery doors** for the big entrances.
- **Loading screen, "The Hanging":** a single gold line draws a picture frame as the app loads. The frame hangs from a nail and swings toward your cursor, a spotlight follows the pointer, and dust drifts through the light. Page loads inside the app use the same motif.
- **Sign in and sign up as art:** a minimal split card with a scene animated on a canvas beside the form.
  - **Sign in, "The Evening Sale":** an evening auction room where a collector waits with paddle 27. The spotlight breathes, dust drifts through the beam and light moves over the gold.
  - **Collectors joining:** a visitor studies a painting under a gallery spotlight.
  - **Artists joining:** a painter at the easel lays the piece down stroke by stroke. The arm follows the brush, the painter steps back to look, then starts again.
  - The paintings themselves are generative oil marbling rendered in code.
- **Day and night, like a light switch:** switching to day blooms the lit room out of the toggle behind a ring of gold light. Switching to night shrinks it back in (View Transitions API).
- **Smooth motion everywhere:**
  - each page settles in as it opens, and a gold bar shows while the next page loads
  - cards, lists and sections cascade in as they scroll into view, in every browser
  - images fade in as they load
  - the mobile menu slides open and closed
- **Accessible:** all motion respects reduced-motion (content is never left hidden), and pages are AA-contrast and keyboard-accessible.

### Under the hood

- **Real-time:** Socket.IO for bids, extensions, results and viewer counts, a server-synced clock and a polling fallback.
- **Security:**
  - session revocation on sign-out (JWT `jti` deny-list)
  - bidders shown by display name; emails and account ids are never sent to other users
  - per-account login limits
  - hardened sockets and upload format checks
  - zod validation, CSP and security headers
- **Reliability:** cold starts never sign users out, idempotent requests retry, and stale chunks reload after a deploy.
- **Honest loading:** the boot loader's progress follows real milestones (page, fonts, app code, layout, session check) and creeps slowly in between, never past the next one. It weighs about 9.5 KB with no libraries, runs before the app bundle arrives, and falls back to a simple fade for reduced motion or low-end devices.
- **Fast on slow connections:**
  - the boot loader starts each page's first API requests before the app code arrives, and the app reuses those responses
  - self-hosted Latin-only fonts (about 125 KB, no third-party font requests)
  - common pages are prefetched when the browser is idle, skipped on data saver and 2G
  - 3D scenes load only when needed and pause off screen
- **Performance and SEO:**
  - lazy routes (three.js loads only on the 3D pages) and responsive images
  - dynamic titles and Open Graph previews
  - `robots.txt`, a live `sitemap.xml` and real 404s
- **Trust pages:** About, How bidding works, Terms and Privacy (drafts).

## Architecture

```mermaid
flowchart LR
    user(["Collector or artist<br/>browser"])

    subgraph vercel["Vercel"]
        spa["React 19 SPA<br/>Vite · Tailwind · three.js"]
        edge["Serverless helpers<br/>share previews · sitemap"]
    end

    subgraph render["Render"]
        api["Express 5 REST API<br/>auth · artworks · auctions · bids"]
        io["Socket.IO server<br/>rooms · live bids · results"]
        engine["Auction engine<br/>lifecycle · anti-sniping · winners"]
    end

    db[("MongoDB Atlas")]
    cdn[("Cloudinary<br/>images")]
    mail["Email<br/>Nodemailer"]

    user -- "pages" --> spa
    user -- "/api (proxied, first-party cookies)" --> api
    user <-- "WebSocket" --> io
    spa -.-> edge
    api --> engine
    io --> engine
    engine --> db
    api --> db
    api --> cdn
    engine --> mail
```

## How bidding stays correct

```mermaid
sequenceDiagram
    autonumber
    participant A as Collector A
    participant B as Collector B
    participant API as API
    participant DB as MongoDB
    participant Room as Auction room (Socket.IO)

    A->>API: Bid ₹50,000
    B->>API: Bid ₹50,000 (same moment)
    API->>DB: Atomic update: open on DB clock and amount ≥ price + increment
    DB-->>API: A matches and wins the write
    API->>DB: Same update for B
    DB-->>API: No match (price already moved)
    API-->>B: 409 with the new minimum bid
    API-->>A: Bid accepted
    API->>Room: auction:bid (bidder name, new price, maybe extended end)
    Room-->>A: You're leading
    Room-->>B: You've been outbid
```

1. Every bid amount is unique per auction (MongoDB unique index).
2. A bid is applied with a single atomic update that only matches if the auction is open **on the database clock** and the amount is at least `current price + increment`.
3. A losing concurrent bid is removed and the bidder gets `409` with the new minimum.
4. Closing flips the status atomically; the highest bidder at that instant is the winner, exactly once.

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 19, Vite 6, React Router 7, Tailwind CSS 4, three.js, Axios, Socket.IO client |
| Server | Node 20+, Express 5, Mongoose 8, Socket.IO 4, zod, JWT (httpOnly cookie), Multer, sharp, Nodemailer |
| Data | MongoDB (local or Atlas), Cloudinary (optional image storage) |
| Tests | Vitest 5, Supertest, mongodb-memory-server, Testing Library (server 54, client 133) |

## Getting started

```bash
npm run install:all
cp server/.env.example server/.env      # set MONGODB_URI and JWT_SECRET
cp client/.env.example client/.env
npm run seed                            # demo artists, artworks, auctions, bids
npm run dev                             # API :5000 · client :5173
```

**Demo accounts** (password `Password@123`)

| Role | Email |
|---|---|
| Artist | meera@artbid.test, arjun@artbid.test, zoya@artbid.test |
| Collector | rohan@artbid.test, aisha@artbid.test |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and client with hot reload |
| `npm run seed` | Reset the database with demo data (local databases only, unless `SEED_ALLOW_REMOTE=yes`) |
| `npm test` | Server and client test suites |
| `npm run race-test --prefix server` | Fires 20 simultaneous bids at a running server and checks consistency |
| `npm run build` | Production build of the client |

## Project structure

```
server/src    config · models · validators · middleware · controllers · routes
              services (auction engine, lifecycle, notifications, storage, email) · sockets · scripts
server/tests  auth · session · bidding · lifecycle · sockets · privacy · rate limits · hardening · image processing
client/src    components/ui (design system) · layouts · context · hooks · lib
              features: artworks · auctions · artists · auth (sign-in scenes drawn in code) · exhibitions
                        gallery · home · journey (how it works, 3D walk) · notifications · saleroom (3D hall)
                        studio · users · virtual-gallery (three.js scene) · transitions (gallery doors)
              pages: home · gallery · artworks · auctions · artists · exhibitions · studio · bids
                     notifications · auth · info (about, how it works, terms, privacy) · virtual-gallery
client/public boot-loader.js (the loading screen's motion, progress and early API requests; runs before the app)
              auth/ (the sign-in picture and the paintings used by the sign-up scenes)
client/api    serverless helpers on Vercel (share previews, sitemap)
docs          README screenshots and demo
```

## Deployment

Client on **Vercel** (it proxies `/api` to the API, so cookies stay first-party), API with Socket.IO on **Render**, database on **MongoDB Atlas**, images on **Cloudinary**. See `render.yaml` and `client/vercel.json`.

## Credits

Built by [SafdarAliRajpura](https://github.com/SafdarAliRajpura) as an internship project at **Brainy Beam**.

Seed artwork images come from [Lorem Picsum](https://picsum.photos) (Unsplash photographers) and are used for demonstration only.
