import { readFile, writeFile } from 'node:fs/promises';

const source = name => readFile(new URL('./src/' + name, import.meta.url), 'utf8');
const [html, css, ...modules] = await Promise.all([
  source('index.html'), source('style.css'), source('designs.js'),
  source('catalog.js'), source('sharing.js'), source('inspiration.js'), source('skins.js'), source('app.js')
]);

const script = modules.map(module => module
  .replace(/^import [^\n]+ from '\.\/[^']+';\s*$/gm, '')
  .replace(/^export \{ [^}]+ \};\s*$/gm, '')
  .replace(/^export (?=(?:const|(?:async )?function)\s)/gm, '')
).join('\n\n');

if (/^\s*(?:import|export) /m.test(script) || /<\/script/i.test(script) || /<\/style/i.test(css)) {
  throw new Error('Source could not be safely inlined.');
}

const output = html
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="./app.js"></script>', () => '<script type="module">\n' + script + '\n</script>');

await writeFile(new URL('./docs/index.html', import.meta.url), output, 'utf8');
