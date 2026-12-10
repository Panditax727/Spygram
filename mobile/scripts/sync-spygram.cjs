const fs = require('fs');
const path = require('path');

const sourcePath = path.resolve(__dirname, '..', '..', 'spygram.js');
const outputDir = path.resolve(__dirname, '..', 'src', 'web');
const outputPath = path.join(outputDir, 'spygramScript.generated.ts');
const source = fs.readFileSync(sourcePath, 'utf8');

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(
  outputPath,
  `// Generated from ../../spygram.js by scripts/sync-spygram.cjs.\nconst spygramScript = ${JSON.stringify(source)};\n\nexport default spygramScript;\n`,
  'utf8'
);
