# Warehouse Management System
url : http://warehouse-webapp-env.eba-vxgitzng.us-east-1.elasticbeanstalk.com/

**B9IS123 — Programming for Information Systems**
Student: [Your Name] — [Student Number]
Programme: 2526_TMD1
Lecturer: Paul Laird

By submitting this assignment, I confirm that this is all my own work, that any sources used have been referenced, that I have followed the Generative AI instructions in the brief, and that I understand the college's academic integrity rules.

---

## What this is

A warehouse management information system for a small hardware retailer. Staff record what comes in and goes out, and a manager can see what stock is running low before it runs out. The system replaces the paper/spreadsheet tracking a small shop would normally use.

I picked a hardware retailer because they carry a mix of bulky items, high-turnover items, and slow-moving stock — a realistic fit for a warehouse system without being overcomplicated for a proof of concept.

---

## Requirements

Two roles: **Manager** and **Warehouse staff**.

**Functional requirements:**
- Users register and log in. The first registered user becomes Manager, everyone after becomes Staff.
- Managers can promote or demote other users (not themselves).
- Managers can create, read, update and delete warehouse locations.
- Managers can create, read, update and delete products, each tied to a location.
- Any logged-in user can record an IN or OUT stock movement against a product.
- The system will not let an OUT movement push stock below zero.
- Products can be searched by name or SKU, filtered by location, filtered to low-stock only, and sorted by any column.
- Stock movements can be filtered by type and by product.
- Managers can view a summary report: total products, total units, inventory value, out-of-stock count, units in/out, breakdown by location, and products below reorder level.

**Data requirements:**
Four tables — users, locations, products, stock_movements. A location has many products, a product has many movements, and every product and movement is tied to the user who created it. Products have CHECK constraints so price, quantity and reorder level can never go negative. Deleting a location that still has products is blocked, and deleting a product that has movements on record is blocked — both return a 409 with a clear message.

**Non-functional:**
- Frontend and backend are fully separated. The React app never touches the database directly, every action is an API call.
- Input is validated on both sides — Pydantic models on the backend, matching checks in the React forms.
- Passwords are stored as PBKDF2-SHA256 hashes with per-user salt (200,000 rounds). Sessions use signed JWTs valid for 8 hours.

---

## Architecture

**Backend:** FastAPI with SQLAlchemy 2.0 as the ORM, talking to a SQLite file (`warehouse.db`). SQLite foreign keys are enabled per-connection with a `PRAGMA foreign_keys=ON` listener, because SQLite doesn't enforce them by default.

**Frontend:** React (Vite). A small `api.js` helper wraps `fetch`, attaches the bearer token from localStorage, parses FastAPI's `detail` field into a readable error, and clears the session and reloads on a 401.

**No post-and-refresh anywhere.** Every form submits via fetch and updates React state from the JSON response.

---

## CRUD endpoints

