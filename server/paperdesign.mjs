// 仅监听本机，由站点反代 /api/。关卡发布与按种子保存的设计稿各自维护版本。
import {createServer} from 'node:http';
import {isMainThread, Worker, parentPort} from 'node:worker_threads';
import {randomUUID, timingSafeEqual} from 'node:crypto';
import {join, resolve} from 'node:path';
import {mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync, unlinkSync, linkSync} from 'node:fs';
import {readPlan, validKey} from '../js/gm-route-data.js';
import {makeLand} from '../js/lantern-land.js';
import {mountainPass} from '../js/lantern-mountain.js';
import {readWorld} from '../js/world-plan.js';

const {PAPERDESIGN_TOKEN, DATA_DIR='', CONFIG_DIR, BOOK_ONLY} = process.env;
if (isMainThread && (!PAPERDESIGN_TOKEN || /\s/.test(PAPERDESIGN_TOKEN) || !DATA_DIR || !CONFIG_DIR ||
    resolve(DATA_DIR) === resolve(CONFIG_DIR))) {
  throw Error('请配置管理口令及独立的 DATA_DIR 和 CONFIG_DIR');
}
const token = isMainThread && Buffer.from('Bearer ' + PAPERDESIGN_TOKEN);
const levels = join(DATA_DIR, 'levels'), plans = join(DATA_DIR, 'plans');
const worlds = join(DATA_DIR, 'worlds'), drafts = join(DATA_DIR, 'world-drafts');
if (isMainThread) for (const dir of [levels, plans, worlds, drafts])
  mkdirSync(join(dir, 'history'), {recursive:true, mode:0o700});

const object = x => x && typeof x === 'object' && !Array.isArray(x);
const pagePath = /^\/api\/levels\/(10|[0-9])$/;
const planPath = /^\/api\/plans\/(0|[1-9]\d{0,9})\/(10|[0-9])$/;
const planName = /^(0|[1-9]\d{0,9})-(10|[0-9])\.json$/;
const worldDraftPath = /^\/api\/world-drafts\/(0|[1-9]\d{0,9})$/;
const worldDraftName = /^(0|[1-9]\d{0,9})\.json$/;

class RequestError extends Error {
  constructor(status, message, revision) {
    super(message);
    this.status = status;
    this.revision = revision;
  }
}

function settings(page) {
  // 每次进入重新从发行目录读取，发布新资源后不用重启服务。
  try {
    const data = JSON.parse(readFileSync(join(CONFIG_DIR, page + '.json'), 'utf8'));
    if (object(data)) return data;
  } catch {}
  throw new RequestError(503, '关卡配置暂不可用，请稍后重试');
}

