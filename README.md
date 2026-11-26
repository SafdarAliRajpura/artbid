# ArtBid

**Live digital art auctions.** Artists showcase original work and run timed auctions. Collectors bid in real time with live countdowns, bid history and instant winner notifications.

_Internship project at Brainy Beam._

## Features

- **Artists:** profile with avatar and cover, artwork uploads (auto-optimised to WebP), studio dashboard, timed auctions (start now or scheduled), cancellation before start.
- **Collectors:** live auction rooms, quick bids, outbid alerts, "My bids" (leading, outbid, won, lost).
- **Real-time:** Socket.IO updates for bids, extensions and results, viewer counts, a server-synced countdown, and a 5-second polling fallback.
- **Auction engine:** atomic, race-safe bidding (unique index plus a conditional update on the database clock), anti-sniping extension, automatic `scheduled → live → ended` with winner detection.
- **Notifications:** notification center, live toasts, a winner modal with confetti, optional email (Nodemailer).
- **Quality:** role-based access on server and client, zod validation, rate limiting, accessible UI (focus states, reduced motion, screen-reader route announcements), automated tests.

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 19, Vite 6, React Router 7, Tailwind CSS 4, Axios, Socket.IO client |
| Server | Node 20+, Express 5, Mongoose 8, Socket.IO 4, zod, JWT (httpOnly cookie), Multer, sharp, Nodemailer |
| Data | MongoDB (local or Atlas), Cloudinary (optional image storage) |
| Tests | Vitest, Supertest, mongodb-memory-server, Testing Library |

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
| `npm run seed` | Reset the database with demo data (refuses to run in production) |
| `npm test` | Server and client test suites |
| `npm run race-test --prefix server` | Fires 20 simultaneous bids at a running server and checks consistency |
| `npm run build` | Production build of the client |

## Project structure

```
server/src   config · models · validators · middleware · controllers · routes
             services (auction engine, lifecycle, notifications, storage, email) · sockets · scripts
server/tests auth · bidding (rules, concurrency, anti-sniping) · lifecycle (winner, notifications)
client/src   components/ui (design system) · features (artworks, auctions, notifications)
             pages · context · hooks · lib
```

## How bidding stays correct

1. Every bid amount is unique per auction (MongoDB unique index).
2. A bid is applied with a single atomic update that only matches if the auction is open **on the database clock** and the amount is at least `current price + increment`.
3. A losing concurrent bid is removed and the bidder gets `409` with the new minimum.
4. Closing flips the status atomically; the highest bidder at that instant is the winner, exactly once.

## Deployment

Client on **Vercel** (it proxies `/api` to the API, so cookies stay first-party), API with Socket.IO on **Render**, database on **MongoDB Atlas**, images on **Cloudinary**. See `render.yaml` and `client/vercel.json`.
