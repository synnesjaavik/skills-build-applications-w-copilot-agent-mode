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

- Presentation tier decision: Implement each route as a small React component that uses the shared `getJson` client, tracks loading/error state, and renders explicit loading, success, empty, and accessible error content.
- Logic tier decision: Keep HTTP concerns in Express routes and validation, aggregation, and recommendation behavior in explicit functions in `octofitService.ts`. Convert invalid input and missing resources into deliberate 4xx responses rather than allowing Mongoose cast or missing-data errors to become 500 responses.
- Data tier decision: Put required fields and defaults on Mongoose schemas. Keep stable demo records in `seed.ts` using upserts and preserve unrelated records; remove a seeded user's membership from its previous team when the fixture moves.
- Activity tracking approach: Validate both IDs with Mongoose `ObjectId.isValid`, verify that matching users and teams exist, and reject invalid or missing references with 4xx responses. On create, compute `points` from submitted `minutes`, default `occurredAt` to the current time, and persist the submitted user, team, type, and minutes.
- Team management approach: Require `name` and `mascot`, default `members` to an empty array, validate or attach submitted member IDs, and expose teams through stable list/create API responses.
- Leaderboard approach: Aggregate `Activity.points` by team, sort descending, include teams only when they have a valid team reference and activity points, and add a 1-based rank while returning `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Find the user by the decoded email. Prefer a recent activity focus, then the user's fitness goal, and otherwise return a representative workout. Return a 404-style 4xx for unknown users and include a reason tied to the selected activity or goal.

## Test plan

Run the smallest checks in dependency order:

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Checks Mongoose required fields, team member defaults, and idempotent seed behavior.
  - Current result: 4 model-validation failures and 1 passing seed test. These indicate incomplete schema requirements, not a seed failure.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Checks activity/team validation and creation, leaderboard ranking, and workout recommendation behavior.
  - Current result: 4 failures. Activity and team creation are placeholders; leaderboard aggregation is missing; and workout suggestions lack reason/user-pattern behavior.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Checks API rendering and accessible loading, empty, and error states.
  - Current result: 15 failures because the capability components remain implementation placeholders.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Verifies backend TypeScript and catches type-level integration errors.
  - Current result: passes.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Verifies React/TypeScript compilation and Vite production bundling.
  - Current result: passes.