**Users:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /users`, `PUT /users/{id}/role`

**Locations (full CRUD):** `GET /locations`, `POST /locations`, `PUT /locations/{id}`, `DELETE /locations/{id}`

**Products (full CRUD):** `GET /products` (with search, filter, sort), `GET /products/{id}`, `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}`

**Stock movements:** `GET /movements` (filter by type and product), `POST /movements`

**Reporting:** `GET /reports/summary` (manager only)

Role checks use FastAPI dependencies (`get_current_user`, `require_manager`), so manager-only endpoints return 403 for staff automatically.

---

## Additional features

- Search, filter and sort on products and movements.
- Low-stock rows highlighted red in the products table and listed separately in the report.
- Every stock change is logged as a movement row with the user and timestamp, giving a full audit trail. Product quantity is just the running total.
- Creating a product with an initial quantity automatically writes an "Initial stock" IN movement.
- Delete protection on locations and products.
- JWT auth with role-based tabs — staff never see the Locations, Users or Report tabs.

---

## Running locally

**Backend:**

cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload

Runs on http://127.0.0.1:8000, Swagger docs at `/docs`. SQLite file is created automatically on first run.

**Frontend:**


cd frontend
npm install
npm run dev

Runs on http://localhost:5173.

**First run:** register (you become Manager), create locations, add products, record IN/OUT movements, then open the Report tab. Register a second user to see the staff view.

---

## Deployment

The app is deployed on **AWS Elastic Beanstalk**. The environment runs the FastAPI backend and serves the built React frontend from the same origin, so there's no CORS issue in production — CORS is only relaxed for localhost during development.

There's a **GitHub Actions** workflow with two jobs:

- **Build** — installs Python and npm dependencies, builds the React app into the backend's static folder, and runs the backend tests.
- **Deploy** — on a push to main (after Build passes), zips the app and deploys to Elastic Beanstalk.

Both jobs run on every push, so a failing build stops the deploy before it reaches the live environment.

---

## Testing

Tests are written with pytest and use an in-memory SQLite database, so the real `warehouse.db` is never touched. Run from `backend/`:


pytest -v


Result: **21 passed in 2.04s**.

`backend/tests/test_unit.py` — 20 unit tests:
- Password hashing: PBKDF2 round trip, wrong password rejected, malformed hash rejected.
- Users: first user becomes manager, second becomes staff, duplicate registration blocked, wrong password blocked, `/auth/me` returns the current user.
- Locations: manager-only access, create and read, update, delete blocked when products exist.
- Products: invalid location rejected, create and read, negative price rejected, update, delete blocked when movements exist.
- Movements: IN increases quantity, OUT blocked when it would take stock below zero.
- Report: totals match the underlying products.

`backend/tests/test_integration.py` — 1 end-to-end test that walks through the real API the way the React frontend does:

register (becomes manager) → login → create location → create product (qty 5) → record OUT of 3 → fetch product and confirm qty is 2 → try OUT of 10 and expect 409 → check movement list has exactly one IN and one OUT. This exercises routing, auth dependency, ORM, SQLite and response shape together.

---

## Project structure

backend/
init.py
requirements.txt
database.py engine, session, FK pragma
models.py User, Location, Product, StockMovement
schemas.py Pydantic request/response models
auth.py PBKDF2 hashing + JWT
main.py FastAPI app and routes
tests/
conftest.py
test_unit.py
test_integration.py

frontend/
index.html
package.json
vite.config.js
src/
main.jsx
App.jsx
Auth.jsx
Products.jsx
Locations.jsx
Movements.jsx
Users.jsx
Report.jsx
api.js
styles.css

docs/
demo.md

.github/workflows/
deploy.yml

.gitignore
README.md


---



## References

**Framework and library docs:**
- FastAPI — https://fastapi.tiangolo.com/
- SQLAlchemy 2.0 — https://docs.sqlalchemy.org/en/20/
- Pydantic — https://docs.pydantic.dev/latest/
- PyJWT — https://pyjwt.readthedocs.io/
- React — https://react.dev/
- Vite — https://vitejs.dev/

**Specific docs used while building:**
- FastAPI CORS — https://fastapi.tiangolo.com/tutorial/cors/
- Vite project root and index.html — https://vitejs.dev/guide/#index-html-and-project-root
- ReactDOM createRoot — https://react.dev/reference/react-dom/client/createRoot
- React conditional rendering — https://react.dev/learn/conditional-rendering
- React useState — https://react.dev/reference/react/useState
- React controlled inputs — https://react.dev/reference/react-dom/components/input
- React controlled forms — https://react.dev/reference/react-dom/components/form

**Troubleshooting:**
- React form preventDefault — https://stackoverflow.com/questions/50193227/react-form-submit-preventdefault
- Fetch 401 redirect — https://stackoverflow.com/questions/54901337/handle-401-response-in-fetch-api
- FastAPI rollback on IntegrityError — https://stackoverflow.com/questions/71603902/how-to-rollback-database-session-in-fastapi

**AI assistance:**
- The GitHub Actions workflow file was drafted with AI help and adjusted to fit this repo.
- Some CSS was reorganised with AI help for readability.
- The report endpoint query structure was refined with AI assistance.