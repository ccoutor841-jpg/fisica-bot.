import { downloadMediaMessage } from '@whiskeysockets/baileys';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { catalog, findCommand, countCommands, markReady } from './catalog.js';
import { getGroupConfig, writeStore } from './store.js';

const jokes = [
  'Por que o livro de matemática ficou triste? Porque tinha muitos problemas.',
  'O que o nêutron disse ao elétron? Fique positivo!',
  'Por que o físico levou uma escada ao laboratório? Para chegar a um nível superior.'
];
const quotes = [
  'A curiosidade é o motor da descoberta.',
  'Grandes resultados começam com pequenas perguntas.',
  'Errar faz parte do processo de aprender.'
];
const facts = [
  'A luz do Sol leva cerca de 8 minutos e 20 segundos para chegar à Terra.',
  'O som não se propaga no vácuo.',
  'A água pode existir nos estados sólido, líquido e gasoso.'
];
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const phoneFromJid = (jid = '') => jid.split('@')[0].split(':')[0];
const getMentions = (message) => message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
const quotedKey = (message) => message.message?.extendedTextMessage?.contextInfo?.stanzaId
  ? {
      remoteJid: message.key.remoteJid,
      id: message.message.extendedTextMessage.contextInfo.stanzaId,
      participant: message.message.extendedTextMessage.contextInfo.participant
    }
  : null;

function parseNumbers(args, count) {
  if (args.length < count) throw new Error(`Informe ${count} número(s). Exemplo: ${args.slice(0, count).join(' ')}`);
  const values = args.slice(0, count).map(Number);
  if (values.some((v) => !Number.isFinite(v))) throw new Error('Use apenas números válidos.');
  return values;
}

function safeCalc(expression) {
  const source = expression.replace(/,/g, '.').replace(/\s+/g, '');
  if (!source || !/^[0-9.+\-*/()%^]+$/.test(source)) throw new Error('Use apenas números e operações + - * / % ^ ( ).');
  const tokens = source.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g) || [];
  if (tokens.join('') !== source) throw new Error('Expressão matemática inválida.');
  let pos = 0;
  function primary() {
    const token = tokens[pos++];
    if (token === '+') return primary();
    if (token === '-') return -primary();
    if (token === '(') {
      const value = sum();
      if (tokens[pos++] !== ')') throw new Error('Parênteses não fechados.');
      return value;
    }
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Número inválido.');
    return value;
  }
  function power() {
    let value = primary();
    if (tokens[pos] === '^') { pos++; value **= power(); }
    return value;
  }
  function product() {
    let value = power();
    while (['*', '/', '%'].includes(tokens[pos])) {
      const op = tokens[pos++], right = power();
      if ((op === '/' || op === '%') && right === 0) throw new Error('Divisão por zero.');
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++], right = product();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  const result = sum();
  if (pos !== tokens.length || !Number.isFinite(result)) throw new Error('Expressão inválida ou resultado fora do intervalo.');
  return result;
}

export function getReadyCommandNames() {
  return [
    'menu','ajuda','ping','info','dono','status','prefixo','setprefix','comandos','sobre',
    'sticker','s','toimg','figurinhas','grupo','admins','tagall','hidetag','ban','kick',
    'promote','demote','link','antilink','regras','setregras','abrir','fechar','del',
    'dado','moeda','escolher','roleta','piada','frase','fato','ship','abraço','beijo',
    'bomdia','boatarde','boanoite','motivacao','8ball','rps','calc','velocidade',
    'aceleracao','forca','peso','energia','potencia','trabalho','densidade','pressao',
    'ohm','celsius','kelvin','frequencia','periodo','comprimentoonda','gravidade',
    'constantes','luz','newton','termodinamica','eletricidade','cinematica','ondas',
    'radioatividade','data','hora','contar','inverter','maiusculo','minusculo','base64',
    'google','uuid'
  ];
}

async function isAdmin(sock, jid, sender) {
  const metadata = await sock.groupMetadata(jid);
  const participant = metadata.participants.find((p) => phoneFromJid(p.id) === phoneFromJid(sender));
  return participant?.admin === 'admin' || participant?.admin === 'superadmin';
}
async function botIsAdmin(sock, jid) {
  const metadata = await sock.groupMetadata(jid);
  const me = metadata.participants.find((p) => p.id === sock.user?.id);
  return me?.admin === 'admin' || me?.admin === 'superadmin';
}
function menuText(prefix) {
  markReady(getReadyCommandNames());
  const sections = catalog.map((group) => {
    const lines = group.commands.map((item) => `${item.ready ? '✅' : '▫️'} ${prefix}${item.name} — ${item.description}`);
    return `╭─「 ${group.category.toUpperCase()} 」\n${lines.join('\n')}\n╰────────────`;
  });
  return `🤖 *FÍSICA BOT*\nMais de ${countCommands()} comandos no catálogo\nPrefixo: ${prefix}\n✅ disponível nesta versão | ▫️ depende de integração\n\n${sections.join('\n\n')}`;
}

