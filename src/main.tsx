import { greet } from '@repo/shared-lib';

const root = document.getElementById('root');
if (root) root.textContent = greet('World');
