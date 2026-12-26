# DialogueDock

A community forum where people post, comment and vote, with separate dashboards for users, admins and super admins, and a membership paid through Stripe.

**[Open the live site](https://dialoguedock.vercel.app)** · API: [dialogue-dock-server](https://github.com/AnasCoding1986/dialogue-dock-server)

This is my own project, designed and built end to end.

## What you can do

| Role | Can do |
|---|---|
| Visitor | Read posts and comments, search, browse by tag |
| User | Post, comment, vote, share, manage own posts, buy a membership |
| Admin | All of that, plus manage users and posts and send announcements |
| Super admin | All of that, plus see platform totals and manage admins |

Free users can publish five posts a month. Members have no limit.

## How it works

- **Sign-in** uses Firebase, with email or Google. The client swaps the Firebase ID token for an API token, and one Axios instance adds it to every private request ([`useAxiosSecure`](src/Hooks/useAxiosSecure.jsx)).
- **Expired sessions** sign the user out. A "not allowed" answer does not, because the person is still signed in.
- **Route guards** hide pages by role, but they are only for convenience. The server checks every role and owner again.
- **Payments** are confirmed by the server with Stripe. The browser sends only the payment ID.
- **The feed** uses React Query with search and pages, and checks for new posts every few seconds.

## Built with

React 18, Vite, React Router, TanStack Query, Tailwind CSS, daisyUI, Firebase Auth, Stripe, Recharts

## Run it locally

You need Node.js 20 or later and the [server](https://github.com/AnasCoding1986/dialogue-dock-server) running on port 5000.

```bash
npm install
cp .env.example .env   # then fill in your own Firebase and Stripe test values
npm run dev
```

## Known limits

- The "Reported Activities" page is a placeholder. Users cannot report a post yet.
- There are no automated tests for the client. The server has them.
