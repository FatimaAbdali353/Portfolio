# Visitor analytics

Privacy first: the website counts page views without cookies, without IP addresses and without anything that could recognise a visitor.

## What is counted

Each page the visitor opens sends one tiny message (`POST /api/analytics/pageview`) with only:

| Sent               | Kept as                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| the page           | one of the eight pages (anything else is counted as "/other", so no ids or private text are stored)      |
| the language       | `en` or `ar`                                                                                             |
| the kind of device | phone, tablet or computer (from the window width only)                                                   |
| the previous site  | **only its name** (for example `google.com`), only for the first page of a visit, never the full address |

Stored in the `page_views` table (migration `20261117000008_analytics.sql`) together with the day. **No** IP address, browser name, cookie, visitor id or
session id is stored, and a database check (`tests/db/smoke.sql`) fails if such a column is ever added.

## Who is not counted

- Visitors whose browser sends **Do Not Track** or **Global Privacy Control** (checked in the browser and again on the server).
- Obvious robots (by their browser name, which is only looked at and never stored) and automated browsers.
- Every build that is not the production one (`VITE_APP_ENV=production` is what turns counting on), including development (`pnpm dev`) and testing sites, because they share the database with the live site. Also builds made with `VITE_ANALYTICS=off`, and the maintenance page.
- The dashboard itself.

The browser stores nothing (no cookie, no local storage) for counting; a test checks this. The API answers every count with the same empty `204`, so the answer
reveals nothing, and a broken database never breaks the website.

## Reading it

Dashboard > **Analytics**: page views for 7 days, 30 days, 90 days or a year; the average per day, a bar chart (with the same numbers as a table), the top
pages, the sites that sent visitors, the languages and the devices. `GET /api/analytics?days=` returns the same (administrator only; `analytics_summary()` in the database does
the adding up). Page views are kept **400 days** and then removed by the daily clean-up.

## Setup

Run `supabase/migrations/20261117000008_analytics.sql` in the Supabase SQL editor (after `..._oauth_mcp.sql`). It has **not** been applied for you. The SQL was checked
against a throwaway local Postgres with `pnpm test:db`.
