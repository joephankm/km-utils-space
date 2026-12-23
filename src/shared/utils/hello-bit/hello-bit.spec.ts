import { expect, it } from 'vitest';
import { helloBit } from './hello-bit.js';

it('renders with the correct text', () => {
  expect(helloBit()).toEqual('hello world');
});
