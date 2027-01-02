// Turns the git hooks on, after `npm ci`. Without git, or outside a clone, there is nothing to turn on.
import { spawnSync } from 'node:child_process';

spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
