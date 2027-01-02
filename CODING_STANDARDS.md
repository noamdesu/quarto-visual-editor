# Coding standards

For reviews. What a tool can check belongs in `npm run verify` instead.

## Tests

- **The first error is the one reported.** Cleaning up after a test (`finally`, `afterEach`, deleting its folder) reports its own trouble beside the test's error, never in its place.
- **A check that something is impossible has been seen failing.** "The app refuses control" also passes when the app crashed or the attempt was wrong. So the same attempt has to succeed where it is allowed, on each system, and the check has to tell a refusal from a crash. Where that hasn't been seen, the code or the report says so.
