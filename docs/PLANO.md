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

- [ ] Projeto limpo para publicar: `.gitignore` (target, teste, backup, trailer, novos, seed, dados), sem caminhos pessoais.
- [ ] graphify instalado no projeto (`graphify-out/` com o mapa do código, ligado ao Claude Code).
- [ ] Skills `adicionar-jogo` e `conferir-qg` dentro do repositório (`.claude/skills/`), sem caminhos pessoais.
- [ ] README em português: o que é, prints, como instalar, como adicionar jogos, como usar com o Claude, como compilar.
- [ ] Licença MIT. Fontes Barlow com a licença OFL junto.
- [ ] Instalador (NSIS `.exe`) gerado pelo Tauri.
- [ ] Repositório público no GitHub e release `v0.1.0` com o instalador.
- [ ] Ação do GitHub que gera o instalador a cada tag `v*` (release automática).

## Etapa 1 — Contas online

Banco (Supabase, projeto `oebishmgbacxunbelqnx`):
- [ ] `perfis` (id = auth.users.id, `nome` único, `avatar_url`, `bio`, `tema`, `criado_em`, `visto_em`).
- [ ] `jogos_perfil` (perfil, `jogo_id`, `nome`, `minutos`, `ultima_vez`): o que cada um joga e quanto.
- [ ] `conquistas_perfil` (perfil, `jogo_id`, `conquista_id`, `nome`, `pontos`, `pct`, `quando`).
- [ ] Bucket `avatares` (público para leitura, escrita só na pasta do dono).
- [ ] RLS: cada um escreve só o seu; leitura do perfil e das conquistas por qualquer pessoa logada (vira "só amigos" na etapa 2, se a pessoa quiser).
- [ ] Função `apagar_conta()` (Edge Function, apaga perfil, dados e arquivos).

App:
- [ ] `ui/vendor/supabase.js` (supabase-js UMD) e `ui/conta.js` (cliente, sessão, sincronização).
- [ ] CSP liberando `https://oebishmgbacxunbelqnx.supabase.co` e `wss://…`.
- [ ] Entrar / criar conta (e-mail + senha; confirmação por e-mail), sair, esqueci a senha.
- [ ] Tela de perfil no modo PC e no modo console (nos três temas): foto, nome, horas, conquistas.
- [ ] Sincroniza horas e conquistas ao abrir, ao fechar um jogo e a cada conquista nova.
- [ ] Funciona sem internet: tudo local continua; sincroniza quando voltar.

## Etapa 2 — Amigos

- [ ] `amizades` (de, para, `estado`: pedido / aceito / bloqueado, `criado_em`).
- [ ] Buscar pessoas pelo nome; mandar, aceitar, recusar pedido; desfazer; bloquear.
- [ ] Presença em tempo real (Realtime Presence): online, ausente, jogando X.
- [ ] Lista de amigos no QG (console e PC) e no menu rápido; perfil do amigo com conquistas e horas.
- [ ] Aviso por cima do jogo: "Fulano entrou", "Fulano quer ser seu amigo".
- [ ] Privacidade: perfil visível para todos / só amigos.

## Etapa 3 — Chat e prints

- [ ] `conversas`, `participantes`, `mensagens` (texto, anexo, `criado_em`, `lida_em`), Realtime nas mensagens.
- [ ] Bucket `prints` privado: só quem está na conversa vê (URL assinada).
- [ ] Chat no QG e no menu rápido (com o controle: respostas rápidas e teclado na tela).
- [ ] Mandar print ou replay salvo (`Vídeos\Capturas`) direto do menu rápido.
- [ ] Aviso de mensagem nova por cima do jogo.
- [ ] Denunciar e bloquear; limite de tamanho e de envios por minuto.

## Depois

- Entrar com Discord (precisa criar o app no Discord e ligar no Supabase).
- Assinatura digital do instalador (para o Windows não avisar).
- Atualização automática pelo próprio QG.
