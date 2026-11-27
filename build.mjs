import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFile = path.join(root, 'mianportfolio.html');
const outputDirectory = path.join(root, 'dist');
const tailwindCli = path.join(root, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const tailwind = spawnSync(process.execPath, [tailwindCli, '-i', './src/tailwind.css', '-o', './tailwind.css', '--minify'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, BROWSERSLIST_IGNORE_OLD_DATA: 'true' }
});

if (tailwind.error) {
    console.error(`Unable to start Tailwind: ${tailwind.error.message}`);
    process.exit(1);
}

if (tailwind.status !== 0) {
    process.exit(tailwind.status ?? 1);
}

const html = await readFile(sourceFile, 'utf8');
const errors = [];

const requiredSections = [
    'home',
    'about',
    'education',
    'skills',
    'projects',
    'case-studies',
    'journey',
    'resume',
    'contact'
];

for (const section of requiredSections) {
    if (!new RegExp(`id=["']${section}["']`).test(html)) {
        errors.push(`Missing required section: #${section}`);
    }
}

for (const structure of ['site-navigation', 'site-footer']) {
    if (!new RegExp(`id=["']${structure}["']`).test(html)) {
        errors.push(`Missing required structure: #${structure}`);
    }
}

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicateIds.length) {
    errors.push(`Duplicate element IDs: ${[...new Set(duplicateIds)].join(', ')}`);
}

const anchors = [...html.matchAll(/\bhref=["']#([^"']+)["']/g)].map(match => match[1]);
for (const anchor of new Set(anchors)) {
    if (!ids.includes(anchor)) {
        errors.push(`Broken internal link: #${anchor}`);
    }
}

const localAssets = new Set();
for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
    const value = match[1];
    if (/^(?:https?:|\/\/|mailto:|tel:|data:|#)/i.test(value)) continue;
    const assetPath = value.split(/[?#]/)[0];
    if (assetPath) localAssets.add(decodeURIComponent(assetPath));
}

for (const asset of localAssets) {
    try {
        const assetStats = await stat(path.join(root, asset));
        if (!assetStats.isFile()) errors.push(`Asset is not a file: ${asset}`);
    } catch {
        errors.push(`Missing local asset: ${asset}`);
    }
}

const images = [...html.matchAll(/<img\b[^>]*>/gi)];
if (images.length === 0) errors.push('No profile image found.');
for (const image of images) {
    if (!/\balt=["'][^"']+["']/i.test(image[0])) errors.push('Image is missing descriptive alt text.');
}

const h1Count = [...html.matchAll(/<h1\b/gi)].length;
if (h1Count !== 1) errors.push(`Expected exactly one h1 heading, found ${h1Count}.`);

if (errors.length) {
    console.error('Portfolio validation failed:\n');
    errors.forEach(error => console.error(`- ${error}`));
    process.exit(1);
}

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await copyFile(sourceFile, path.join(outputDirectory, 'index.html'));

for (const asset of localAssets) {
    const destination = path.join(outputDirectory, asset);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(root, asset), destination);
}

console.log('Portfolio validation passed.');
console.log(`Validated ${requiredSections.length} content sections plus navigation/footer, ${anchors.length} internal links, and ${localAssets.size} local assets.`);
console.log(`Production output created at: ${path.relative(root, outputDirectory)}`);
