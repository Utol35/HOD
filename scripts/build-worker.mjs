import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const server = join(dist, 'server');
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
]);

async function readAssets(directory, path = '') {
  const result = [];
  const entries = (await readdir(directory, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.') || (!path && entry.name === 'server')) continue;
    const child = join(directory, entry.name);
    const url = path + '/' + encodeURIComponent(entry.name);
    if (entry.isDirectory()) {
      result.push(...await readAssets(child, url));
    } else if (entry.isFile()) {
      const type = types.get(extname(entry.name).toLowerCase());
      if (type) result.push([url, [type, (await readFile(child)).toString('base64')]]);
    }
  }
  return result;
}

const [assets, source, portalSource, profileSource, calendarSource, skillsSource, profilesAsset, catalogSource, manifestSource] = await Promise.all([
  readAssets(dist),
  readFile(join(root, 'worker', 'index.js'), 'utf8'),
  readFile(join(root, 'worker', 'portal.js'), 'utf8'),
  readFile(join(root, 'worker', 'profile-cabinet.js'), 'utf8'),
  readFile(join(root, 'worker', 'calendar.js'), 'utf8'),
  readFile(join(root, 'worker', 'skill-requests.js'), 'utf8'),
  readFile(join(dist, 'profiles.js'), 'utf8'),
  readFile(join(dist, 'catalog.js'), 'utf8'),
  readFile(join(root, '.openai', 'hosting.json'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  }),
]);
if (!assets.some(([url]) => url === '/index.html')) throw new Error('Missing dist/index.html');
if (manifestSource !== null) JSON.parse(manifestSource);
const catalogContext = {window:{}};
runInNewContext(catalogSource, catalogContext, {timeout:1000, filename:'dist/catalog.js'});
const builtinSubjects = catalogContext.window.Catalog.subjects.map(({id, name, color}) => [id, {name, color}]);
runInNewContext(profilesAsset, catalogContext, {timeout:1000, filename:'dist/profiles.js'});
const crmProfiles = catalogContext.window.VektorProfiles.profiles.map(profile => [profile.id, profile]);
const release = [
  'dist/v16/core.js', 'dist/career-data.js', 'dist/v16/catalog.js', 'dist/v16/engine.js',
  'dist/v16/recommend.js', 'dist/v16/learning.js',
  ...['integrations16','templates16','offers16','schedule16','interview16','study16','demo16','release16'].map(n=>'worker/'+n+'.js'),
];
const code = await Promise.all(release.map(p=>readFile(join(root,p),'utf8')));
await mkdir(join(dist, '.openai'), {recursive: true});
await mkdir(server, {recursive: true});
await Promise.all([
  writeFile(join(server, 'index.js'), [
    'const ASSETS = new Map(' + JSON.stringify(assets) + ');',
    'const PORTAL_SUBJECTS = new Map(' + JSON.stringify(builtinSubjects) + ');',
    'const CRM_PROFILES = new Map(' + JSON.stringify(crmProfiles) + ');',
    source,
    portalSource,
    profileSource,
    calendarSource,
    skillsSource,
    'const H = (()=> {const window = globalThis;',
    ...code.slice(0,6),
    'return globalThis.H;})();',
    ...code.slice(6),
  ].join('\n\n')),
  ...(manifestSource === null ? [] : [writeFile(join(dist, '.openai', 'hosting.json'), manifestSource)]),
  cp(join(root, 'drizzle'), join(dist, '.openai', 'drizzle'), {recursive: true}),
  writeFile(join(server, 'wrangler.json'), JSON.stringify({
    name: 'vektor-crm',
    main: 'index.js',
    compatibility_date: '2025-12-01',
    d1_databases: [{
      binding: 'DB',
      database_name: 'vektor-crm',
      database_id: '00000000-0000-0000-0000-000000000000',
      migrations_dir: '../.openai/drizzle',
    }],
  }, null, 2) + '\n'),
]);
console.log('Built Worker with ' + assets.length + ' static assets and D1 migrations.');
