# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Use React 19 components and React Router routes for the four capabilities, with the shared `src/api/client.ts` to fetch relative `/api` URLs. Each view renders loading, success, empty, and accessible error states.
- Logic tier decision: Keep Express routes thin and put validation, database operations, aggregation, and user-facing HTTP errors in explicit `octofitService.ts` functions. Invalid input and missing resources return deliberate 400 or 404 responses rather than CastError 500 responses.
- Data tier decision: Use Mongoose schemas with required fields and ObjectId references for users, teams, activities, and workouts. The seed script uses stable upserts and member reconciliation without clearing unrelated application records.
    Added required fields.
- Activity tracking approach: Validate `userId`, `teamId`, `type`, and positive numeric `minutes`; verify both references exist; store submitted references and type/minutes with `points` equal to minutes and a newly computed `occurredAt`.
- Team management approach: Require a non-empty team name and mascot, default members to an empty array, and accept an array of existing user IDs. Return 400 for invalid input and 404 when a referenced member is missing.
- Leaderboard approach: Sum each activity's `points` by team ID, include teams with a zero total, sort descending by points, and add 1-based ranks. Sort tied teams by name to keep ordering deterministic.
- Workout suggestions approach: Find the user by email and then their latest activity. Map recent run/walk/cycle activity to endurance and strength activity to strength; fall back to the user's fitness goal, select a matching workout, and explain the recommendation in a `reason`.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
- API command: `npm run test:api --prefix octofit-tracker/backend`
- Frontend command: `npm test --prefix octofit-tracker/frontend`
- Backend build command: `npm run build --prefix octofit-tracker/backend`
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
