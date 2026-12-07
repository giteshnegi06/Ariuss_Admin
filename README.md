# Ariuss Admin

React + Vite admin panel for the Ariuss website. It talks to the API in `../ariuss-backend`.

## Run

```bash
# 1. API (separate terminal)
cd ariuss-backend && npm install && npm run dev

# 2. Admin
cd ariuss-admin && npm install && npm run dev    # http://localhost:5173
```

Sign in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `ariuss-backend/.env`. In development, Vite proxies `/api` to `http://localhost:4000`.

## Sections

- **Overview**: leads this week (with a 14-day sparkline), open, overdue and unassigned leads, the franchise pipeline, products live and win rate. A "Follow-ups today" timeline shows team members × hours, and the dark "Next up" panel has Call and WhatsApp buttons. Below: recent leads, lead sources, top cities, status counts and franchise stages.
- **Leads**: every enquiry, contact message and franchise application. Filter by source, status, owner or due follow-ups, search, and export to CSV. Clicking a row opens a drawer with call, WhatsApp and email buttons, status, owner, follow-up time and notes.
- **Franchise**: a board with the six steps from the website (Applied → Call → Site visit → Agreement → We build → Launch). Drag cards between columns.
- **Products**: the catalogue, with a publish toggle and a full edit form (category, type or material, finishes, features, image, badge).
- **Site**: the home hero headline and videos (reorder, hide, add), category copy and images, and contact details and social links.
- **Team**: staff accounts and roles. Change your own password here.

Press **Ctrl/⌘ K** anywhere to search leads, products and pages.

## Build and deploy

```bash
npm run build      # → dist/
```

`dist/` is a static single-page app, so it can go on Vercel or Netlify (send every route to `index.html`). When the API is on another domain, set `VITE_API_URL` to it at build time, and add the admin's URL to the API's `CORS_ORIGINS`.
