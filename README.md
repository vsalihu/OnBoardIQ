# OnboardIQ Contractor Onboarding Prototype

OnboardIQ is a cloud-ready distributed web application prototype for the COMP60010 Enterprise Cloud & Distributed Web Applications assignment. It automates contractor/vendor onboarding by collecting applicant details, applying pre-filtering rules, accepting CV/photo uploads, extracting data from a fillable PDF alternative, and notifying administrators when an applicant is approved.

## What It Implements

- Applicant-facing multi-step onboarding workflow.
- Rule-based pre-filtering for education and experience.
- CV and recent photograph upload for approved applicants.
- Downloadable editable PDF application form.
- Completed PDF upload and structured field extraction.
- Admin dashboard with applicant list, status, score, evidence, assets and notification status.
- Protected admin login with demo credentials for the local prototype.
- Advanced workflow statuses: auto approved, needs review, shortlisted, invited to interview, onboarding complete and rejected.
- Explainable screening intelligence with readiness score, domain keyword signals, risk flags and CV evidence.
- Audit timeline for submission, screening, upload, PDF extraction, notification and admin status changes.
- Operational analytics for workflow distribution, source mix, readiness score and top countries.
- Email notification service for approved applications.
- Free-tier friendly local persistence and email preview mode.
- Shared validation/rule logic with tests.

## Technology Choice

The project uses React, Vite, TypeScript and Express because this stack is fast to develop, easy to demonstrate locally, and maps cleanly to cloud deployment:

- **React + Vite:** modern interactive UI with a fast development server.
- **TypeScript:** safer data contracts between UI, API and business rules.
- **Express REST API:** clear distributed application boundary.
- **Zod:** runtime validation for submitted applicant data.
- **Multer:** controlled file upload handling.
- **pdf-lib:** generated fillable PDF forms and deterministic PDF field extraction.
- **Nodemailer:** SMTP-compatible email alerts with local preview fallback.
- **Local JSON/files for prototype:** no paid services needed, but the storage boundary can be swapped for MongoDB Atlas, Supabase, Firebase Storage or AWS S3.
- **MongoDB Atlas optional storage:** when `MONGODB_URI` is set, application records are stored in Atlas automatically.

## Run Locally

```bash
npm install
npm run dev
```

Open the web app at:

```text
http://127.0.0.1:5173
```

The API runs at:

```text
http://127.0.0.1:4000
```

Admin console demo login:

```text
Manager: manager@onboardiq.local / manager123
Employee: employee@onboardiq.local / employee123
```

The manager can read, update, reject, delete, approve interview movement and complete onboarding. The employee can read applications, shortlist/approve an applicant, and request manager approval before an applicant is invited to interview.

Managers also have a **User management** panel in the admin dashboard. They can:

- Create new manager or employee accounts.
- Set granular permissions for each account.
- Edit existing users' roles and permissions.
- Reset a user's password.

## Build and Test

```bash
npm test
npm run build
```

## Environment

Copy `.env.example` to `.env` if you want to configure admin email or SMTP.

When SMTP variables are not supplied, approved application notifications are written as preview email files under `server/data/outbox`. This keeps the prototype usable without paid services or external credentials.

## Connect MongoDB Atlas

The app uses local JSON storage by default. To switch to MongoDB Atlas:

1. In Atlas, keep the free cluster selected.
2. Choose the **Node.js** driver connection method.
3. Copy the connection string.
4. Create a `.env` file in the project root.
5. Add your connection string:

```env
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/onboardiq?retryWrites=true&w=majority&appName=Cluster0
MONGODB_DB=onboardiq
```

If Atlas gives you a URL ending with `mongodb.net/?appName=Cluster0`, replace `/?` with `/onboardiq?` so the database name is included.

Then restart the app:

```bash
npm run dev
```

The database collection will be created automatically:

```text
Database: onboardiq
Collection: applications
Collection: admins
```

Keep `MONGODB_URI` server-side only. Do not add it to any `VITE_` frontend environment variable.

## Screening Rules

The rule engine follows the case study flow:

- `College`, `Bachelor's Degree`, `Masters` and `PhD` continue.
- `High School` and `None` close the application.
- `5+ years` and `10+ years` continue.
- `Less than 5 years` closes the application.
- Approved applications must include both CV and recent photograph.
- Approved applications trigger an admin notification.

The rules live in `shared/rules.ts` and are tested in `shared/rules.test.ts`.

## API Surface

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/applications/evaluate` | Validate and score applicant profile |
| `POST` | `/api/applications` | Submit online application and uploads |
| `POST` | `/api/auth/login` | Admin login and API token issue |
| `GET` | `/api/users` | Manager-only list of admin users |
| `POST` | `/api/users` | Manager-only create admin user |
| `PATCH` | `/api/users/:id` | Manager-only update user role, password and permissions |
| `GET` | `/api/applications` | Protected admin list, stats and analytics |
| `GET` | `/api/applications/:id` | Protected admin application detail |
| `PATCH` | `/api/applications/:id/status` | Protected admin workflow status update |
| `DELETE` | `/api/applications/:id` | Manager-only application deletion |
| `GET` | `/api/applications/pdf/template/download` | Download fillable PDF |
| `POST` | `/api/applications/pdf` | Upload completed PDF, extract fields and process |

## Cloud Deployment Plan

A production/free-tier deployment can use:

- **Frontend:** Vercel or Azure Static Web Apps.
- **API:** Render, Railway, Azure App Service or AWS Elastic Beanstalk.
- **Database:** MongoDB Atlas free tier or Supabase Postgres.
- **Object storage:** Supabase Storage, Firebase Storage or AWS S3.
- **Email:** SendGrid, Resend, Gmail SMTP app password or AWS SES sandbox.

The prototype deliberately separates UI, API, rules, storage and notification code so these services can be replaced without rewriting the application workflow.

## Assignment Evidence

The project includes the items needed for the marking criteria:

- **Solution design:** documented architecture and technology rationale.
- **Functionality:** working applicant workflow, PDF path, admin dashboard, uploads and email notification.
- **UI/UX:** responsive, modern, animated operational interface with protected admin console, analytics and status workflow.
- **Permissions:** role-based manager/employee workflow with manager approval before interview and manager-controlled user permissions.
- **Documentation:** README plus architecture, wireframes and presentation notes under `docs/`.
- **Future development:** listed in `docs/ARCHITECTURE.md` and `docs/PRESENTATION.md`.
