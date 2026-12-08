// Rebuilds src/illustrations/index.ts from the .svg files next to it.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..', 'src', 'illustrations');
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.svg'))
  .sort();
const body = files
  .map(
    (f) =>
      `  ${path.basename(f, '.svg')}: ${JSON.stringify(fs.readFileSync(path.join(dir, f), 'utf8'))},`,
  )
  .join('\n');
fs.writeFileSync(
  path.join(dir, 'index.ts'),
  `// Generated from the .svg files in this folder (exported from Figma). Run: node scripts/gen-illustrations.cjs\n/* eslint-disable */\nexport const illustrations = {\n${body}\n} as const;\n\nexport type IllustrationName = keyof typeof illustrations;\n`,
);
