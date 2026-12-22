# Física Bot

Bot multifuncional de WhatsApp em português, com prefixo `.`, menu por categorias e catálogo de mais de 100 comandos.

## Implantação no Railway

1. Crie um projeto no Railway e selecione **Deploy from GitHub repo**.
2. Escolha este repositório. O deploy usa o `Dockerfile` da raiz.
3. Configure as variáveis listadas em `.env.example` (não envie um arquivo `.env` real ao GitHub).
4. Crie volumes persistentes montados em `/app/auth` e `/app/data`.
5. Abra os logs do serviço para exibir o QR de pareamento.
6. No WhatsApp do número exclusivo, entre em **Aparelhos conectados → Conectar aparelho** e leia o QR.
7. Teste `.menu` em uma conversa ou grupo.

## Variáveis

- `BOT_OWNER_NUMBER`: telefone do proprietário em formato internacional, somente dígitos.
- `BOT_NAME`: nome mostrado no menu (padrão: Física Bot).
- `PREFIX`: prefixo padrão (padrão: `.`).
- `TIMEZONE`: fuso horário (padrão: `America/Belem`).
- `AUTH_DIR`: pasta da sessão (padrão: `./auth`).
- `DATA_DIR`: pasta de dados (padrão: `./data`).
- `RATE_LIMIT_MAX` e `RATE_LIMIT_WINDOW_MS`: limite local de comandos.

## Estado da versão 0.1.0

A versão inicial inclui conexão por QR, armazenamento de sessão, menu, comandos de grupo, figurinhas de imagem, utilidades, brincadeiras e cálculos de Física. O catálogo exibe também comandos ainda não ativados; música, downloads, IA e outros recursos externos dependem de integrações adicionais.

## Avisos

A biblioteca Baileys é uma integração **não oficial** com o WhatsApp e pode ser afetada por mudanças no serviço ou restrições de conta. Use um número exclusivo, respeite os termos do WhatsApp, evite disparos em massa e não compartilhe QR codes, credenciais, `.env` ou a pasta de autenticação. Teste a moderação primeiro em um grupo privado.