function current(dir, id) {
  let text;
  try {
    text = readFileSync(join(dir, id + '.json'), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
  const data = JSON.parse(text);
  if (!Number.isSafeInteger(data?.revision) || data.revision < 1) throw Error('损坏的版本号');
  return data;
}

function level(page, published) {
  // 整册恢复正篇也有发布记录，旧版的独立关卡只留作迁移，不会自动重新生效。
  if (page && published) {
    const {world, revision, updatedAt} = published;
    const custom = world?.custom.includes(page);
    return {
      version:1, page, revision, updatedAt, worldRevision:world ? revision : 0,
      mode:custom ? 'route' : 'story', plan:custom ? world.pages[page-1] : null
    };
  }
  const data = current(levels, page) ?? {version:1, page, mode:'story', plan:null, revision:0, updatedAt:null};
  return page ? {...data, worldRevision:0} : data;
}

// 单进程内从比较版本到重命名之间不让出执行权。先在同一目录写完临时文件，
// 保留旧文件的硬链接，再原子替换。失败时不会暴露半份配置，也不会丢掉旧版本。
function commit(dir, id, revision, value) {
  const prev = current(dir, id)?.revision ?? 0;
  if (revision !== prev) throw new RequestError(409, '该配置已有新版本，请重新读取再保存', prev);
  const next = {...value, revision:prev + 1, updatedAt:new Date().toISOString()};
  const filename = join(dir, id + '.json');
  const temp = join(dir, '.' + randomUUID() + '.tmp');
  try {
    writeFileSync(temp, JSON.stringify(next) + '\n', {flag:'wx', mode:0o600, flush:true});
    if (prev) {
      // 唯一快照名也允许管理员恢复备份后再次发布相同修订号。
      linkSync(filename, join(dir, 'history', id + '.r' + prev + '.' + randomUUID() + '.json'));
    }
    renameSync(temp, filename);
    return next;
  } catch (e) {
    try { unlinkSync(temp); } catch {}
    throw e;
  }
}

function validatePlan(plan, page, seed) {
  if (!validKey(plan) || plan.page !== page || (seed !== undefined && plan.seed !== seed)) {
    throw new RequestError(400, '方案版本、种子或页码与目标不匹配');
  }
  const land = makeLand(plan.seed, page);
  if (!page) mountainPass(land);
  try {
    return readPlan(plan, land);
  } catch (e) {
    throw new RequestError(400, e.message);
  }
}

// 整册方案要检查数百段寻路。独立线程只做校验，文件和版本号仍由主线程独占。
let worker;
const pending = new Map();
function validateWorld(world, seed) {
  if (!object(world) || (seed !== undefined && seed !== world.seed))
    throw new RequestError(400, '整册方案或种子不匹配');
  if (pending.size >= 16) throw new RequestError(503, '当前保存任务较多，请稍后重试');
  if (!worker) {
    worker = new Worker(new URL(import.meta.url), {env:{}});
    worker.on('message', ({id, result, error}) => {
      const job = pending.get(id);
      pending.delete(id);
      if (error) job.reject(new RequestError(400, error));
      else job.resolve(result);
    });
    worker.on('error', e => console.error('整册校验失败', e.code || e.name));
    worker.on('exit', () => {
      worker = null;
      for (const job of pending.values()) job.reject(new RequestError(503, '整册校验暂不可用'));
      pending.clear();
    });
  }
  return new Promise((resolve, reject) => {
    const id = randomUUID();
    worker.postMessage({id, world});
    pending.set(id, {resolve,reject});
  });
}

async function body(req, limit=256*1024) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
    throw new RequestError(415, '请提交 JSON');
  const tooBig = () => new RequestError(413, '配置不能超过 '+(limit/1024)+' KiB');
  if (Number(req.headers['content-length']) > limit) throw tooBig();
  const parts = [];
  let size = 0;
  for await (const part of req.iterator({destroyOnReturn:false})) {
    size += part.length;
    if (size > limit) throw tooBig();
    parts.push(part);
  }
  let result;
  try {
    result = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(parts)));
  } catch {
    throw new RequestError(400, 'JSON 格式有误');
  }
  if (!object(result) || !Number.isSafeInteger(result.revision) || result.revision < 0)
    throw new RequestError(400, '请提供正确的修订号');
  return result;
}

