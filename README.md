# Agro Media Flow

Full-stack video production workflow and team tracker built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **MongoDB (Mongoose)**, and **JWT Authentication**, organized following the **MVC Pattern**.

## Architecture (MVC Pattern)

- **Models (`src/models/`)**: Mongoose schemas (`User`, `Video`, `Task`, `Log`)
- **Controllers (`src/controllers/`)**: Business logic (`authController`, `userController`, `videoController`, `taskController`, `dashboardController`, `logController`, `adminController`, `workflowHelpers`)
- **Views (`src/app/` & `src/components/`)**: Responsive mobile-friendly Tailwind UI pages & components powered by **SWR** (deduplicated single-call data fetching)
- **Middleware (`src/proxy.ts` & `src/middleware/withAuth.ts`)**: Request route protection & API role-based authorization HOF

## Workflow Features

1. **Dual Assignment Mode at Every Stage (`Shooting → Editing → Checking → Cutting → Publishing → Published`)**:
   - **Single Employee** assignment OR **Forward to All** (`Open to Accept`)
   - Atomic first-come acceptance locking with team-wide visibility of who accepted/owns each stage
2. **Shooting Upload Form**: Video ID, Video Name, Category, Shooting Date, Language
3. **Editing Stage**: Work Status (`In Progress`), `Path of the vdo` (supports URLs & UNC paths), no remarks input
4. **Checking & Rework Loop**: Approve & forward to Cutting OR **Send Back for Rework** with remark visible to both Checker & Editor
5. **Video Cutting Stage**: Auto-generates child parts (`{parentId}V1`, `V2`, ...) with Thumbnail links and per-part / bulk Publisher assignment
6. **Publishing Stage**: Title, Channel Name, Date of Publish, Optional Scheduled Date, Publish Link

## Local Setup

1. Copy `.env.example` to `.env.local` and configure `MONGODB_URI` and `JWT_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Seed demo users (optional — demo accounts also auto-seed if `users` collection is empty on first login):
   ```bash
   npm run seed
   ```
4. Run development server:
   ```bash
   npm run dev
   ```

## Demo Accounts

- **Admin**: `admin@agromedia.demo` / `admin123`
- **Shooting**: `shoot@agromedia.demo` / `123456`
- **Editors**: `editor@agromedia.demo`, `editor2@agromedia.demo` / `123456`
- **Checkers**: `checker@agromedia.demo`, `checker2@agromedia.demo` / `123456`
- **Video Cutting**: `cutting@agromedia.demo`, `cutting2@agromedia.demo` / `123456`
- **Publishers**: `publish@agromedia.demo`, `publish2@agromedia.demo` / `123456`

## Deployment (Vercel / Render)

- **Vercel**: Connect repository, set Root Directory to `agro-media-next`, configure `MONGODB_URI` & `JWT_SECRET` in Project Environment Variables, ensure MongoDB Atlas Network Access allows `0.0.0.0/0`.
- **Render**: Includes `render.yaml`. Set `MONGODB_URI` in Render dashboard Environment Variables.
