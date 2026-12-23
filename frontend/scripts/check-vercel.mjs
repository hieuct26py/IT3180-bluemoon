import { loadEnv } from 'vite';
import { deploymentApi } from './deployment.mjs';

try {
  deploymentApi(loadEnv('production', process.cwd(), 'VITE_'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