async function handle(req, res) {
  const path = req.url.split('?')[0];
  const publicList = path === '/api/levels', draftList = path === '/api/plans';
  const live = pagePath.exec(path), draft = planPath.exec(path);
  const publication = path === '/api/worlds/1', library = path === '/api/world-drafts';
  const bookDraft = worldDraftPath.exec(path);
  if (!(publicList || draftList || live || draft || publication || library || bookDraft) ||
      (draft && Number(draft[1]) > 0xffffffff) || (bookDraft && Number(bookDraft[1]) > 0xffffffff))
    throw new RequestError(404, '接口不存在');

  const put = req.method === 'PUT';
  if (put || draftList || draft || library || bookDraft) {
    const auth = Buffer.from(req.headers.authorization || '');
    if (auth.length !== token.length || !timingSafeEqual(auth, token)) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="paperdesign"');
      throw new RequestError(401, '请提供有效的管理口令');
    }
  }
  const methods = live || draft || publication || bookDraft ? ['GET','HEAD','PUT'] : ['GET','HEAD'];
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    throw new RequestError(405, '不支持该请求方式');
  }

  if (publicList) {
    const published = current(worlds, 1);
    return {levels:Array.from({length:11}, (_, page) => {
      const {mode, revision, updatedAt, plan} = level(page, published);
      return {page, mode, revision, updatedAt, seed:plan?.seed ?? null};
    })};
  }
  if (publication) {
    const info = {version:1, book:1};
    if (!put) return current(worlds, 1) ?? {...info, revision:0, updatedAt:null, world:null};
    const {revision, world} = await body(req, 1024*1024);
    const validated = world === null ? null : await validateWorld(world);
    for (let page=1; page<=10; page++) settings(page);
    return commit(worlds, 1, revision, {...info, world:validated});
  }
  if (library) {
    const items = [];
    for (const file of readdirSync(drafts)) {
      const m = worldDraftName.exec(file);
      if (!m || Number(m[1]) > 0xffffffff) continue;
      const {revision, updatedAt} = current(drafts, m[1]);
      items.push({seed:Number(m[1]), revision, updatedAt});
    }
    return {drafts:items.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))};
  }
  if (bookDraft) {
    const seed = Number(bookDraft[1]);
    if (put) {
      const {revision, world} = await body(req, 1024*1024);
      return commit(drafts, seed, revision, {world:await validateWorld(world,seed)});
    }
    const saved = current(drafts, seed);
    if (!saved) throw new RequestError(404, '尚无整册草稿');
    return saved;
  }
  if (draftList) {
    const items = [];
    for (const file of readdirSync(plans)) {
      const m = planName.exec(file);
      if (!m) continue;
      const {revision, updatedAt} = current(plans, file.slice(0,-5));
      items.push({page:Number(m[2]), seed:Number(m[1]), revision, updatedAt});
    }
    return {plans:items.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))};
  }
  if (draft) {
    const page = Number(draft[2]), seed = Number(draft[1]), id = seed + '-' + page;
    if (put) {
      const data = await body(req);
      return commit(plans, id, data.revision, {plan:validatePlan(data.plan, page, seed)});
    }
    const saved = current(plans, id);
    if (!saved) throw new RequestError(404, '尚无云端草稿');
    return saved;
  }
  const page = Number(live[1]);
  if (!put) return {...level(page, page && current(worlds,1)), settings:settings(page)};
  const {revision, mode, plan} = await body(req);
  if (page && (BOOK_ONLY === '1' || current(worlds, 1))) {
    res.setHeader('Allow', 'GET, HEAD');
    throw new RequestError(405, '第一册须整册发布，请在整册地图编辑器中导入此页');
  }
  if (mode !== 'route' && !(mode === 'story' && plan === null))
    throw new RequestError(400, '发布时须选用有效路线，恢复剧情时请清空路线');
  const config = settings(page);
  const next = commit(levels, page, revision, {
    version:1, page, mode, plan:mode === 'route' ? validatePlan(plan, page) : null
  });
  return {...next, ...(page ? {worldRevision:0} : {}), settings:config};
}

async function respond(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    res.end(JSON.stringify(await handle(req, res)));
  } catch (e) {
    req.resume();
    if (e instanceof RequestError) {
      res.statusCode = e.status;
      res.end(JSON.stringify({error:e.message, revision:e.revision}));
    } else {
      console.error('配置读写失败', e.code || e.name);
      res.statusCode = 500;
      res.end(JSON.stringify({error:'配置读写失败，请稍后重试'}));
    }
  }
}

if (isMainThread) {
  const server = createServer({requestTimeout:15000, headersTimeout:10000}, respond);
  server.listen(Number(process.env.PORT || 18764), '127.0.0.1', () => {
    console.log('http://127.0.0.1:' + server.address().port);
  });
} else {
  parentPort.on('message', ({id,world}) => {
    try { parentPort.postMessage({id, result:readWorld(world)}); }
    catch (e) { parentPort.postMessage({id, error:e.message}); }
  });
}
