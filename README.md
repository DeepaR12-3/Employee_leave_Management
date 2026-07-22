# Employee Leave Management System

A simple full-stack leave management app using HTML, CSS, JavaScript, Node.js, Express, and Supabase as the database.

## Features

- Employee registration and login
- Admin registration and login via admin code
- Apply leave with leave type, date range, and reason
- View leave status, leave history, and leave balances by type
- Admin dashboard to approve, reject, view, and delete leave requests
- Supabase database backend

## Setup

1. Copy `.env.example` to `.env` and set your Supabase project values.
2. Create the `users` and `leaves` tables in Supabase using the SQL below.
3. Install dependencies and start the server.

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser.

> Optional: set `LEAVE_LIMIT` in `.env` to control the annual leave day cap.

## Supabase schema

```sql
create table users (
  id serial primary key,
  name text not null,
  email text not null unique,
  employee_id text not null unique,
  password_hash text not null,
  role text not null default 'employee',
  created_at timestamptz default now()
);

create table leaves (
  id serial primary key,
  user_id int references users(id) on delete cascade,
  leave_type text not null,
  from_date date not null,
  to_date date not null,
  reason text not null,
  status text not null default 'Pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

## Notes

- Use the admin registration code from `.env` to create an admin account.
- The app uses JWT tokens stored in `localStorage` for session management.
- Requests are served from Express and static pages are under `public/`.
