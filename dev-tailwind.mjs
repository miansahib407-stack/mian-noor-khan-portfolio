import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tailwindCli = path.join(root, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const child = spawn(process.execPath, [tailwindCli, '-i', './src/tailwind.css', '-o', './tailwind.css', '--watch'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, BROWSERSLIST_IGNORE_OLD_DATA: 'true' }
});

child.on('error', error => {
    console.error(`Unable to start Tailwind: ${error.message}`);
    process.exit(1);
});

child.on('exit', code => {
    process.exit(code ?? 0);
});

process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
