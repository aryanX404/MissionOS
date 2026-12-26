<p align="center"><img src="client/public/icons/icon-192.png" width="88" alt="MissionOS logo"></p>

<h1 align="center">MissionOS</h1>

<p align="center">Big goals, one day at a time.<br>Tell MissionOS what you want to achieve. It builds the plan, gives you today's tasks and keeps you going.</p>

| Light | Dark |
|---|---|
| ![MissionOS landing page, light mode](docs/screenshots/landing-light.webp) | ![MissionOS landing page, dark mode](docs/screenshots/landing-dark.webp) |

**Contents:** [What it does](#what-it-does) · [How to use it](#how-to-use-it) · [Screenshots](#screenshots) · [Run it locally](#run-it-locally) · [AI setup](#ai-setup) · [Project structure](#project-structure)

## What it does

- **Goals:** turns a goal into milestones, weekly targets and daily tasks that fit your deadline.
- **Today:** one short list for the day, with your habits and streak.
- **Habits:** daily or a few times a week, with streaks.
- **College:** timetable, attendance, exams and expected SPI, for students.
- **Calendar and weekly review:** how each day and week went.
- **Coach:** a chat about your plan. It suggests changes, and you decide whether to apply them.
- **Light, dark or system theme**, on laptop and phone. It can be installed on a phone.

## How to use it

1. **Create an account.** Choose **Get started**, then answer three short screens: about you, your free time and your focus.
2. **Add a goal.** Go to **Goals → New goal**. Describe it, answer a few questions about your level and what "done" looks like, then pick a deadline and the time you have each day. MissionOS says whether that is realistic.
3. **Check the plan and lock it.** Edit the milestones first if you want to. After that, the plan only changes when you agree.
4. **Open Today each morning.** The plan is made at 5 AM, or when you first open the app after that. Tick tasks off as you go. The **⋯** menu on a task lets you edit, swap, skip or remove it. Unfinished tasks come back the next day.
5. **Busy or tired?** Use **Light day** on Today for a shorter list or a rest day. For days you already know about, use **Calendar → Mark busy days**.
6. **Add habits.** Go to **Habits → New habit** and choose how many days a week. Tick them on Today or on the Habits page.
7. **Set up College (students).** Add your semester, subjects and timetable. Mark each class **Present**, **Absent** or **No class**, and see how many you can still miss.
8. **Look back on Sunday.** The week in review shows what got done and suggests one change.
9. **Ask the Coach** when you're stuck, for example "I only have 45 minutes".

Change the theme with the sun or moon button at the top, or in **Settings → Appearance**. Turn on notifications in **Settings** to get your morning plan and nudges, and in **College** for class reminders.

**On a phone:** open the site in your browser and choose **Install**, or on iPhone **Share → Add to Home Screen**.

## Screenshots

All screenshots use sample data.

### Today

| Light | Dark |
|---|---|
| ![Today: your tasks, habits and streak, light mode](docs/screenshots/today-light.webp) | ![Today: your tasks, habits and streak, dark mode](docs/screenshots/today-dark.webp) |

### Goal and roadmap

| Light | Dark |
|---|---|
| ![A goal with its roadmap, light mode](docs/screenshots/goal-light.webp) | ![A goal with its roadmap, dark mode](docs/screenshots/goal-dark.webp) |

### Habits

| Light | Dark |
|---|---|
| ![Habits with streaks, light mode](docs/screenshots/habits-light.webp) | ![Habits with streaks, dark mode](docs/screenshots/habits-dark.webp) |

### College: classes and attendance

| Light | Dark |
|---|---|
| ![Classes and attendance, light mode](docs/screenshots/college-light.webp) | ![Classes and attendance, dark mode](docs/screenshots/college-dark.webp) |

### College: timetable

| Light | Dark |
|---|---|
| ![Weekly timetable, light mode](docs/screenshots/timetable-light.webp) | ![Weekly timetable, dark mode](docs/screenshots/timetable-dark.webp) |

### Calendar

| Light | Dark |
|---|---|
| ![Calendar of finished days, light mode](docs/screenshots/calendar-light.webp) | ![Calendar of finished days, dark mode](docs/screenshots/calendar-dark.webp) |

### Week in review

| Light | Dark |
|---|---|
| ![Weekly review, light mode](docs/screenshots/review-light.webp) | ![Weekly review, dark mode](docs/screenshots/review-dark.webp) |

### Coach

| Light | Dark |
|---|---|
| ![Chat with the coach, light mode](docs/screenshots/coach-light.webp) | ![Chat with the coach, dark mode](docs/screenshots/coach-dark.webp) |

### Settings

| Light | Dark |
|---|---|
| ![Settings, light mode](docs/screenshots/settings-light.webp) | ![Settings, dark mode](docs/screenshots/settings-dark.webp) |

### On a phone

| | Today | Goal | Timetable | Habits |
|---|---|---|---|---|
| **Light** | <img src="docs/screenshots/phone-today-light.webp" width="190" alt="Today on a phone, light mode"> | <img src="docs/screenshots/phone-goal-light.webp" width="190" alt="Goal on a phone, light mode"> | <img src="docs/screenshots/phone-college-light.webp" width="190" alt="Timetable on a phone, light mode"> | <img src="docs/screenshots/phone-habits-light.webp" width="190" alt="Habits on a phone, light mode"> |
| **Dark** | <img src="docs/screenshots/phone-today-dark.webp" width="190" alt="Today on a phone, dark mode"> | <img src="docs/screenshots/phone-goal-dark.webp" width="190" alt="Goal on a phone, dark mode"> | <img src="docs/screenshots/phone-college-dark.webp" width="190" alt="Timetable on a phone, dark mode"> | <img src="docs/screenshots/phone-habits-dark.webp" width="190" alt="Habits on a phone, dark mode"> |

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer and a MongoDB database, either local or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

```bash
git clone https://github.com/aryanX404/MissionOS.git
cd MissionOS
```

**1. Server**

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

Fill in `MONGO_URI` and `JWT_SECRET` (any long random string) in `server/.env` before `npm run dev`. The server runs on http://localhost:5000.

**2. Client**, in a second terminal

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

### Server settings

| Variable | Needed | What it is for |
|---|---|---|
| `MONGO_URI` | Yes | Your MongoDB connection string |
| `JWT_SECRET` | Yes | Signs login tokens. Keep it private |
| `AI_PROVIDER` | No | `gemini` (default), `openai` or `offline` |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | No | Key for the provider you chose |
| `GOOGLE_CLIENT_ID` | No | Turns on "Sign in with Google" |
| `CLIENT_URL` | No | Allowed frontend addresses, separated by commas |
| `CRON_SECRET` | Only on Vercel | Protects the timer that sends plans and reminders |

[`server/.env.example`](server/.env.example) lists every option.

## AI setup

MissionOS works without an API key: a built-in offline planner makes simple plans. For plans written for your goal, add a free [Gemini key](https://aistudio.google.com/apikey) to `server/.env`, or set `AI_PROVIDER=openai` with an OpenAI key. Check that it works with:

```bash
cd server
npm run check:ai
```

## Project structure

```text
client/            React 19, Vite, React Router, CSS Modules
  src/pages/       One folder per page
  src/components/  Shared parts
  src/services/    API calls
server/            Express 5, Mongoose, JWT
  ai/              Prompts, providers and the offline planner
  controllers/     Request handlers
  models/          Database models
  services/        Planning, streaks, reminders
docs/screenshots/  Pictures used in this README
vercel.json        Deploys the client and server together on Vercel
```

Finance, Journal and Analytics are still in the code but hidden in the app.

## Security

Never commit `.env` files. They are in `.gitignore`; copy `.env.example` instead.
