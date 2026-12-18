// Free experiments for fun, not tied to any task.

// [GUARD] Dev scripts should never run in PROD.
if (process.env.NODE_ENV === 'production') throw new Error('`dev:sandbox` must not run in production.');

console.log('Hello World!');
