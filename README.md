# GameBuyGuide

A personal **Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4** web portal for discovering great PC games matched to your exact laptop/PC specs, scanning freebies and discounts across **Steam (INR)**, **Epic Games Store**, **GOG**, and multi-store sellers, and managing your **Wishlist**, **Already Owned** library, and **personal game notes**.

## Features

- **52 Curated Classic & Modern PC Games** pre-seeded across 5 categories:
  1. Stealth & Tactical Assassination (10)
  2. Sniper & Tactical Squad Shooters (10)
  3. Story-Driven FPS & TPS (10)
  4. Open-World Action & Exploration (10)
  5. Action-Adventure & RPG Classics (12, including *Skyrim Special Edition* & *Alan Wake*)
- **Dynamic PC Spec Matcher (`My PC Rig`)**: Defaults to your **HP Notebook 15-da0077TX (i5-8250U, NVIDIA MX110 2GB, 16GB RAM, SSD, 1366×768)** with ReShade `CAS.fx 0.50–0.60` tips, plus presets for Integrated UHD 620, GTX 1650, RTX 3060, RTX 4070, or custom specs.
- **Live Deal & Freebie Scanner (`/api/deals/scan`)**:
  - **Epic Games Store Free Games API** (active & upcoming giveaways)
  - **Steam Storefront API** (real-time INR prices & discounts)
  - **CheapShark API** (multi-store discounts across Steam, GOG, Epic, Humble, Fanatical & Ubisoft Connect)
  - Configured with `vercel.json` for **twice-daily automated scans (9:00 AM & 9:00 PM IST)** or trigger manually anytime.
- **Wishlist & Already Owned Library**: Toggle ownership with store tags (`Steam`, `Epic`, `GOG`, `Ubisoft`), track owned SSD space, get `"Check Epic First"` reminders for previously free titles, and set **target INR buy prices**.
- **Editable Notes & Custom Games**: Rate games 1–5 stars, edit "What I like about it" notes and graphics tweak notes, and add new games with live Steam search auto-fill (`/api/steam/lookup`).
- **Grid & Table Views**: Browse rich cover-art cards or switch to a compact comparison table mirroring seasonal sale breakdowns.
- **Zero-setup local persistence**: State saves automatically to `data/db.json`.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Scan Deals** to pull live prices and Epic freebies.

## Automated Twice-Daily Scanning

- **On Vercel**: `vercel.json` automatically invokes `GET /api/deals/scan?source=cron` at `30 3,15 * * *` UTC (9:00 AM & 9:00 PM IST).
- **Locally with macOS/Linux cron**:
  ```cron
  0 9,21 * * * curl -s http://localhost:3000/api/deals/scan > /dev/null
  ```
