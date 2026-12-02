const fs = require('fs');
const path = require('path');

function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) {
      if (!['node_modules', 'dist', '.astro', '.git', '.frontmatter'].includes(f.name)) walk(p, out);
    } else if (/\.(astro|ts|tsx|mjs|md|mdx|css|json|xml|txt|html)$|\.htaccess$/.test(f.name)) out.push(p);
  }
  return out;
}

const files = walk('.');
const broken = [];
for (const p of files) {
  const buf = fs.readFileSync(p);
  const s = buf.toString('utf8');
  // здоровый UTF-8 кириллицы; кракозябры: символы из блоков '����' / 'Ð' последовательности
  if (/[\uFFFD]/.test(s) || /Ð[°-ÿ]/.test(s) || /[Ã‘Ã‚Ãƒ]/.test(s)) broken.push(p);
}
console.log('broken:', broken.length);
broken.forEach((p) => console.log(p));
