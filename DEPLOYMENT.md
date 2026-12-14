# CricFlow deployment

This repository is prepared for a split deployment:

- **Frontend:** Vercel (Next.js; project root: `frontend`)
- **Backend:** Render (Express + Socket.IO; configured by `render.yaml`)
- **Database:** PostgreSQL (Neon, Render, or another managed PostgreSQL provider)
- **Redis:** a managed Redis provider with a TLS TCP URL (for example, Upstash Redis)

You need accounts with the hosting/database providers. Do not commit production secrets.

## 1. Provision PostgreSQL and Redis

Create a production PostgreSQL database and a Redis instance. Copy their connection URLs. Prisma expects PostgreSQL; ioredis expects a Redis TCP URL such as `rediss://...` (not an HTTPS REST endpoint).

Keep database credentials private.

## 2. Deploy the API on Render

1. Open [Render](https://render.com/) and connect the GitHub repository `atul-kushwaha01/cricketaddda`.
2. Choose **New > Blueprint** and select this repository. Render reads the root `render.yaml`.
3. Create the `cricflow-api` service.
4. Set the prompted values:
   - `DATABASE_URL`: production PostgreSQL connection string
   - `REDIS_URL`: Redis TCP connection string
   - `CLIENT_URL`: the exact Vercel frontend origin (you can update it after step 3)
   - `ADMIN_EMAIL`: an existing administrator email only if you intend to run the sample seed; otherwise leave it unset if Render permits.
   - Cloudinary values: set them if image uploads are required.
5. Deploy. The start command applies committed Prisma migrations with `prisma migrate deploy` before starting the API.
6. Confirm `https://YOUR-RENDER-SERVICE.onrender.com/health` returns JSON with `status: "ok"`.

**Important:** Render's free web service can spin down when idle. Use an appropriate paid instance for dependable live scoring and production traffic.

## 3. Deploy the frontend on Vercel

1. Open [Vercel](https://vercel.com/) and import `atul-kushwaha01/cricketaddda`.
2. Set **Root Directory** to `frontend`.
3. Keep the framework preset as Next.js.
4. Add these environment variables for Production (and Preview if desired):
   - `NEXT_PUBLIC_API_URL`: your Render API origin, with no trailing slash
   - `NEXTAUTH_URL`: your exact Vercel production origin
   - `NEXTAUTH_SECRET`: a strong random secret (generate separately from the backend JWT secret)
5. Deploy and copy the production Vercel origin.

## 4. Finish CORS configuration

In Render, set `CLIENT_URL` to the exact Vercel production origin, e.g. `https://cricflow.vercel.app` (no path or trailing slash). If using a custom domain, use that origin instead. Redeploy the API after changing it.

The same allowlist is used by HTTP CORS and Socket.IO.

## 5. Smoke test

- Open the frontend and check that public tournament pages load.
- Register a new account; verify the returned role is always `PLAYER`.
- Sign in and verify authenticated API calls work.
- Open a live match in two browser sessions and verify real-time score updates.
- Verify uploads if Cloudinary is configured.
- Check Render logs and Vercel deployment logs for errors.

## Administrator provisioning

Public signup must never create an administrator. Provision the first admin through a trusted one-time database operation or a controlled administrative script. Do not promote an account by editing the public registration request.

The sample Prisma seed expects `ADMIN_EMAIL` to refer to an existing administrator. It is not a first-admin bootstrap mechanism.

## Operational notes

- Configure backups and database connection limits with your PostgreSQL provider.
- Use a managed Redis instance with TLS and monitor its availability.
- Rotate credentials if they have ever been committed or shared.
- Configure custom domains only after the default deployment passes smoke tests.
