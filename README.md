# Savanna Trails — Phase 1 + Phase 2

A Kenya safari operator website with a React + TypeScript frontend, Express API, MongoDB database and protected admin dashboard. “Savanna Trails” is a working brand placeholder.

## Requirements
- Node.js 18 or newer
- A MongoDB Atlas database (or local MongoDB)

## 1. Install dependencies
From the project root:

```bash
npm install
npm run install:server
```

## 2. Configure MongoDB and the administrator
1. Open `server/.env.example` and copy it to `server/.env`.
2. Replace `MONGODB_URI` with your MongoDB Atlas connection string. Create a database user and allow your development IP in Atlas Network Access.
3. Replace `JWT_SECRET` with a long random secret (at least 32 characters).
4. Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (at least 12 characters).
5. Set `CLIENT_ORIGIN=http://localhost:5173` for local development.

Create your admin login:

```bash
npm --prefix server run seed:admin
```

Optionally load the sample safari packages and destinations into MongoDB:

```bash
npm --prefix server run seed:content
```

These sample package prices are illustrative. Confirm real rates, inclusions, park fees and availability before publishing them.

## 3. Start the frontend and backend
Open two terminals in the project root.

Terminal 1:

```bash
npm run dev
```

Terminal 2:

```bash
npm run dev:server
```

Frontend: http://localhost:5173
Admin dashboard: http://localhost:5173/admin
API health check: http://localhost:5000/api/health

## Admin dashboard
Sign in using the email and password configured in `server/.env`. The dashboard supports:
- Overview statistics and latest enquiries
- Enquiry status updates: new, contacted, quoted, confirmed and closed
- Create, edit, hide and delete safari packages
- Create, edit, hide and delete destinations

The admin token is stored in browser local storage. Sign out when using a shared computer. Use HTTPS in production.

## API routes
Public:
- `GET /api/health`
- `POST /api/enquiries`
- `GET /api/packages`
- `GET /api/destinations`
- `POST /api/auth/login`

Protected (send `Authorization: Bearer <token>`):
- `GET /api/auth/me`
- `GET /api/admin/stats`
- `GET /api/admin/enquiries`
- `PATCH /api/admin/enquiries/:id`
- `GET|POST /api/admin/packages`
- `PATCH|DELETE /api/admin/packages/:id`
- `GET|POST /api/admin/destinations`
- `PATCH|DELETE /api/admin/destinations/:id`

## Production build
```bash
npm run build
```
Frontend output is generated in `dist/`. Deploy the API separately (for example, Render or Railway) and set its environment variables there. Set `VITE_API_URL` at frontend build time to the deployed API base URL ending in `/api`; set the API's `CLIENT_ORIGIN` to the deployed frontend origin.

## Important launch checklist
- Replace the placeholder business name, logo, phone, email and contact details.
- Replace demo images with photography you own or are licensed to use.
- Verify every price, itinerary, park fee, accommodation, vehicle and availability detail.
- Use a strong unique JWT secret and admin password; never commit `.env` files.
- Configure database backups, HTTPS, monitoring and an email notification provider before relying on enquiries operationally.
- This phase stores enquiries in MongoDB and provides dashboard management. It does not yet send email/WhatsApp notifications, collect payments, guarantee availability or confirm a safari automatically.
# splinder-trails-safari
