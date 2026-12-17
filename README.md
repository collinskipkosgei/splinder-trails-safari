# Savanna Trails

A website for a Kenya safari operator. Visitors browse safari packages and destinations and send enquiries. Staff manage everything from a protected admin dashboard.

> "Savanna Trails" is a placeholder brand name.

## Features

**Public site**
- Safari packages and destinations
- Enquiry submission

**Admin dashboard**
- Overview statistics and latest enquiries
- Enquiry tracking: new, contacted, quoted, confirmed, closed
- Create, edit, hide and delete packages and destinations

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express |
| Database | MongoDB (Atlas or local) |
| Authentication | JSON Web Tokens (JWT) |

## Getting started

### Prerequisites
- Node.js 18 or newer (a currently supported LTS release is recommended)
- A MongoDB Atlas database or a local MongoDB server

### 1. Install dependencies

From the project root:

```bash
npm install
npm run install:server
```

### 2. Set up environment variables

Copy the example file:

```bash
cp server/.env.example server/.env
```

On Windows Command Prompt, use `copy server\.env.example server\.env`.

Then edit `server/.env`:

| Variable | Value |
|---|---|
| `MONGODB_URI` | Your MongoDB connection string |
| `JWT_SECRET` | A random secret of at least 32 characters |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD` | A strong password of at least 12 characters |
| `CLIENT_ORIGIN` | `http://localhost:5173` for local development |

If you use Atlas, create a database user and allow your IP address under **Network Access**.

### 3. Create the admin account

```bash
npm --prefix server run seed:admin
```

Optionally, load sample packages and destinations:

```bash
npm --prefix server run seed:content
```

> Sample prices are illustrative only.

### 4. Run the app

Open two terminals in the project root.

```bash
# Terminal 1: frontend
npm run dev
```

```bash
# Terminal 2: API
npm run dev:server
```

| Service | URL |
|---|---|
| Website | http://localhost:5173 |
| Admin dashboard | http://localhost:5173/admin |
| API health check | http://localhost:5000/api/health |

Sign in to the dashboard with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` you set.

## API reference

### Public

| Method | Route |
|---|---|
| GET | `/api/health` |
| GET | `/api/packages` |
| GET | `/api/destinations` |
| POST | `/api/enquiries` |
| POST | `/api/auth/login` |

### Protected

Send the header `Authorization: Bearer <token>`.

| Method | Route |
|---|---|
| GET | `/api/auth/me` |
| GET | `/api/admin/stats` |
| GET | `/api/admin/enquiries` |
| PATCH | `/api/admin/enquiries/:id` |
| GET, POST | `/api/admin/packages` |
| PATCH, DELETE | `/api/admin/packages/:id` |
| GET, POST | `/api/admin/destinations` |
| PATCH, DELETE | `/api/admin/destinations/:id` |

## Deployment

Build the frontend:

```bash
npm run build
```

The output goes to `dist/`. Deploy the API separately (for example on Render or Railway) with its environment variables.

- Set `VITE_API_URL` when building the frontend, to the deployed API URL ending in `/api`.
- Set `CLIENT_ORIGIN` on the API to the deployed frontend origin.

## Security notes
- The admin token is stored in browser local storage. Sign out on shared computers.
- Use HTTPS in production.
- Never commit `.env` files.

## Current limitations

The app stores enquiries and lets staff manage them. It does not yet:
- Send email or WhatsApp notifications
- Collect payments
- Check availability or confirm bookings automatically

## Launch checklist
- [ ] Replace the placeholder name, logo, phone, email and contact details
- [ ] Replace demo images with photos you own or are licensed to use
- [ ] Verify prices, itineraries, park fees, accommodation, vehicles and availability
- [ ] Set a unique JWT secret and a strong admin password
- [ ] Configure database backups, HTTPS and monitoring
- [ ] Add an email notification provider before relying on enquiries