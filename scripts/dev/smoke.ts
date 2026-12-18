// Smoke test for the latest code change.

// [GUARD] Dev scripts should never run in PROD.
if (process.env.NODE_ENV === 'production') throw new Error('`dev:smoke` must not run in production.');
