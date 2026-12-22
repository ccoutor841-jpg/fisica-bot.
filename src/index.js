import 'dotenv/config';
import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { readStore, writeStore, getGroupConfig } from './store.js';
import { createCommandHandler } from './commands.js';

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'warn' });
const AUTH_DIR = process.env.AUTH_DIR || './auth';
const PREFIX = process.env.PREFIX || '.';
const OWNER_NUMBER = (process.env.BOT_OWNER_NUMBER || '').replace(/\D/g, '');
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 8);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 10000);
const startedAt = Date.now();
const rate = new Map();
let reconnecting = false;

function extractText(message) {
  const m = message.message || {};
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption
    || m.videoMessage?.caption || m.documentMessage?.caption
    || m.buttonsResponseMessage?.selectedButtonId
    || m.listResponseMessage?.singleSelectReply?.selectedRowId || '';
}
function senderJid(message) { return message.key.participant || message.key.remoteJid; }
function phone(jid = '') { return jid.split('@')[0].split(':')[0]; }
function allowCommand(jid, sender) {
  const key = `${jid}:${sender}`;
  const now = Date.now();
  const recent = (rate.get(key) || []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return false;
  recent.push(now);
  rate.set(key, recent);
  return true;
}
function containsLink(text) { return /https?:\/\/|www\.|chat\.whatsapp\.com\//i.test(text); }

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const sock = makeWASocket({
    auth: state, logger, browser: ['Física Bot', 'Chrome', '1.0.0'],
    markOnlineOnConnect: false, syncFullHistory: false,
    shouldSyncHistoryMessage: () => false
  });
  const store = await readStore();
  const handleCommand = createCommandHandler({ sock, store, ownerNumber: OWNER_NUMBER, startedAt });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('\n📲 QR do Física Bot — leia com o número EXCLUSIVO:');
      qrcode.generate(qr, { small: true });
      console.log('WhatsApp → Aparelhos conectados → Conectar aparelho.');
    }
    if (connection === 'open') {
      reconnecting = false;
      console.log('✅ Física Bot conectado.');
    }
    if (connection === 'close') {
      const statusCode = lastDisconnect?.error instanceof Boom
        ? lastDisconnect.error.output?.statusCode : lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.error('Conexão encerrada. Código:', statusCode, 'Reconectar:', shouldReconnect);
      if (shouldReconnect && !reconnecting) {
        reconnecting = true;
        setTimeout(() => start().catch((err) => { reconnecting = false; console.error('Falha na reconexão:', err); }), 3000);
      } else if (!shouldReconnect) {
        console.error('Sessão desconectada. Remova o aparelho vinculado antes de parear novamente.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) {
      if (!message.message || message.key.fromMe) continue;
      const jid = message.key.remoteJid;
      if (!jid || jid === 'status@broadcast') continue;
      const sender = senderJid(message);
      const body = extractText(message).trim();
      const group = jid.endsWith('@g.us');
      const groupConfig = group ? getGroupConfig(store, jid, PREFIX) : { prefix: PREFIX, antilink: false };
      const prefix = groupConfig.prefix || PREFIX;

      if (group && groupConfig.antilink && containsLink(body) && phone(sender) !== OWNER_NUMBER) {
        try {
          const metadata = await sock.groupMetadata(jid);
          const author = metadata.participants.find((p) => phone(p.id) === phone(sender));
          if (!author?.admin && author?.admin !== 'superadmin') {
            await sock.sendMessage(jid, { delete: message.key });
            await sock.sendMessage(jid, { text: '🛡️ Link removido pela proteção antilink.' });
            continue;
          }
        } catch (error) { logger.warn({ err: error }, 'Falha no antilink; confira se o bot é administrador.'); }
      }

      if (!body.startsWith(prefix)) continue;
      if (!allowCommand(jid, sender)) {
        await sock.sendMessage(jid, { text: '⏳ Muitos comandos em sequência. Aguarde alguns segundos.' }, { quoted: message });
        continue;
      }
      const withoutPrefix = body.slice(prefix.length).trim();
      if (!withoutPrefix) continue;
      const [rawCommand, ...args] = withoutPrefix.split(/\s+/);
      await handleCommand(message, {
        jid, sender, command: rawCommand.toLocaleLowerCase('pt-BR'), args, prefix, text: withoutPrefix
      });
    }
  });
}

process.on('unhandledRejection', (error) => console.error('Promise não tratada:', error));
process.on('uncaughtException', (error) => { console.error('Erro não tratado:', error); process.exit(1); });
process.on('SIGTERM', async () => {
  console.log('Encerrando Física Bot...');
  await writeStore(await readStore());
  process.exit(0);
});

if (!OWNER_NUMBER) console.warn('⚠️ BOT_OWNER_NUMBER não configurado. Configure-o nas variáveis da hospedagem.');
start().catch((error) => { console.error('Não foi possível iniciar Física Bot:', error); process.exit(1); });
