// Free experiments for fun, not tied to any task.

import { helloBit } from '@km8/utils.sandbox.hello-bit';

// [GUARD] Dev scripts should never run in PROD.
if (process.env.NODE_ENV === 'production') throw new Error('`dev:sandbox` must not run in production.');

console.log(helloBit());
