// Standalone development adapter. No production credentials or identity injection.
import {createServer} from 'node:http';
import {database} from './db-dev.mjs';

await import('./build-worker.mjs');
const {default:worker} = await import('../dist/server/index.js');
const DB = database();
function option(name) {
  const args = process.argv.slice(2), i = args.indexOf('--'+name);
  if (i >= 0 && !args[i+1]?.startsWith('--')) return args[i+1];
  return args.find(s=>s.startsWith('--'+name+'='))?.split('=')[1];
}
const port = Number(option('port') || process.env.PORT || 5173);
const host = option('host') || option('hostname') || '0.0.0.0';
const headersAllowed = ['content-type','content-length','cookie','origin','sec-fetch-site','x-vektor-profile','authorization'];
const first = value => value?.split(',')[0].trim();
const server = createServer(async (req,res) => {
  try {
    const authority = first(req.headers['x-forwarded-host']) || req.headers.host;
    const protocol = first(req.headers['x-forwarded-proto']) === 'https' ? 'https' : 'http';
    if (!authority || !/^[a-z\d.:[\]_-]+$/i.test(authority) || !req.url.startsWith('/')) {
      res.writeHead(400).end();
      return;
    }
    const headers = new Headers();
    for (const name of headersAllowed) if (req.headers[name]) headers.set(name,req.headers[name]);
    const init = {method:req.method,headers};
    if (!['GET','HEAD'].includes(req.method)) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        if ((size+=chunk.length)>1024*1024) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      init.body = Buffer.concat(chunks);
    }
    const request = new Request(protocol+'://'+authority+req.url,init);
    const response = await worker.fetch(request,{DB});
    const outgoing = Object.fromEntries(response.headers);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing['set-cookie'] = cookies;
    outgoing['cache-control'] = 'no-store';
    res.writeHead(response.status,outgoing);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('Local request failed',error.name);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
server.listen(port,host,()=>console.log('ХОД · http://'+host+':'+server.address().port));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>DB.close()));
