// Catálogo: comandos marcados como planejados informam que ainda exigem integração.
const rows = [
  ['Principal', 'menu|Exibe o menu', 'ajuda|Mostra como usar', 'ping|Testa a resposta', 'info|Informações do bot', 'dono|Contato do proprietário', 'status|Estado do bot', 'prefixo|Prefixo atual', 'setprefix|Altera o prefixo do grupo', 'comandos|Lista comandos', 'sobre|Sobre o Física Bot'],
  ['Figurinhas e mídia', 'sticker|Cria figurinha de imagem', 's|Atalho para figurinha', 'toimg|Converte figurinha em imagem', 'figurinhas|Ajuda de figurinhas', 'take|Personaliza créditos', 'attp|Figurinha de texto animada', 'ttp|Figurinha de texto', 'emojimix|Combina emojis', 'removebg|Remove fundo', 'ocr|Extrai texto de imagem', 'meme|Cria meme', 'blur|Desfoca imagem'],
  ['Música e áudio', 'play|Pesquisa faixa em provedor compatível', 'playaudio|Solicita áudio por título', 'tomp3|Converte mídia em MP3', 'toaudio|Extrai áudio de vídeo', 'lyrics|Busca letra em fonte licenciada', 'bass|Aplica efeito de grave', 'nightcore|Aplica efeito nightcore', 'slow|Reduz velocidade', 'volume|Ajusta volume'],
  ['Downloads', 'ytmp3|Áudio de fonte autorizada', 'ytmp4|Vídeo de fonte autorizada', 'tiktok|Consulta mídia pública autorizada', 'instagram|Consulta mídia autorizada', 'facebook|Consulta mídia autorizada', 'twitter|Consulta mídia autorizada', 'pinterest|Busca mídia autorizada', 'media|Obtém mídia por URL permitida', 'spotify|Consulta dados de faixa', 'soundcloud|Consulta faixa disponível'],
  ['Grupo e moderação', 'grupo|Informações do grupo', 'admins|Lista administradores', 'tagall|Menciona participantes', 'hidetag|Menciona sem exibir lista', 'ban|Remove participante', 'kick|Remove participante', 'promote|Promove participante', 'demote|Rebaixa administrador', 'link|Mostra convite', 'antilink|Proteção de links', 'regras|Mostra regras', 'setregras|Define regras', 'abrir|Permite mensagens de todos', 'fechar|Restringe mensagens a admins', 'del|Apaga mensagem citada', 'aviso|Registra advertência', 'avisos|Consulta advertências', 'limparavisos|Limpa advertências', 'boasvindas|Configura boas-vindas', 'despedida|Configura despedida', 'mute|Silencia participante', 'unmute|Remove silêncio', 'slowmode|Configura intervalo', 'antiimg|Proteção contra imagens', 'antispam|Proteção contra repetição'],
  ['Diversão', 'dado|Lança um dado', 'moeda|Joga uma moeda', 'escolher|Escolhe uma opção', 'roleta|Gira a roleta', 'piada|Conta uma piada', 'frase|Mostra uma frase', 'fato|Mostra uma curiosidade', 'quiz|Pergunta de conhecimento', 'enigma|Mostra um enigma', 'ship|Brincadeira de compatibilidade', 'abraço|Envia abraço virtual', 'beijo|Envia beijo virtual', 'bomdia|Mensagem de bom dia', 'boatarde|Mensagem de boa tarde', 'boanoite|Mensagem de boa noite', 'motivacao|Mensagem motivacional', '8ball|Bola mágica', 'rps|Pedra, papel ou tesoura', 'sorteio|Sorteia participante'],
  ['Física e matemática', 'calc|Calculadora básica', 'velocidade|Calcula velocidade média', 'aceleracao|Calcula aceleração', 'forca|Calcula força', 'peso|Calcula peso', 'energia|Calcula energia cinética', 'potencia|Calcula potência', 'trabalho|Calcula trabalho mecânico', 'densidade|Calcula densidade', 'pressao|Calcula pressão', 'ohm|Calcula resistência elétrica', 'celsius|Converte temperatura', 'kelvin|Converte Kelvin', 'frequencia|Calcula frequência', 'periodo|Calcula período', 'comprimentoonda|Calcula comprimento de onda', 'gravidade|Gravidade terrestre', 'constantes|Lista constantes físicas', 'luz|Velocidade da luz', 'newton|Leis de Newton', 'termodinamica|Resumo de termodinâmica', 'eletricidade|Resumo de eletricidade', 'cinematica|Resumo de cinemática', 'ondas|Resumo sobre ondas', 'radioatividade|Conceitos de radioatividade'],
  ['Utilidades', 'data|Mostra data', 'hora|Mostra hora', 'calendario|Mostra mês e ano', 'contar|Conta caracteres e palavras', 'inverter|Inverte texto', 'maiusculo|Converte para maiúsculas', 'minusculo|Converte para minúsculas', 'base64|Codifica ou decodifica Base64', 'qr|Gera QR Code', 'clima|Consulta clima', 'traduzir|Traduz texto', 'wikipedia|Pesquisa Wikipédia', 'google|Gera pesquisa', 'definir|Consulta significado', 'cep|Consulta CEP', 'cotacao|Consulta câmbio', 'agenda|Ajuda de agenda', 'lembrete|Cria lembrete', 'uuid|Gera identificador'],
  ['Inteligência artificial', 'ia|Conversa com IA configurada', 'perguntar|Pergunta à IA', 'resumir|Resume texto', 'explicar|Explica assunto', 'corrigir|Revisa texto', 'imaginar|Gera imagem com serviço configurado', 'transcrever|Transcreve áudio', 'assistente|Assistente de estudos'],
  ['Proprietário e sistema', 'reiniciar|Reinicia pelo painel', 'broadcast|Aviso administrativo autorizado', 'bloquear|Bloqueia comando abusivo', 'desbloquear|Desbloqueia comando', 'logs|Resumo de registros', 'backup|Orientações de backup', 'uptime|Tempo ativo', 'runtime|Informações técnicas', 'suporte|Informações de suporte']
];

export const catalog = rows.map(([category, ...items]) => ({
  category,
  commands: items.map((item) => {
    const [name, description] = item.split('|');
    return { name, description, ready: false };
  })
}));

export function markReady(names) {
  const ready = new Set(names);
  for (const group of catalog) for (const command of group.commands) command.ready = ready.has(command.name);
}
export function findCommand(name) {
  for (const group of catalog) {
    const command = group.commands.find((entry) => entry.name === name);
    if (command) return { ...command, category: group.category };
  }
  return null;
}
export function countCommands() {
  return catalog.reduce((sum, group) => sum + group.commands.length, 0);
}