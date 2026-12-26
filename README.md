# MissionOS

A personal AI operating system: turn goals into roadmaps and daily missions, and track habits, money, journal and progress in one place.

**Stack:** React 19 + Vite + React Router (client) · Express 5 + Mongoose + JWT (server)

## Run it locally

You need Node.js 20+ and a MongoDB database (local MongoDB, or a free MongoDB Atlas cluster).

```bash
# 1. Server
cd server
cp .env.example .env      # then fill in MONGO_URI and JWT_SECRET
npm install
npm run dev               # http://localhost:5000

# 2. Client (new terminal)
cd client
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev               # http://localhost:5173
```

## AI: works with or without an API key

All "AI" goes through one file: `server/services/ai/planner.js`.

| `OPENAI_API_KEY` in `server/.env` | What happens |
|---|---|
| empty (default) | The **offline template planner** (`templatePlanner.js`) builds roadmaps, daily missions and coach replies from your data. Free and instant. |
| set | OpenAI (`OPENAI_MODEL`, default `gpt-4o-mini`) is used. If a call fails, it falls back to the template planner. |

The sidebar footer and Settings page show which engine is active.

## Modules

| Module | What it does |
|---|---|
| Goals | 7 categories, edit/delete, milestones (drive progress), notes, AI roadmap |
| Missions | One mission per goal per day, generated on first visit; lighter with a catch-up task after a bad day; every 7th day is a review day |
| Dashboard | Today's missions, streak, XP, habits, goal progress, finance and mood |
| Habits | Daily check-ins, streaks, weekly target, last-7-days grid |
| Finance | Income/expenses, month view, category breakdown, monthly budget |
| Journal | Entries with mood and tags, search |
| AI Coach | Chat that answers using your real data |
| Analytics | 7/30/90-day charts for missions, habits, mood, spending |
| Settings | Profile, focus areas, currency, budget, password, delete account |

## Security note

Never commit `.env` files. They are in `.gitignore`; copy from `.env.example` instead.
