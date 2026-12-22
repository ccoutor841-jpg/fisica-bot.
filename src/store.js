import fs from 'node:fs/promises';
import path from 'node:path';

const dataDir = path.resolve(process.env.DATA_DIR || './data');
const defaults = { groups: {}, warnings: {} };

async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

export async function readStore() {
  await ensureDataDir();
  const file = path.join(dataDir, 'store.json');
  try {
    const raw = await fs.readFile(file, 'utf8');
    return { ...defaults, ...JSON.parse(raw) };
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Falha ao ler store.json:', error.message);
    return structuredClone(defaults);
  }
}

export async function writeStore(store) {
  await ensureDataDir();
  const file = path.join(dataDir, 'store.json');
  const temp = `${file}.tmp`;
  await fs.writeFile(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await fs.rename(temp, file);
}

export function getGroupConfig(store, jid, defaultPrefix = '.') {
  store.groups[jid] ??= { prefix: defaultPrefix, antilink: false, rules: 'Respeite os participantes e as regras do grupo.' };
  return store.groups[jid];
}