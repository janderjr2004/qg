# Plano de implementação do QG

Cada etapa termina com o QG compilado, testado na cópia de teste (monitor 2), conferido com a skill `conferir-qg` e publicado como release.
Marque `[x]` ao terminar cada item.

## Regras que valem para tudo

- **Só a chave publicável** (`sb_publishable_…`) vai no app. Ela é pública por natureza; quem protege os dados é o RLS do banco.
- **A chave secreta nunca entra no repositório nem no app.** O que precisar dela roda numa Edge Function do Supabase, que já recebe a chave pelo ambiente.
- **RLS ligado em toda tabela**, com políticas por usuário. Nada de tabela aberta.
- **Nada com direito autoral no repositório**: nenhuma arte, vídeo, música, logo ou lista de conquistas de jogo. Cada pessoa adiciona os seus com a skill `adicionar-jogo`.
- **Dados de cada pessoa ficam na pasta dela** (`%USERPROFILE%\Central\dados` ao lado do exe). A sessão da conta fica em `dados\conta.json`.
- **LGPD**: a pessoa pode apagar a conta e tudo o que é dela (botão "Apagar minha conta").

## Etapa 0 — Publicar

- [x] Projeto limpo para publicar: `.gitignore` (target, teste, backup, trailer, novos, seed, dados), sem caminhos pessoais.
- [x] graphify instalado no projeto (`graphify-out/` com o mapa do código, ligado ao Claude Code).
- [x] Skills `adicionar-jogo` e `conferir-qg` dentro do repositório (`.claude/skills/`), sem caminhos pessoais.
- [x] README em português: o que é, prints, como instalar, como adicionar jogos, como usar com o Claude, como compilar.
- [x] Licença MIT. Fontes Barlow com a licença OFL junto.
- [x] Instalador (NSIS `.exe`) gerado pelo Tauri.
- [x] Repositório público no GitHub e release `v0.1.0` com o instalador.
- [x] Ação do GitHub que gera o instalador a cada tag `v*` (release automática).

## Etapa 1 — Contas online

Banco (Supabase, projeto `oebishmgbacxunbelqnx`):
- [x] `perfis` (id = auth.users.id, `nome` único, `avatar_url`, `bio`, `tema`, `criado_em`, `visto_em`).
- [x] `jogos_perfil` (perfil, `jogo_id`, `nome`, `minutos`, `ultima_vez`): o que cada um joga e quanto.
- [x] `conquistas_perfil` (perfil, `jogo_id`, `conquista_id`, `nome`, `pontos`, `pct`, `quando`).
- [x] Bucket `avatares` (público para leitura, escrita só na pasta do dono).
- [x] RLS: cada um escreve só o seu; leitura do perfil e das conquistas por qualquer pessoa logada (vira "só amigos" na etapa 2, se a pessoa quiser).
- [x] Função `apagar_minha_conta()` (RPC; a foto sai antes pelo app; o resto em cascata).

App:
- [x] `ui/vendor/supabase.js` (supabase-js UMD) e `ui/conta.js` (cliente, sessão, sincronização).
- [x] CSP liberando `https://oebishmgbacxunbelqnx.supabase.co` e `wss://…`.
- [x] Entrar / criar conta (e-mail + senha; confirmação por e-mail), sair, esqueci a senha.
- [x] Tela de perfil no modo PC e no modo console (nos três temas): foto, nome, horas, conquistas.
- [x] Sincroniza horas e conquistas ao abrir, ao fechar um jogo e a cada conquista nova.
- [x] Funciona sem internet: tudo local continua; sincroniza quando voltar.

Pendente fora do código: servidor de e-mail (SMTP, ex.: Resend) para voltar a confirmação de e-mail e o "esqueci a senha" funcionar para qualquer pessoa. Hoje a confirmação está desligada no painel.

## Etapa 2 — Amigos

- [x] `amizades` (de, para, `estado`: pedido / aceito, `criado_em`, `aceito_em`) e `bloqueios` à parte.
- [x] Buscar pessoas pelo nome; mandar, aceitar, recusar pedido; desfazer; bloquear.
- [x] Presença: tabela `presenca` atualizada a cada minuto e lida a cada 30 s (só amigos a veem). O Realtime fica para o chat.
- [x] Lista de amigos no QG (console e PC) e no menu rápido; perfil do amigo com conquistas e horas.
- [x] Aviso por cima do jogo: "Fulano entrou", "Fulano quer ser seu amigo".
- [x] Privacidade: perfil visível para todos / só amigos.

## Etapa 3 — Chat e prints

- [x] `mensagens` (conversa de duas pessoas, só entre amigos: texto, anexo, `tipo`, `criada_em`, `lida_em`), Realtime nas mensagens.
- [x] Bucket `prints` privado: só quem está na conversa vê (URL assinada).
- [x] Chat no QG (modo PC), no console e no menu rápido (com o controle: respostas prontas).
- [x] Mandar print ou replay salvo (`Vídeos\Capturas`) direto do menu rápido.
- [x] Aviso de mensagem nova por cima do jogo.
- [x] Denunciar e bloquear; limite de 50 MB por arquivo e 30 mensagens por minuto.

## Depois

- Servidor de e-mail (Resend) para voltar a confirmação de e-mail e o "esqueci a senha".
- Teclado na tela para escrever mensagens com o controle.
- Conversas em grupo.

- Entrar com Discord (precisa criar o app no Discord e ligar no Supabase).
- Assinatura digital do instalador (para o Windows não avisar).
- Atualização automática pelo próprio QG.
