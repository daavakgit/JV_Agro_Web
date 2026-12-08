# J&V AGRO INDUSTRIES — Production Deployment Guide

This guide walks through deploying the independent **J&V Agro Web Application** across:
- **Database:** MongoDB Atlas (`jv_agro_web_db`)
- **Backend API:** Render
- **Frontend Web App:** Vercel

---

## Step 1: Configure MongoDB Atlas (`jv_agro_web_db`)

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/) and create a dedicated cluster (M0 Free Tier or higher).
2. Under **Database Access**, create a database user (e.g., `jv_agro_admin`) with **Read and write to any database** permissions and a strong password.
3. Under **Network Access**, whitelist your Render outbound IP addresses (or temporarily allow `0.0.0.0/0` with strong credentials).
4. Click **Connect → Drivers** and copy your connection string, appending the database name `jv_agro_web_db`:
   ```env
   DATABASE_URL="mongodb+srv://jv_agro_admin:<PASSWORD>@cluster0.xxxxx.mongodb.net/jv_agro_web_db?retryWrites=true&w=majority"
   ```

---

## Step 2: Deploy Backend to Render

1. Push the `JV_Agro_Web` repository to GitHub/GitLab.
2. In [Render Dashboard](https://dashboard.render.com/), click **New → Web Service**.
3. Connect the repository and configure:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install && npx prisma generate && npm run build`
   - **Start Command:** `npm start`
4. Add **Environment Variables** in Render:
   - `NODE_ENV` = `production`
   - `PORT` = `5000`
   - `DATABASE_URL` = *(Your MongoDB Atlas URI from Step 1)*
   - `JWT_SECRET` = *(Generate a 64-character cryptographically random secret)*
   - `JWT_EXPIRES_IN` = `7d`
   - `FRONTEND_URL` = `https://your-vercel-app.vercel.app`
5. Deploy the service. Once live, verify health at:
   `https://<your-render-service>.onrender.com/api/health`
6. *(Optional)* Run Prisma DB push / initial seed once via Render Shell:
   ```bash
   npx prisma db push
   npm run seed
   ```

---

## Step 3: Deploy Frontend to Vercel

1. In [Vercel Dashboard](https://vercel.com/), click **Add New → Project** and import your repository.
2. Configure project settings:
   - **Framework Preset:** Next.js
   - **Root Directory:** `frontend`
   - **Install Command:** `npm install --legacy-peer-deps`
   - **Build Command:** `npm run build`
3. Add **Environment Variable**:
   - `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com/api`
4. Click **Deploy**.
5. After deployment succeeds, update `FRONTEND_URL` in Render to match your live Vercel domain and sign in using the default Admin account, then immediately change the default password in **Settings → Change Account Password**.

