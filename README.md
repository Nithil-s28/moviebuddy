# CinemaBuddy 🎬

A full-stack platform for solo movie-goers to find nearby people interested in watching the same film — connect, chat, and go together!

---

## Tech Stack
- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express + Socket.io
- **Database**: PostgreSQL (via `pg` Pool)
- **Movie Data**: Watchmode API
- **Auth**: JWT + bcryptjs

---

## Setup Instructions

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### 1. Database Setup
```bash
# Create the database (username: nithil, password: nithil)
createdb -U nithil cinemabuddy

# Run migrations
cd server
npm run migrate
```

### 2. Server Setup
```bash
cd server
# Edit .env with your credentials if needed
npm run dev
# Runs on http://localhost:5000
```

### 3. Client Setup
```bash
cd client
npm run dev
# Runs on http://localhost:5173
```

---

## Environment Variables

### server/.env
```
PORT=5000
DATABASE_URL=postgresql://nithil:nithil@localhost:5432/cinemabuddy
JWT_SECRET=cinemabuddy_super_secret_jwt_key_2024
WATCHMODE_API_KEY=nXE8uvqJO8Oqq3g3tSWF0kvOhMbH07RNQsOXzGnN
CLIENT_ORIGIN=http://localhost:5173
```

### client/.env
```
VITE_API_BASE_URL=http://localhost:5000
VITE_WATCHMODE_API_KEY=nXE8uvqJO8Oqq3g3tSWF0kvOhMbH07RNQsOXzGnN
```

---

## Features
- 🎬 Browse now-playing movies via Watchmode API
- 🍿 Auto-register interest when viewing a movie page
- 👥 Find movie buddies filtered by gender, age, city
- 🤝 Send/accept connection requests
- 💬 Real-time DM and group chat via Socket.io
- 👤 Edit profile (name, age, gender, city)
- 🔐 JWT authentication
