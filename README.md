# itsc3155-final-project
Job application tracking and hiring discussion web application
## Automated Testing

The backend test suite uses Vitest, Supertest, and a separate PostgreSQL test database. Tests cover authentication, account management, application tracking, job listings, discussion posts and comments, OAuth account linking, input validation, and resource ownership.

### Running Tests

From the project root:

```bash
npm ci
docker compose up -d db
docker compose exec db createdb -U postgres job_tracker_test
npm test
```

The test database only needs to be created once. Database migrations run automatically before the test suite.

Tests use `job_tracker_test` instead of the development database. Test records are cleared before each test to ensure isolation and repeatable results.

To run an individual test file:

```bash
npm test -- tests/applications.test.ts
```

To check TypeScript compilation:

```bash
npm run typecheck
```