export function createCommandHandler({ sock, store, ownerNumber, startedAt }) {
  const send = (jid, text, quoted) => sock.sendMessage(jid, { text }, quoted ? { quoted } : {});
  return async (message, { jid, sender, command, args, prefix }) => {
    const group = jid.endsWith('@g.us');
    const quoted = message;
    const owner = phoneFromJid(sender) === ownerNumber;
    const mentioned = getMentions(message);
    const target = mentioned[0] || (quotedKey(message)?.participant) || null;
    try {
      switch (command) {
        case 'menu': case 'ajuda': case 'comandos':
          return send(jid, menuText(prefix), quoted);
        case 'ping':
          return send(jid, `🏓 Pong! Física Bot respondeu em ${Date.now() - startedAt} ms desde o início.`, quoted);
        case 'info': case 'sobre':
          return send(jid, `🤖 FÍSICA BOT\nVersão 0.1.0\nComandos no catálogo: ${countCommands()}\nPrefixo: ${prefix}\nIntegração WhatsApp via Baileys (não oficial). `, quoted);
        case 'dono':
          return send(jid, ownerNumber ? `👑 Proprietário: wa.me/${ownerNumber}` : 'Proprietário ainda não configurado.', quoted);
        case 'status':
          return send(jid, `✅ Processo ativo\n⏱️ Uptime: ${Math.floor((Date.now() - startedAt) / 1000)} segundos\n📚 ${countCommands()} comandos cadastrados.`, quoted);
        case 'prefixo':
          return send(jid, `Prefixo deste grupo: ${prefix}`, quoted);
        case 'setprefix': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem alterar o prefixo.');
          const next = args[0];
          if (!next || next.length > 2 || /\s/.test(next)) throw new Error(`Uso: ${prefix}setprefix !`);
          getGroupConfig(store, jid, prefix).prefix = next;
          await writeStore(store);
          return send(jid, `✅ Prefixo alterado para: ${next}`, quoted);
        }
        case 'sticker': case 's': {
          const mediaMessage = message.message?.imageMessage ? message : null;
          const context = message.message?.extendedTextMessage?.contextInfo;
          const quotedMessage = context?.quotedMessage ? {
            key: { remoteJid: jid, id: context.stanzaId, participant: context.participant },
            message: context.quotedMessage
          } : null;
          const inputMessage = mediaMessage || quotedMessage;
          if (!inputMessage) throw new Error(`Envie ou responda a uma imagem com ${prefix}sticker.`);
          const buffer = await downloadMediaMessage(inputMessage, 'buffer', {}, { logger: sock.logger });
          const sticker = await sharp(buffer).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82 }).toBuffer();
          return sock.sendMessage(jid, { sticker }, { quoted });
        }
        case 'toimg': {
          const context = message.message?.extendedTextMessage?.contextInfo;
          if (!context?.quotedMessage?.stickerMessage) throw new Error(`Responda a uma figurinha com ${prefix}toimg.`);
          const inputMessage = { key: { remoteJid: jid, id: context.stanzaId, participant: context.participant }, message: context.quotedMessage };
          const buffer = await downloadMediaMessage(inputMessage, 'buffer', {}, { logger: sock.logger });
          const image = await sharp(buffer).png().toBuffer();
          return sock.sendMessage(jid, { image, caption: 'Convertido pelo Física Bot.' }, { quoted });
        }
        case 'figurinhas':
          return send(jid, `🖼️ Para criar figurinha, envie uma imagem com ${prefix}sticker ou responda a uma imagem com esse comando. Para converter figurinha em imagem, responda a ela com ${prefix}toimg.`, quoted);
        case 'grupo': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          const metadata = await sock.groupMetadata(jid);
          return send(jid, `👥 ${metadata.subject}\nParticipantes: ${metadata.participants.length}\nCriado em: ${metadata.creation ? new Date(metadata.creation * 1000).toLocaleDateString('pt-BR') : 'não informado'}`, quoted);
        }
        case 'admins': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          const metadata = await sock.groupMetadata(jid);
          const admins = metadata.participants.filter((p) => p.admin);
          return send(jid, `👑 ADMINISTRADORES\n${admins.map((p) => `• @${phoneFromJid(p.id)}`).join('\n')}`, quoted);
        }
        case 'tagall': case 'hidetag': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem usar este comando.');
          const metadata = await sock.groupMetadata(jid);
          const ids = metadata.participants.map((p) => p.id);
          const text = args.join(' ') || (command === 'tagall' ? 'Atenção, pessoal!' : 'Aviso para o grupo.');
          return sock.sendMessage(jid, { text, mentions: ids }, { quoted });
        }
        case 'ban': case 'kick': case 'promote': case 'demote': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem usar este comando.');
          if (!(await botIsAdmin(sock, jid))) throw new Error('O Física Bot precisa ser administrador do grupo.');
          if (!target) throw new Error(`Marque uma pessoa ou responda a uma mensagem. Ex.: ${prefix}${command} @pessoa`);
          const action = command === 'promote' ? 'promote' : command === 'demote' ? 'demote' : 'remove';
          await sock.groupParticipantsUpdate(jid, [target], action);
          return send(jid, `✅ Ação ${command} solicitada para @${phoneFromJid(target)}.`, quoted);
        }
        case 'link': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          const code = await sock.groupInviteCode(jid);
          return send(jid, `🔗 https://chat.whatsapp.com/${code}`, quoted);
        }
        case 'antilink': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem alterar o antilink.');
          const config = getGroupConfig(store, jid, prefix);
          if (!['on','off'].includes((args[0] || '').toLowerCase())) throw new Error(`Uso: ${prefix}antilink on|off`);
          config.antilink = args[0].toLowerCase() === 'on';
          await writeStore(store);
          return send(jid, `🛡️ Antilink ${config.antilink ? 'ativado' : 'desativado'}.`, quoted);
        }
        case 'regras': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          const config = getGroupConfig(store, jid, prefix);
          return send(jid, `📜 REGRAS DO GRUPO\n${config.rules}`, quoted);
        }
        case 'setregras': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem definir as regras.');
          const rules = args.join(' ').trim();
          if (!rules) throw new Error(`Uso: ${prefix}setregras escreva as regras aqui`);
          getGroupConfig(store, jid, prefix).rules = rules;
          await writeStore(store);
          return send(jid, '✅ Regras do grupo atualizadas.', quoted);
        }
        case 'abrir': case 'fechar': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem alterar o grupo.');
          if (!(await botIsAdmin(sock, jid))) throw new Error('O Física Bot precisa ser administrador do grupo.');
          await sock.groupSettingUpdate(jid, command === 'abrir' ? 'not_announcement' : 'announcement');
          return send(jid, command === 'abrir' ? '🔓 Grupo aberto.' : '🔒 Grupo fechado para participantes.', quoted);
        }
        case 'del': {
          if (!group) throw new Error('Este comando só funciona em grupos.');
          if (!owner && !(await isAdmin(sock, jid, sender))) throw new Error('Somente administradores podem apagar mensagens.');
          const key = quotedKey(message);
          if (!key) throw new Error(`Responda à mensagem e envie ${prefix}del.`);
          return sock.sendMessage(jid, { delete: key });
        }
        case 'dado': return send(jid, `🎲 Resultado: ${1 + Math.floor(Math.random() * 6)}`, quoted);
        case 'moeda': return send(jid, `🪙 ${pick(['Cara','Coroa'])}`, quoted);
        case 'escolher': {
          const options = args.join(' ').split('|').map((v) => v.trim()).filter(Boolean);
          if (options.length < 2) throw new Error(`Uso: ${prefix}escolher opção A | opção B`);
          return send(jid, `🎯 Escolhi: ${pick(options)}`, quoted);
        }
        case 'roleta': return send(jid, `🎡 ${pick(['🔴 Vermelho','⚫ Preto','🟢 Verde'])}`, quoted);
        case 'piada': return send(jid, `😂 ${pick(jokes)}`, quoted);
        case 'frase': case 'motivacao': return send(jid, `💡 ${pick(quotes)}`, quoted);
        case 'fato': return send(jid, `🔬 ${pick(facts)}`, quoted);
        case 'ship': return send(jid, `💞 Compatibilidade fictícia: ${Math.floor(Math.random() * 101)}%. É só brincadeira!`, quoted);
        case 'abraço': case 'beijo': return send(jid, command === 'abraço' ? '🫂 Um abraço virtual!' : '😘 Um beijo virtual!', quoted);
        case 'bomdia': return send(jid, '☀️ Bom dia! Que seu dia seja cheio de descobertas.', quoted);
        case 'boatarde': return send(jid, '🌤️ Boa tarde!', quoted);
        case 'boanoite': return send(jid, '🌙 Boa noite! Descanse bem.', quoted);
        case '8ball': return send(jid, `🎱 ${pick(['Com certeza.','É provável.','Não conte com isso.','Pergunte novamente.','Os sinais apontam que sim.'])}`, quoted);
        case 'rps': {
          const user = (args[0] || '').toLowerCase();
          if (!['pedra','papel','tesoura'].includes(user)) throw new Error(`Uso: ${prefix}rps pedra|papel|tesoura`);
          const bot = pick(['pedra','papel','tesoura']);
          const win = (user === 'pedra' && bot === 'tesoura') || (user === 'papel' && bot === 'pedra') || (user === 'tesoura' && bot === 'papel');
          return send(jid, `Você: ${user}\nFísica Bot: ${bot}\n${user === bot ? 'Empate!' : win ? 'Você venceu!' : 'Eu venci!'}`, quoted);
        }
        case 'calc': {
          const result = safeCalc(args.join(' '));
          return send(jid, `🧮 ${args.join(' ')} = ${Number(result.toPrecision(10))}`, quoted);
        }
        case 'velocidade': { const [d,t] = parseNumbers(args,2); if (t === 0) throw new Error('O tempo deve ser diferente de zero.'); return send(jid, `🚗 v = Δs/Δt = ${(d/t).toFixed(4)} m/s`, quoted); }
        case 'aceleracao': { const [vf,vi,t] = parseNumbers(args,3); if (t === 0) throw new Error('O tempo deve ser diferente de zero.'); return send(jid, `📈 a = (vf − vi)/t = ${((vf-vi)/t).toFixed(4)} m/s²`, quoted); }
        case 'forca': { const [m,a] = parseNumbers(args,2); return send(jid, `🧲 F = m·a = ${(m*a).toFixed(4)} N`, quoted); }
        case 'peso': { const [m] = parseNumbers(args,1); return send(jid, `⚖️ P = m·g = ${(m*9.80665).toFixed(4)} N`, quoted); }
        case 'energia': { const [m,v] = parseNumbers(args,2); return send(jid, `⚡ Ec = ½·m·v² = ${(0.5*m*v*v).toFixed(4)} J`, quoted); }
        case 'potencia': { const [w,t] = parseNumbers(args,2); if (t === 0) throw new Error('O tempo deve ser diferente de zero.'); return send(jid, `🔋 P = W/t = ${(w/t).toFixed(4)} W`, quoted); }
        case 'trabalho': { const [f,d] = parseNumbers(args,2); return send(jid, `🛠️ W = F·d = ${(f*d).toFixed(4)} J`, quoted); }
        case 'densidade': { const [m,v] = parseNumbers(args,2); if (v === 0) throw new Error('O volume deve ser diferente de zero.'); return send(jid, `🧪 ρ = m/V = ${(m/v).toFixed(4)} kg/m³`, quoted); }
        case 'pressao': { const [f,a] = parseNumbers(args,2); if (a === 0) throw new Error('A área deve ser diferente de zero.'); return send(jid, `📐 p = F/A = ${(f/a).toFixed(4)} Pa`, quoted); }
        case 'ohm': { const [v,i] = parseNumbers(args,2); if (i === 0) throw new Error('A corrente deve ser diferente de zero.'); return send(jid, `🔌 R = V/I = ${(v/i).toFixed(4)} Ω`, quoted); }
        case 'celsius': { const [c] = parseNumbers(args,1); return send(jid, `🌡️ ${c} °C = ${(c*9/5+32).toFixed(2)} °F = ${(c+273.15).toFixed(2)} K`, quoted); }
        case 'kelvin': { const [k] = parseNumbers(args,1); if (k < 0) throw new Error('Kelvin não pode ser negativo.'); return send(jid, `🌡️ ${k} K = ${(k-273.15).toFixed(2)} °C`, quoted); }
        case 'frequencia': { const [n,t] = parseNumbers(args,2); if (t === 0) throw new Error('O tempo deve ser diferente de zero.'); return send(jid, `〰️ f = N/t = ${(n/t).toFixed(4)} Hz`, quoted); }
        case 'periodo': { const [f] = parseNumbers(args,1); if (f <= 0) throw new Error('A frequência deve ser positiva.'); return send(jid, `⏱️ T = 1/f = ${(1/f).toFixed(6)} s`, quoted); }
        case 'comprimentoonda': { const [v,f] = parseNumbers(args,2); if (f === 0) throw new Error('A frequência deve ser diferente de zero.'); return send(jid, `〰️ λ = v/f = ${(v/f).toFixed(6)} m`, quoted); }
        case 'gravidade': return send(jid, '🌍 Gravidade padrão: g₀ = 9,80665 m/s².', quoted);
        case 'constantes': return send(jid, '📚 CONSTANTES FÍSICAS\nc = 299.792.458 m/s\ng₀ = 9,80665 m/s²\nG = 6,67430×10⁻¹¹ m³·kg⁻¹·s⁻²\nh = 6,62607015×10⁻³⁴ J·s\ne = 1,602176634×10⁻¹⁹ C\nkB = 1,380649×10⁻²³ J/K', quoted);
        case 'luz': return send(jid, '💡 Velocidade da luz no vácuo: 299.792.458 m/s.', quoted);
        case 'newton': return send(jid, '⚙️ LEIS DE NEWTON\n1ª: inércia.\n2ª: F = m·a.\n3ª: ação e reação têm mesma intensidade e sentidos opostos, em corpos diferentes.', quoted);
        case 'termodinamica': return send(jid, '🔥 Termodinâmica estuda calor, trabalho, temperatura e energia interna.', quoted);
        case 'eletricidade': return send(jid, '🔌 Lei de Ohm: U = R·I. Potência: P = U·I. Carga: Q = I·t.', quoted);
        case 'cinematica': return send(jid, '🚗 MRU: s = s₀ + vt. MRUV: v = v₀ + at; s = s₀ + v₀t + at²/2.', quoted);
        case 'ondas': return send(jid, '〰️ Relação fundamental: v = λ·f. Período: T = 1/f.', quoted);
        case 'radioatividade': return send(jid, '☢️ Radioatividade é a transformação espontânea de núcleos instáveis. Emissões comuns: α, β e γ. Atividade é medida em becquerel (Bq).', quoted);
        case 'data': return send(jid, `📅 ${new Date().toLocaleDateString('pt-BR',{timeZone:process.env.TIMEZONE||'America/Belem',dateStyle:'full'})}`, quoted);
        case 'hora': return send(jid, `🕒 ${new Date().toLocaleTimeString('pt-BR',{timeZone:process.env.TIMEZONE||'America/Belem'})}`, quoted);
        case 'contar': { const value=args.join(' '); if(!value) throw new Error(`Uso: ${prefix}contar texto`); return send(jid,`Caracteres: ${value.length}\nPalavras: ${value.trim().split(/\s+/).length}`,quoted); }
        case 'inverter': { const value=args.join(' '); if(!value) throw new Error(`Uso: ${prefix}inverter texto`); return send(jid,[...value].reverse().join(''),quoted); }
        case 'maiusculo': return send(jid,args.join(' ').toLocaleUpperCase('pt-BR')||'Informe um texto.',quoted);
        case 'minusculo': return send(jid,args.join(' ').toLocaleLowerCase('pt-BR')||'Informe um texto.',quoted);
        case 'base64': { const [mode,...rest]=args; const value=rest.join(' '); if(!value||!['encode','decode'].includes(mode)) throw new Error(`Uso: ${prefix}base64 encode|decode texto`); return send(jid,mode==='encode'?Buffer.from(value).toString('base64'):Buffer.from(value,'base64').toString('utf8'),quoted); }
        case 'google': { const q=args.join(' '); if(!q) throw new Error(`Uso: ${prefix}google assunto`); return send(jid,`🔎 https://www.google.com/search?q=${encodeURIComponent(q)}`,quoted); }
        case 'uuid': return send(jid, `🆔 ${randomUUID()}`, quoted);
        default: {
          const item = findCommand(command);
          if (item) return send(jid, `🧩 ${prefix}${command} está no catálogo, mas ainda depende de integração/configuração externa nesta versão.`, quoted);
          return send(jid, `Comando não reconhecido. Use ${prefix}menu para consultar o menu.`, quoted);
        }
      }
    } catch (error) {
      console.error(`Erro no comando ${command}:`, error);
      return send(jid, `⚠️ ${error.message || 'Não foi possível executar esse comando.'}`, quoted);
    }
  };
}
