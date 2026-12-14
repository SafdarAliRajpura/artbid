<div align="center">

<img src="docs/screenshots/hero.jpg" alt="ArtBid homepage: the Night Gallery, a dark exhibition room with spot-lit framed artworks around the headline 'Original art, won in real time.'" width="100%" />

# ArtBid

**Original art, won in real time.**

A live auction house for original art. Artists hang their work and run timed auctions. Collectors walk a 3D gallery, bid live, win with a single click and pay through Razorpay.

[![Live demo](https://img.shields.io/badge/Live_demo-artbid--tau.vercel.app-c9a24d?style=for-the-badge)](https://artbid-tau.vercel.app)

![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb) ![Vite](https://img.shields.io/badge/Vite_6-1e1e2e?logo=vite&logoColor=ffd62e) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-0f172a?logo=tailwindcss&logoColor=38bdf8) ![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white) ![Node.js](https://img.shields.io/badge/Node_20+-1b2b1b?logo=nodedotjs&logoColor=5fa04e) ![Express](https://img.shields.io/badge/Express_5-222222?logo=express&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-10261b?logo=mongodb&logoColor=47a248) ![Socket.IO](https://img.shields.io/badge/Socket.IO-111111?logo=socketdotio&logoColor=white) ![Razorpay](https://img.shields.io/badge/Razorpay-0c2451?logo=razorpay&logoColor=3395ff) ![Tests](https://img.shields.io/badge/tests-381_passing-2e7d32)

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
    <td valign="top"><b>Win, pay, done</b><br/>Winners pay through Razorpay Checkout. Signatures are checked on the server, webhooks confirm it, and buyer and artist are told the moment it's paid.</td>
    <td valign="top"><b>Production-minded</b><br/>Session revocation, private emails, rate limits, CSP, a spam-proof contact form, fast loads on slow networks and 381 automated tests.</td>
  </tr>
  <tr>
    <td colspan="3" valign="top"><b>An admin control room</b><br/>A dashboard built in 3D: a vault door swings open to let you in, daily sales are painted as one gold brushstroke, a week of lights shows when people bid, collectors form a constellation of live bids, auction lots stand round a brass clock at the hour they close, each sale rolls to its artist as a gold coin and lands as a receipt with a wax seal, and the system's health hangs as paintings in a gallery. Behind it: a search-everything palette, detail panels, users, auctions, artworks, payments and refunds, homepage curation, a site banner, payment reminders, CSV export and a system health page, with every action logged.</td>
  </tr>
  <tr>
    <td colspan="3" valign="top"><b>An AI curator</b><br/>Powered by Google Gemini. Upload a photo and it drafts title ideas, a description, the medium and tags for you to edit. Every artwork gets a curator's note on what to look at, with its palette and mood. Collectors can ask the gallery in plain English ("calm blue seascapes under ₹30,000, closing today") and see what it understood and why each work matched. On every artwork, collectors can ask the AI guide questions about it in their own language, and read its description and note in Hindi, Gujarati, Marathi, Tamil or Bengali. Artists get a price guide from what similar works really sold for.</td>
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
  <tr>
    <td><img src="docs/screenshots/payment.jpg" alt="Payment page: the won artwork Paper Cities in a gold frame beside its winning bid of ₹16,000, an Awaiting payment badge and a Pay ₹16,000 button secured by Razorpay" /><p align="center"><sub><b>Payment</b>: the winner pays through Razorpay</sub></p></td>
    <td><img src="docs/screenshots/contact.jpg" alt="Contact page: three steps on the left and a form on the right with name, email, topic chips, reference and message" /><p align="center"><sub><b>Contact</b>: a form that lands in the inbox, Reply-To the sender</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/about.jpg" alt="About page: the first of five framed works on a gallery wall, in a gold frame beside the caption 01, Why we built it: Art deserves a moment, with chapter marks along the top and a velvet rope on the floor" /><p align="center"><sub><b>About</b>: scroll down to walk sideways along a gallery wall, one framed work per chapter</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/ai-ask.jpg" alt="Ask the gallery: the question calm blue seascapes under 45000 read as Calm blue seascapes under ₹45,000 with blue and Under ₹45,000 chips, above eight matching works led by The Great Wave off Kanagawa, each with a gold line saying why it matched" /><p align="center"><sub><b>Ask the gallery</b>: search in plain English, see why each work matched</sub></p></td>
    <td><img src="docs/screenshots/ai-note.jpg" alt="Curator's note on The Great Wave off Kanagawa: a short AI-written reading of the claw-like crests and deep Prussian blues, with four palette swatches and the mood dramatic, tense" /><p align="center"><sub><b>Curator's note</b>: what to look at, its palette and mood</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/ai-draft.jpg" alt="Upload form after Draft from my image: title ideas Three Tall Poplars, Azure River Bank and Pink Morning Trees, with the title, medium, description and tags filled in from the photo of a poplar painting" /><p align="center"><sub><b>AI draft</b>: title ideas, description, medium and tags from the photo</sub></p></td>
    <td><img src="docs/screenshots/ai-price.jpg" alt="Auction form with a price guide: from 15 painting sales, most sold for ₹21,500 to ₹31,000, middle ₹26,000, suggesting an opening bid of ₹17,000 with a Use ₹17,000 button" /><p align="center"><sub><b>Price guide</b>: an opening bid from what similar works sold for</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/ai-ask-work.jpg" alt="Ask about this work on The Great Wave off Kanagawa: the question Where would it look good at home? answered by the AI guide with ideas for walls and light, and three follow-up questions to tap" /><p align="center"><sub><b>Ask about this work</b>: a chat with an AI guide that has looked at the piece</sub></p></td>
    <td><img src="docs/screenshots/ai-hindi.jpg" alt="The Great Wave's page read in Hindi: a Read in switch with English, Hindi, Gujarati, Marathi, Tamil and Bengali, and the description and curator's note shown in Hindi" /><p align="center"><sub><b>Read it in Hindi</b>: description and note in five Indian languages</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin.jpg" alt="Admin dashboard: The Brushstroke, daily sales painted as one stroke of thick gold paint on a dark linen canvas under a brass picture light, with pencilled dates and amounts, beside a live activity feed" /><p align="center"><sub><b>Admin dashboard</b>: daily sales painted as one gold brushstroke</sub></p></td>
    <td><img src="docs/screenshots/admin-live.jpg" alt="Admin live floor: three live auctions as framed artworks on lit plinths in 3D with their prices and bid counts, a tooltip over one lot, and a feed of recent bids" /><p align="center"><sub><b>Live floor</b>: every live auction on a plinth that pulses with each bid</sub></p></td>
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

<details>
<summary><b>Admin dashboard</b>: the 3D views (vault door, Brushstroke, bid hours, podium, constellation, auction clock, money flow, gallery lights, inspection), sale receipts, detail panels, search, time-lapse, homepage curation, health, banner, and every list</summary>
<br/>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-door.jpg" alt="A round gold vault door with a spoked wheel and rivets, swinging open on its hinge toward the viewer" /><p align="center"><sub><b>Vault door</b>: the entrance, once per session</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin-hours.jpg" alt="Bid hours: a week of lights on a dark table, days Monday to Sunday down the left and hours along the front, bigger and brighter lights for busier hours; the busiest, Wednesdays 3 to 4 pm with 8 bids, is lifted with its row and column picked out" /><p align="center"><sub><b>Bid hours</b>: when people bid, one light per hour of the week</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-constellation.jpg" alt="The bid constellation: glowing stars for collectors and small framed artworks for lots, joined by gold lines, beside the live feed of bids" /><p align="center"><sub><b>Constellation</b>: who bids on what, with live streaks</sub></p></td>
    <td><img src="docs/screenshots/admin-receipts.jpg" alt="Payments as receipt cards grouped under Last 7 days and November with each group's total: a gilt-framed artwork, the artist and buyer, the total in gold below a dashed tear-off line, and a round gold wax seal stamped Paid" /><p align="center"><sub><b>Sale receipts</b>: every payment, with a wax seal for paid, refunded or failed</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/admin-clock.jpg" alt="The auction clock: a brass 24-hour dial lying in 3D with Midnight at the top and Noon at the bottom, small framed artworks standing on gold pins round three rings, a glowing gold hand pointing at Now 8:24 am with a beam of light sweeping ahead of it, and a tooltip over one lot reading Poplars by Claude Monet, opens in 1d 11h, Wed 9, 8:09 pm, starts at 22,000 rupees" /><p align="center"><sub><b>Auction clock</b>: every lot at the hour it closes; the hand points at now and the soonest glow warmest</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-moneyflow.jpg" alt="Money flow: totals for money paid, sales, refunds and the biggest sale above rows that each show a collector, a gold coin rolling to a framed artwork, and on to the artist" /><p align="center"><sub><b>Money flow</b>: each sale as a gold coin rolling to the artist</sub></p></td>
    <td><img src="docs/screenshots/admin-lights.jpg" alt="The Health page as a gallery room: under the title Database is down, five gold-framed paintings hang under brass picture lights with museum labels. The database painting is dark behind a velvet rope marked Closed, the live-updates painting is lit, the clock and email paintings carry Under inspection tags, and an empty space waits for payments" /><p align="center"><sub><b>Gallery lights</b>: each service hangs as a painting, lit, under inspection, roped off or not yet hung</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-podium.jpg" alt="The top artists podium: three artists' portraits on gold, silver and bronze steps engraved with their sales" /><p align="center"><sub><b>Podium</b>: the period's top artists</sub></p></td>
    <td><img src="docs/screenshots/admin-inspect.jpg" alt="An artwork shown large in a gold 3D frame beside its details, with Zoom in and Hide buttons and previous and next controls" /><p align="center"><sub><b>Inspection</b>: a work in its frame, or zoomed right in</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-panel.jpg" alt="An auction detail panel slid in over the overdue auctions list: the artwork, final price and bids, a payment-overdue notice with Send a reminder and Offer to Vikram Rao buttons, and the bid timeline" /><p align="center"><sub><b>Detail panel</b>: an overdue lot, with a reminder and the runner-up offer</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin-search.jpg" alt="The search palette over the dashboard: typing monsoon lists matching auctions and artworks, with keyboard hints" /><p align="center"><sub><b>Search everything</b>: Ctrl K finds members, lots, artworks and payments</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-timelapse.jpg" alt="The Brushstroke mid time-lapse: a red-handled brush painting the gold stroke day by day, with the date and a running sales total in the corner and a progress slider" /><p align="center"><sub><b>Brushstroke time-lapse</b>: a brush paints the period day by day</sub></p></td>
    <td><img src="docs/screenshots/admin-homepage.jpg" alt="Homepage curation: a featured lot chooser, an artist-of-the-week chooser and three works pinned to the gallery wall in order" /><p align="center"><sub><b>Homepage</b>: featured lot, artist of the week, pinned works</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-health.jpg" alt="The Health page's technical details: cards for the API, database, live connections, auction scheduler, email and payments with status lights, and the recent Razorpay webhook events" /><p align="center"><sub><b>Health</b>: the technical details, refreshed every 15 seconds</sub></p></td>
    <td><img src="docs/screenshots/admin-banner.jpg" alt="The public homepage with a celebration banner across the top announcing an exhibition, with a link and a close button" /><p align="center"><sub><b>Announcement</b>: a banner across the site, closable by visitors</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-auctions.jpg" alt="Admin auctions as a sale catalogue: plaques for 2 live, 0 upcoming, 50 ended and 6 overdue (marked Review), status tabs and a search box above cards with each artwork in a gilt frame, its artist, title, closing price in gold and bids" /><p align="center"><sub><b>Auctions</b>: a sale catalogue, with plaques that filter it and Cancel on live and upcoming lots</sub></p></td>
    <td width="50%"><img src="docs/screenshots/admin-users.jpg" alt="Admin users as membership cards: plaques for 9 collectors, 11 artists, 10 verified artists and 1 deactivated account above role and status tabs, then cards with a gold oval portrait, a member number, the name and email, a Collector ribbon, bids and wins in gold, and a Deactivated stamp across one card" /><p align="center"><sub><b>Users</b>: membership cards, with plaques that filter them; deactivate signs them out everywhere</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-artworks.jpg" alt="Admin artworks as a gallery wall: plaques for 60 works on show, 18 in auction, 31 sold and 2 hidden, then artworks in gilt frames at their own shapes, a row sharing one height, each with a museum label giving the artist, title, medium and year, a dot and line such as Opening bid 24,000 rupees, and a Hide button" /><p align="center"><sub><b>Artworks</b>: a gallery wall, with plaques that filter it; a hidden work hangs facing the wall</sub></p></td>
    <td><img src="docs/screenshots/admin-payments.jpg" alt="Admin payments page: gold plaques for money paid in, refunded and kept and for failed checkouts, each with a line of context, above the Money flow panel" /><p align="center"><sub><b>Payments</b>: plaques for the totals, then money flow and the receipts</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-messages.jpg" alt="Admin messages page: open contact-form messages with the sender, topic, reference and text, a Reply by email button and Mark handled" /><p align="center"><sub><b>Messages</b>: the contact inbox; reply by email, then mark it handled</sub></p></td>
    <td><img src="docs/screenshots/admin-day.jpg" alt="The admin overview in the day theme: cream cards, The Brushstroke's gold paint on a pale linen canvas, and the live activity feed" /><p align="center"><sub><b>Day theme</b>: the dashboard and its 3D follow the light switch</sub></p></td>
  </tr>
</table>

</details>

## Features

### For collectors

- **Auction floor:** live, upcoming and results tabs, a featured lot, live stats ("next hammer in…"), a stream of incoming bids, and "closing soon" markers.
- **Auction rooms:** a draggable 3D frame, an odometer-style rolling price, a countdown fuse, quick bids, haptics on outbid and opt-in sound.
- **3D saleroom** (`?view=3d` on any auction, shareable): the lot on an easel, the auctioneer's podium and a big screen with the price and clock. Every live bid raises a numbered paddle from a seat (yours in gold), and the hammer dims the house when the lot sells. The bid panel floats beside the room, or sits in a sheet on phones.
- **Paying for a win** (`/me/payments/:auctionId`): the winner has 48 hours to pay the winning bid through **Razorpay Checkout** (UPI, cards, netbanking, wallets). The page shows the time left, then a receipt with the payment reference. Checkout's script loads only when someone clicks Pay.
- **My bids:** where you stand (leading, outbid, won, committed), colour-coded cards, a one-tap "Bid again", and **Pay now** or **Receipt** on won lots.
- **Bidders by name:** bids, leaders and winners show the bidder's display name and avatar. Emails and account ids never leave the server.
- **Notifications:** a timeline grouped by day, live toasts, and a 3D winner reveal with light rays, confetti and a **Pay now** button. Win and payment emails link straight to the payment page.

### For artists

- **Studio dashboard:** a greeting with quick actions, key numbers (sold, live, bids received, total raised) and an accessible sales chart.
- **Profile and portfolio:** avatar, cover, statement and links. The public studio page shows live auctions and a salon-style portfolio.
- **Uploads and auctions:** artworks are auto-optimised to WebP. Auctions can start now or be scheduled, and can be cancelled before they start.
- **Paid sales:** a notification and an email the moment the collector pays, and the same payment page as a sale receipt.

### For admins

The dashboard at `/admin` has its own full-screen layout, follows the light/dark theme and is downloaded only by admins.

- **Overview:** a greeting beside a turning gold **ArtBid seal** (3D), then the key numbers for 7, 30 or 90 days: sales, payments still due, live auctions, bids, new members and sell-through, each compared with the previous period. The numbers count up and the cards tilt toward the cursor.
- **The Brushstroke:** the period's paid sales painted in 3D as one sweeping stroke of thick gold paint across a linen canvas, under a brass picture light. The stroke rises and swells with each day's sales, with pencilled dates and amounts underneath. The cursor is a raking light that makes the paint glint; hovering snaps to a day and shows its sales and bids. Drag to turn the canvas.
- **Brushstroke time-lapse:** a play button hands the job to a brush, which paints the period day by day, flicking paint as it goes, while the camera follows it and the date and a running total show over the scene. Pause it, or drag the slider to scrub.
- **Charts and rankings:** bids and new members per day, sales by medium, top artists and top lots, each with a hover tooltip and a hidden table for screen readers.
- **Live activity:** bids, sign-ups, payments, refunds, messages and auction results arrive as they happen over a private admin channel, sliding in with a gold flash.
- **Live floor** (`/admin/live`): every live auction on a lit plinth in 3D. A bid sends a ring of light up the plinth and rolls the price; lots warm from cool white to amber as their clocks run down; a closing lot dims and a SOLD tag drops on. Click a lot to open its room.
- **Auctions:** every auction as a sale catalogue: the work in a gilt frame, its price in gold and bids, and a last line that says where it stands (a ticking countdown, when it opens, or who won and whether they paid). Plaques on top count what's live, upcoming, ended and overdue, and filter the catalogue when clicked. Search by title, and **cancel a scheduled or live one** with a reason. The artist and every bidder are told, the artwork is freed, and a bid placed at the same moment can never slip through (one atomic status change decides).
- **Auction clock** (Auctions): a brass 24-hour dial lying in 3D, in Indian time with midnight at the top. Every live and upcoming lot stands round it as a small framed work on a gold pin, at the hour it closes (or opens): the next 24 hours on the middle ring, later this week outside, and the last day's closed lots inside, with a red dot on the ones that sold. A glowing hand points at now, a beam of light sweeps ahead of it through the coming day, and live lots glow warmer the sooner they close. Hover a lot for its time and price, click it for the details panel, or drag to turn the dial. On phones: three short lists.
- **Users:** every member as an auction-house membership card: their portrait in a gold oval (a rosette for verified artists), a member number in the order they joined, a Collector or Artist ribbon, their big numbers (bids and wins, or works, sales and money raised) and when they joined and last signed in. Plaques on top count collectors, artists, verified artists and deactivated accounts, and filter the cards when clicked. Search by name or email, **verify an artist**, and **deactivate or reactivate** an account: a deactivated card turns grey under a stamp, and the member is signed out everywhere at once.
- **Artworks:** every work hangs on a gallery wall in a gilt frame at its own shape, with a museum label (artist, title, medium and year, and where it stands: available, its opening bid, live price and bids, or what it sold for; click that line for the auction). Plaques for on show, in auction, sold and hidden filter the wall. **Hide** an artwork that breaks the rules: it hangs turned to face the wall, the reason on a tag. It disappears from the public gallery, search, artist pages and auction lists, can't be auctioned, and its artist sees the reason in their studio.
- **Payments:** plaques for money paid in, refunded and kept, and failed checkouts; every Razorpay payment as a receipt (grouped by today, yesterday, the last 7 days and then by month, with each group's total) stamped with a wax seal for paid, refunded or failed; and **refunds in full or in part**. Razorpay returns the money; the buyer and the artist are told.
- **Messages:** the contact form's inbox with one-click replies by email; mark each one handled.
- **Detail panels:** click any member, auction or payment and a panel slides in with its whole story: a member's bids, wins, payments, messages and admin history; an auction's bid timeline and payment; a payment's refunds and Razorpay webhook events. Panels link to each other and live in the address, so a link reopens them.
- **Search everything** (`Ctrl K` or `/`): one box finds members by name or email, lots and artworks by title, payments by `pay_…` or `order_…` ID and contact messages, and jumps to any page. It works from the keyboard.
- **Verified artists:** grant or remove the gold tick (with a reason); the artist is told, and verified artists are listed first.
- **Homepage curation** (`/admin/homepage`): pick the featured lot, the artist of the week and up to 8 works pinned to the front of the homepage wall, in order. Anything that stops being valid (an ended lot, a hidden work) drops out and the homepage chooses again by itself.
- **Site announcement:** a short banner across the public site (info, celebration or warning), with an optional link and optional start and end times. Visitors can close it, and a new announcement shows again to everyone.
- **Payment reminders:** a winner who hasn't paid gets one automatic reminder (email and notification) a day after winning. Admins can remind one winner or every overdue one at once. Lots past their 48 hours are flagged.
- **Offer to the runner-up:** an overdue lot can pass to the next-highest bidder at their own bid, with a fresh 48 hours. One atomic update decides it, and a late payment from the first winner can't settle the lot: it is refunded automatically.
- **CSV export** of payments, users and auctions, with the page's filters, safe to open in Excel (formula injection is neutralised).
- **System health** (`/admin/health`): API uptime and memory, database response time, live socket connections, the auction scheduler's last run, failed emails (kept for 30 days) and the latest Razorpay webhook events. It refreshes every 15 seconds, with the plain-words gallery wall on top and these numbers in a fold underneath.
- **Action log:** who did what, when and why. Every change made from the dashboard is recorded with its reason and can't be edited.
- **The vault door:** the first visit of a session opens on a round gold vault door: the wheel spins, the bolts draw back and the door swings open onto the dashboard (about two seconds; click or Esc skips it, and it never plays with reduced motion).
- **Bid hours** (Overview): when people bid, as a week of lights on a dark table: days down the side, hours (Indian time) along the front, one light per hour. The more bids, the bigger and brighter it glows; empty hours are faint dots. Hover a light and it rises, its day and hour light up with guide lines across the table, and a tooltip gives "Wednesdays, 3–4 pm: 8 bids". The busiest hour is called out and gently breathes, and a live bid sparks its light. On phones it is a 7×24 heatmap.
- **Top artists podium** (Overview): the period's top three on gold, silver and bronze steps, with their portraits, engraved amounts and sparks round the winner. The steps rise again when the range changes.
- **Bid constellation** (Live floor → Constellation): collectors are stars, lots are framed artworks, and lines join who bid on what; collectors who compete drift together. Live bids streak light from the star to the lot. A red ring marks patterns worth a look (only ever bidding on one artist, or a brand-new account bidding hard). Click a star or a frame to open it. On phones: a list of rivalries and flags.
- **Money flow** (Payments): one row per sale that reads like a sentence: the collector, a spinning gold coin rolling into the artwork's frame, and on to the artist, with the amount on the way. Refunds roll back as red coins. Totals sit on top (paid, sales, refunded, biggest sale); click a row for the payment's details. On phones each row is compact, with the sentence underneath.
- **Gallery lights** (Health): the system hangs in a small gallery room with a textured wall and floorboards. Each service is a painting in a gilded frame under a brass picture light, and each painting shows its job: data rising through a gold archive (database), ripples with one glowing dot per visitor (live updates), a clock at sunset whose second hand sweeps once per check (auction clock), paper planes crossing a dawn sky (email) and a gold mosaic round a turning coin (payments). A lit painting with dust drifting in the beam is working; a flickering amber light and an "Under inspection" tag mean it needs a look; a dark painting behind a velvet rope is down; an empty space with the nail still on the wall isn't set up yet. A museum label under each work says what it does and how it is doing in plain words, and the title on the wall sums it up ("Everything is running smoothly", or what to look at first). On phones you swipe along the wall. The numbers for developers sit in a "Technical details" fold underneath.
- **Artwork inspection** (Artworks): click a frame to see the work large in a 3D gold frame that turns with the cursor, or zoom right in (drag, scroll or pinch) to check details. Hide or show it from there; the arrow keys move through the list.
- **Smooth:** the 3D scenes render only while on screen, cap the pixel ratio and never re-render React. On a laptop's integrated graphics every scene runs at about 140–144 fps (the Brushstroke, bid hours, podium and constellation alike). Phones, reduced motion and browsers without WebGL get flat charts and lists with the same numbers.

### Exploring the art

- **3D gallery** (`/virtual-gallery`): drag to look around, scroll or use W A S D to walk, click a frame to step closer.
- **The Night Gallery homepage:** a salon hang lit by a spotlight that follows the cursor, a walkable gallery wall, the artist of the week and a live ticker.
- **Gallery page:** mediums as "rooms", a salon wall with depth parallax, quick view, and a full-screen viewer with deep zoom and "view in a room".
- **How it works** (`/how-it-works`): a scroll-driven 3D walk down a gallery corridor through four stations: discover, follow, bid and win. The frame lifts off the wall to a SOLD stamp and confetti. A progress rail jumps between stations, and the full rules sit below.
- **About** (`/about`), a gallery walk: scrolling down glides you sideways along a wall of five framed works from the collection, each beside a large numbered chapter (why ArtBid exists, collectors, artists, fair play, what powers it), ending on "Your turn". The wall, the works and the velvet ropes move at different speeds for depth, and chapter marks along the top jump to any stop. Movement uses GPU transforms only (about 129 fps measured while scrolling). Phones get the same walk; with reduced motion the panels simply stack.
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

### Help and contact

- **Contact form** (`/contact`): name, email, a topic (bidding, payment, delivery, account, bug…), an optional reference and the message. Signed-in users are filled in automatically, and the payment page links here with the topic and payment ID already set.
- **Straight to the inbox:** every message is saved, then emailed with **Reply-To set to the sender**, so answering is one click. The sender gets a "we received your message" copy. The page answers at once and the emails follow, so a slow mail server never keeps anyone waiting.
- **Spam-proof:** a hidden honeypot field, a too-fast-to-be-human check, 5 messages an hour per network, and escaped emails (no HTML or header injection).
- **Policy pages:** Refunds & cancellations, Delivery, Terms and Privacy (drafts), with the numbers they promise (48 hours to pay, 7 days to deliver…) kept in one place so every page agrees.

### Under the hood

- **Real-time:** Socket.IO for bids, extensions, results and viewer counts, a server-synced clock and a polling fallback.
- **Security:**
  - session revocation on sign-out (JWT `jti` deny-list)
  - bidders shown by display name; emails and account ids are never sent to other users
  - per-account login limits
  - hardened sockets and upload format checks
  - zod validation, CSP and security headers
- **Payments (Razorpay):**
  - the amount always comes from the winning bid in the database, in paise; the browser never sends it
  - Checkout's HMAC signature is checked in constant time, then the payment is looked up with Razorpay (order, amount and method must match)
  - signed webhooks (`payment.captured`, `order.paid`, `payment.failed`, refunds) are checked against the raw body and recorded, so repeats are ignored
  - one open order per lot, so double clicks reuse it; a second payment for an already paid lot is refunded automatically
  - payment status stays out of public auction data
- **Admin access:** `admin` can't be chosen at sign-up; an account is promoted with `npm run make-admin`. Every `/api/admin` route checks the role on the server, admins can't bid or sell, and the live admin channel only reaches signed-in admins.
- **Email:** Nodemailer over SMTP (Brevo in production, on port 2525 because Render's free plan blocks the usual ports). In development, an Ethereal preview link is logged for every email.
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
  - `robots.txt`, a live `sitemap.xml` and real 404s (a test keeps `vercel.json` serving every page)

## Architecture

```mermaid
flowchart LR
    user(["Collector or artist<br/>browser"])
    admin(["Admin<br/>dashboard"])

    subgraph vercel["Vercel"]
        spa["React 19 SPA<br/>Vite · Tailwind · three.js"]
        edge["Serverless helpers<br/>share previews · sitemap"]
    end

    subgraph render["Render"]
        api["Express 5 REST API<br/>auth · artworks · auctions · bids · admin"]
        io["Socket.IO server<br/>rooms · live bids · results · admin feed"]
        engine["Auction engine<br/>lifecycle · anti-sniping · winners · payment reminders"]
    end

    db[("MongoDB Atlas")]
    cdn[("Cloudinary<br/>images")]
    mail["Email<br/>Nodemailer → Brevo SMTP"]
    rzp["Razorpay<br/>Orders · Checkout · webhooks"]

    user -- "pages" --> spa
    user -- "/api (proxied, first-party cookies)" --> api
    user <-- "WebSocket" --> io
    admin -- "/api/admin (admins only)" --> api
    io -- "private admin channel" --> admin
    user -- "Checkout (popup)" --> rzp
    spa -.-> edge
    api --> engine
    io --> engine
    engine --> db
    api --> db
    api --> cdn
    engine --> mail
    api -- "orders · payment lookups" --> rzp
    rzp -- "signed webhooks" --> api
    api -- "contact form · receipts · reminders" --> mail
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

## How payments stay correct

```mermaid
sequenceDiagram
    autonumber
    participant W as Winner (browser)
    participant API as ArtBid API
    participant RZ as Razorpay
    participant DB as MongoDB

    W->>API: POST /payments/orders { auctionId }
    API->>DB: Winner of an ended lot? Not paid yet?
    API->>RZ: Create order (winning bid in paise)
    API-->>W: order id, amount, public key id
    W->>RZ: Checkout: UPI, card, netbanking…
    RZ-->>W: payment id + signature
    W->>API: POST /payments/verify
    API->>API: HMAC check (constant time)
    API->>RZ: Look up the payment (order and amount must match)
    API->>DB: Mark paid, once (conditional update)
    API-->>W: Receipt
    RZ-)API: Signed webhook: payment.captured / order.paid
    API->>DB: Same idempotent update; event id recorded
```

- Both paths share one idempotent "mark paid", so the webhook still completes the sale if the buyer closes the tab, and a repeated webhook changes nothing.
- **Refunds from the dashboard** go through Razorpay too, in full or in part, never more than is left (pending refunds count). The result, and any later refund webhook, update the same payment record.
- **Unpaid lots:** a winner gets one automatic reminder a day after winning (claimed atomically, so it's never sent twice), and admins can remind by hand. After the 48-hour window an admin can pass the lot to the runner-up at their own bid; one conditional update decides it.
- **Only the current winner can settle a lot.** The previous winner's open order is closed, and "mark paid" also checks that the payer is still the winner, so a checkout they finish late is refunded automatically instead of taking the lot back.
- Razorpay runs in **test mode**: no real money moves. Pay with netbanking and choose "Success" on the test bank page.

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 19, Vite 6, React Router 7, Tailwind CSS 4, three.js, Axios, Socket.IO client |
| Server | Node 20+, Express 5, Mongoose 8, Socket.IO 4, zod, JWT (httpOnly cookie), Multer, sharp, Nodemailer, Razorpay SDK |
| Data and services | MongoDB (local or Atlas), Cloudinary (optional image storage), Razorpay (test mode), Brevo SMTP (email) |
| Tests | Vitest 5, Supertest, mongodb-memory-server, Testing Library (server 118, client 204) |

## Getting started

```bash
npm run install:all
cp server/.env.example server/.env      # set MONGODB_URI and JWT_SECRET
cp client/.env.example client/.env
npm run seed                            # sample artists, artworks, auctions, bids
npm run dev                             # API :5000 · client :5173
```

**Optional services** (everything else works without them):

| In `server/.env` | Enables |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (test keys, `rzp_test_…`) | Paying for won lots. Without them, Pay answers "Payments are not set up yet". |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook confirmations (needs a public URL, so mainly for deployments) |
| `SMTP_URL`, `MAIL_FROM` | Sending email. Without them, emails are printed to the console as previews. |
| `CONTACT_INBOX` | Where contact-form messages are emailed. Without it, they're only saved. |
| `GEMINI_API_KEY` (free from [Google AI Studio](https://aistudio.google.com/apikey); optionally `AI_MODEL`, default `gemini-3.5-flash-lite`) | The AI curator: drafting from a photo, curator's notes and Ask the gallery. Without it those stay hidden. |
| `AI_RELAY_URL`, `AI_RELAY_SECRET` | Only if Google answers "User location is not supported" from your server's data centre: Gemini calls then go through the Vercel function in Mumbai (`client/api/gemini-relay.js`). Set `AI_RELAY_URL` to `https://<your-site>.vercel.app/api/gemini` and the same random `AI_RELAY_SECRET` on both Render and Vercel. |
| `PROXY_SECRET` | Deployments behind Vercel's `/api` rewrite: the same random value on Render and Vercel lets the rate limits tell visitors apart (`server/src/utils/clientIp.js`). Check with `/api/health/ip`. |
| `PAYMENT_REMINDER_HOURS` | When unpaid winners get their automatic reminder (default 24 hours after winning; `0` turns it off) |

**Sample accounts** on a local database (password `Password@123`)

| Role | Email |
|---|---|
| Artist | meera@artbid.test, arjun@artbid.test, zoya@artbid.test (and vincent@, claude@, hokusai@, hiroshige@, paul@, edgar@, renoir@, ravi@) |
| Collector | rohan@artbid.test, aisha@artbid.test (and a few more) |
| Admin | admin@artbid.test |

The collection is 63 works by eleven artists: Van Gogh, Monet, Hokusai, Hiroshige, Cézanne, Degas, Renoir and Raja Ravi Varma, plus three present-day artists. 36 are on the site now (about ten live auctions ending from minutes to days away, eight starting soon, eight just sold, the rest available) and 27 are older sales spread over the last 75 days, with payments, so the admin dashboard has a history to show. The lots are timed from the moment you seed, so seed again (or refresh, below) when they have all ended.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and client with hot reload |
| `npm run seed` | Reset the database with the sample collection and accounts (local databases only, unless `SEED_ALLOW_REMOTE=yes`) |
| `npm run refresh-collection --prefix server -- --yes` | Replace only the sample artists' works and auctions, rescheduled from now. Keeps every account; safe for a live database (without `--yes` it only shows what it would do) |
| `npm test` | Server and client test suites |
| `npm run make-admin --prefix server -- <email>` | Gives an existing account admin access (`--remove` takes it away) |
| `npm run set-password --prefix server -- --admins` | Lists the admin accounts; with an email instead, asks for a new password for that account |
| `npm run race-test --prefix server` | Fires 20 simultaneous bids at a running server and checks consistency |
| `npm run build` | Production build of the client |

## Project structure

```
server/src    config · models · validators · middleware · controllers · routes
              services (auction engine, lifecycle, notifications, payments, contact, storage, email) · sockets · scripts
server/tests  auth · session · bidding · lifecycle · sockets · privacy · rate limits · hardening · image processing
              payments · contact · admin
client/src    components/ui (design system) · layouts · context · hooks · lib
              features: admin (dashboard, panels, search, charts; 3D: Brushstroke, Live floor, seal, vault door,
                        bid hours, podium, constellation, auction clock; gallery lights)
                        site (announcement banner, homepage curation) · artworks · auctions · artists
                        auth (sign-in scenes drawn in code) · exhibitions
                        contact · gallery · home · journey (how it works, 3D walk) · notifications · payments
                        about (gallery walk) · saleroom (3D hall)
                        studio · users · virtual-gallery (three.js scene) · transitions (gallery doors)
              pages: home · gallery · artworks · auctions · artists · exhibitions · studio · bids · payments · admin
                     notifications · auth · virtual-gallery
                     info (about, how it works, contact, refunds, delivery, terms, privacy)
client/public boot-loader.js (the loading screen's motion, progress and early API requests; runs before the app)
              auth/ (the sign-in picture and the paintings used by the sign-up scenes)
client/api    serverless helpers on Vercel (share previews, sitemap)
docs          README screenshots and demo
```

## Deployment

Client on **Vercel** (it proxies `/api` to the API, so cookies stay first-party), API with Socket.IO on **Render**, database on **MongoDB Atlas**, images on **Cloudinary**, payments on **Razorpay** (test mode) and email through **Brevo** SMTP. See `render.yaml` and `client/vercel.json`.

- **Payments:** set the Razorpay variables on Render and point a Razorpay webhook at `https://<api>/api/payments/webhook`. `vercel.json` allows Razorpay's Checkout through the security headers (`Cross-Origin-Opener-Policy: same-origin-allow-popups`, so the bank popup can report back).
- **Email:** Render's free plan blocks the usual SMTP ports, so use a provider that accepts port 2525, for example `SMTP_URL=smtp://LOGIN:KEY@smtp-relay.brevo.com:2525`.
- **Sample collection:** run `MONGODB_URI="<Atlas connection string>" npm run refresh-collection --prefix server -- --yes` from your computer to (re)stock the live site. Any sample accounts it has to create get a random password.
- **First admin:** sign up on the live site, then run `MONGODB_URI="<Atlas connection string>" npm run make-admin --prefix server -- you@example.com` once from your computer, and sign in again.
- **New pages** must be listed in `client/vercel.json` (everything else is a real 404); a client test fails if one is missing.

## Credits

Designed and built by [SafdarAliRajpura](https://github.com/SafdarAliRajpura).

The paintings, prints and photographs in the sample collection are public-domain works (and CC0 museum scans), via [Wikimedia Commons](https://commons.wikimedia.org). Each file's source page and licence is listed in `server/src/scripts/collection/images.json`.
