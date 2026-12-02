# Store Ratings

Store Ratings is a full-stack internship challenge project. Customers discover stores and submit ratings from 1 to 5. Store owners see the average rating and customer submissions for their assigned store. Administrators manage the store directory and user accounts.

**Stack** · React, React Router, and Vite · Express · PostgreSQL

## Account roles

Everyone signs in through the same page. The server enforces permissions and the app opens the workspace for the authenticated role.

| Role | Workspace | What you can do |
| --- | --- | --- |
| System Administrator | `/admin` | View platform totals, create accounts and stores, assign owners, and filter and sort the directories |
| Normal User | `/stores` | Register, search stores by name or address, and submit or edit a rating |
| Store Owner | `/owner` | Register and, once assigned a store, view its average rating and the customers who rated it |

Public registration offers Normal User and Store Owner accounts. Administrators create administrator accounts from **Users → Add user**. Customers and owners can change their passwords from the **Password** page.

## Run locally

Requires Node.js 22.12 or newer, npm, and Docker Compose or a PostgreSQL instance.

```sh
git clone --branch store-ratings-postgresql https://github.com/tejas2004-tk/roxiler.git
cd roxiler
npm ci
npm run setup
docker compose up -d --wait
npm run db:migrate
npm run db:admin
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies API requests to Express on port 4174. Use `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the local `.env` file to sign in. The setup command generates unique passwords and preserves an existing `.env`. Set your administrator details before running `npm run db:admin` for the first time.

To use an existing PostgreSQL server, create an application database, configure `DATABASE_URL` or the `PG*` values in `.env`, and skip the Docker Compose command. The configured database user needs permission to create objects in the target schema.

### Try the demo

Run `npm run db:demo` after migrating. It seeds eight fictional stores, two owner accounts, three customer accounts, and fifteen ratings. Re-running the seed preserves existing ratings and passwords.

| Sign in as | Credentials | Try this |
| --- | --- | --- |
| Administrator | `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` | Check the totals, filter users by role, and open an owner's account details |
| Asha, customer | `CUSTOMER_ASHA_EMAIL` and `CUSTOMER_ASHA_PASSWORD` in `.env.demo` | Edit her rating for Marigold Corner Groceries or submit the first rating for Cedar Court Bicycle Repair |
| Mira, store owner | `OWNER_MIRA_EMAIL` and `OWNER_MIRA_PASSWORD` in `.env.demo` | Check the rating and customer submissions for Banyan Lane Booksellers |

Both credentials files are generated locally and ignored by Git.

## Project structure

| Path | Contents |
| --- | --- |
| `client/src/` | React forms, role dashboards, store directories, and the rating dialog |
| `server/routes/` | Express routes for authentication, administration, store ratings, and owner dashboards |
| `shared/validation.js` | Form and API validation for names, emails, addresses, and passwords |
| `db/` | PostgreSQL migrations, constraints, indexes, and the store rating view |
| `scripts/` | Local setup, database migrations, administrator creation, and demo data |
| `test/` | Validation, password hashing, and PostgreSQL integration checks |

Names use 20–60 characters and addresses use up to 400. Passwords use 8–16 characters and include at least one uppercase letter and one special character. Emails are normalized and checked for validity. PostgreSQL enforces one rating per customer per store and scores from 1 to 5. The store rating view calculates averages from submitted ratings. Passwords use salted scrypt hashes, and sessions use HTTP-only cookies.

## Build and test

```sh
npm run build
npm test
npm start
```

Express serves the compiled app and API together at [http://127.0.0.1:4174](http://127.0.0.1:4174). For an HTTPS deployment, set `APP_ORIGIN` to the public origin and `COOKIE_SECURE=true`.

Set `TEST_DATABASE_URL` in `.env` to include the PostgreSQL integration test. Use a database where the test account can create schemas. The suite creates and removes its own test schema.
