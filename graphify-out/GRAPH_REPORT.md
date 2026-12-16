# Graph Report - Central  (2026-12-16)

## Corpus Check
- 43 files · ~82,024 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .ttf 3, .ico 1)

## Summary
- 1297 nodes · 3267 edges · 73 communities (60 shown, 13 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 69 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6510be07`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- main.rs
- extras.rs
- app.js
- atualiza.rs
- central.py
- pausa.js
- sessoes.rs
- AppHandle
- pc.rs
- Res
- console.js
- tauri.conf.json
- chat.js
- config.rs
- amigos.js
- contador.js
- drive_app
- conquistas.rs
- aviso.js
- _debug
- with
- _notifyAllSubscribers
- capturar.mjs
- central
- ai
- supabase.js
- F
- _hydrateSessionUser
- lojas.rs
- entrar.js
- constructor
- send
- log
- add
- t
- conta.js
- n
- decode
- trigger
- replay
- getClaims
- _updateUser
- q
- cloneRequestState
- cleanable
- subscribe
- getPromise
- keep
- barra.js
- kt
- _getRequestUrl
- ce
- Ze
- Dn
- Dt
- parseJSON
- front_program
- m
- Mutex
- Response
- detectEnvironment
- serialize
- Bn
- build
- createNamespace
- encodeMetadata
- exists
- _getAccessToken
- throwOnError
- PAUSED
- voltar_jogo

## God Nodes (most connected - your core abstractions)
1. `Res` - 92 edges
2. `F()` - 83 edges
3. `App` - 75 edges
4. `Y()` - 65 edges
5. `_returnResult()` - 53 edges
6. `t()` - 43 edges
7. `constructor()` - 35 edges
8. `_useSession()` - 33 edges
9. `desenhar()` - 27 edges
10. `Build` - 25 edges

## Surprising Connections (you probably didn't know these)
- `fechar_app()` --references--> `Res`  [EXTRACTED]
  src/extras.rs → src/main.rs
- `desligar_em()` --references--> `Res`  [EXTRACTED]
  src/pc.rs → src/main.rs
- `dir()` --references--> `App`  [EXTRACTED]
  src/conquistas.rs → src/main.rs
- `save()` --calls--> `write_whole()`  [INFERRED]
  src/sessoes.rs → src/main.rs
- `saved_choices_win_and_a_game_gone_from_its_store_is_left_out()` --calls--> `g()`  [INFERRED]
  src/lojas.rs → src/atualiza.rs

## Import Cycles
- None detected.

## Communities (73 total, 13 thin omitted)

### Community 0 - "main.rs"
Cohesion: 0.10
Nodes (32): abrir_entrada(), abrir_pasta(), abrir_principal(), adicionar_fotos(), adicionar_midia(), App, as_json(), change() (+24 more)

### Community 1 - "extras.rs"
Cohesion: 0.03
Nodes (18): amigos_guardar(), amigos_lidos(), B, battery(), battery_windows(), battery_xinput(), controle(), fechar_app() (+10 more)

### Community 2 - "app.js"
Cohesion: 0.10
Nodes (60): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), barra() (+52 more)

### Community 3 - "atualiza.rs"
Cohesion: 0.19
Nodes (26): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+18 more)

### Community 4 - "central.py"
Cohesion: 0.07
Nodes (40): abertos(), arte(), arte_de(), baixar(), contraste(), cores(), dura(), _exe() (+32 more)

### Community 5 - "pausa.js"
Cohesion: 0.08
Nodes (45): abreAmigo(), abreAmigos(), abrePC(), abreSub(), AMIGOS, antes, APP, bateria() (+37 more)

### Community 6 - "sessoes.rs"
Cohesion: 0.15
Nodes (14): a_menu_is_not_play_and_a_gap_is_capped(), add(), after(), All, preset_of(), rate(), read(), READING (+6 more)

### Community 7 - "AppHandle"
Cohesion: 0.17
Nodes (26): area(), avisar(), aviso(), aviso_com(), aviso_teste(), contador(), contador_teste(), game_ended() (+18 more)

### Community 8 - "pc.rs"
Cohesion: 0.15
Nodes (11): CREATE_NO_WINDOW, err(), ATE, desligar_em(), microfone(), oem(), plano(), saidas() (+3 more)

### Community 9 - "Res"
Cohesion: 0.12
Nodes (24): album(), cancelar_depois(), cloud(), depois(), espaco(), fechar_jogo(), guardar_saves(), keep_before() (+16 more)

### Community 10 - "console.js"
Cohesion: 0.20
Nodes (12): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), SEGURA, TECLAS (+4 more)

### Community 11 - "tauri.conf.json"
Cohesion: 0.09
Nodes (22): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+14 more)

### Community 12 - "chat.js"
Cohesion: 0.19
Nodes (22): anexoUrl(), bolha(), chat, chatCarregar(), chatJanela(), chatMudou(), chatOuvir(), chegou() (+14 more)

### Community 13 - "config.rs"
Cohesion: 0.31
Nodes (11): apply(), darner_lines_are_set_added_and_taken_out(), INI, ini_is_read(), only_the_changed_line_changes(), pair(), parse_ini(), read() (+3 more)

### Community 14 - "amigos.js"
Cohesion: 0.21
Nodes (24): acao(), aceitar(), amigoPerfilJanela(), amigos, amigosCarregar(), amigosJanela(), amigosMudou(), amigosVolta() (+16 more)

### Community 15 - "contador.js"
Cohesion: 0.47
Nodes (5): c, gb(), linhas, tempo(), vez()

### Community 16 - "drive_app"
Cohesion: 0.22
Nodes (8): get_state_ex(), GetState, inicio(), pad_full(), pads(), start_mode(), start_value(), wait_for_pad()

### Community 17 - "conquistas.rs"
Cohesion: 0.26
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 18 - "aviso.js"
Cohesion: 0.40
Nodes (4): DESENHO, q, t, [um, dois]

### Community 20 - "_debug"
Cohesion: 0.13
Nodes (34): _acquireLock(), _autoRefreshTokenTick(), _callRefreshToken(), Cr(), _debug(), dispose(), _emitInitialSession(), _getSessionFromURL() (+26 more)

### Community 21 - "with"
Cohesion: 0.08
Nodes (24): GITHUB_TOKEN, jobs, windows, name, on, push, workflow_dispatch, permissions (+16 more)

### Community 22 - "_notifyAllSubscribers"
Cohesion: 0.18
Nodes (22): Br(), exchangeCodeForSession(), _exchangeCodeForSession(), Hi(), linkIdentity(), linkIdentityIdToken(), _notifyAllSubscribers(), _saveSession() (+14 more)

### Community 23 - "capturar.mjs"
Cohesion: 0.16
Nodes (17): c(), foto(), [id, pasta], js(), p, w, AUDITA, espera() (+9 more)

### Community 25 - "ai"
Cohesion: 0.17
Nodes (12): ai(), B(), ci(), fi(), _isPKCECallback(), ni(), oi(), $r() (+4 more)

### Community 27 - "supabase.js"
Cohesion: 0.02
Nodes (5): Bi(), Dr(), _isImplicitGrantCallback(), si(), xr()

### Community 28 - "F"
Cohesion: 0.12
Nodes (48): _approveAuthorization(), _authenticate(), _challenge(), _challengeAndVerify(), _createCustomProvider(), _createOAuthClient(), _deleteCustomProvider(), _deleteOAuthClient() (+40 more)

### Community 29 - "_hydrateSessionUser"
Cohesion: 0.67
Nodes (3): _hydrateSessionUser(), _i(), vi()

### Community 30 - "lojas.rs"
Cohesion: 0.11
Nodes (24): browse(), epic(), find(), gog(), ids_cannot_leave_the_folder(), media(), merge(), picture() (+16 more)

### Community 31 - "entrar.js"
Cohesion: 0.31
Nodes (5): abre(), chamar(), espera(), mostraQuem(), sb

### Community 32 - "constructor"
Cohesion: 0.06
Nodes (38): ar(), asStream(), connectWithFallback(), constructor(), decorateFetch(), $e(), from(), _getPayloadRecords() (+30 more)

### Community 33 - "send"
Cohesion: 0.15
Nodes (16): ajax(), batchSend(), close(), closeAndRetry(), endpointURL(), _fetchWithTimeout(), hasReceived(), httpSend() (+8 more)

### Community 34 - "log"
Cohesion: 0.09
Nodes (45): bt(), _cancelPendingDisconnect(), clearHeartbeats(), connect(), connectionState(), disconnect(), flushSendBuffer(), _handleNodeJsRaceCondition() (+37 more)

### Community 35 - "add"
Cohesion: 0.12
Nodes (17): add(), channel(), eq(), getChannels(), gt(), gte(), ilike(), imatch() (+9 more)

### Community 36 - "t"
Cohesion: 0.06
Nodes (43): createBucket(), createIndex(), createSignedUploadUrl(), createSignedUrl(), createSignedUrls(), deleteBucket(), deleteIndex(), deleteVectors() (+35 more)

### Community 37 - "conta.js"
Cohesion: 0.32
Nodes (15): avatar(), contaCriar(), contaEntrar(), contaIniciar(), contaJanela(), contaMudou(), contaPerfil(), contaPerfilJanela() (+7 more)

### Community 38 - "n"
Cohesion: 0.11
Nodes (23): aa(), clone(), Fr(), ia(), invoke(), ir(), li(), Lr() (+15 more)

### Community 39 - "decode"
Cohesion: 0.13
Nodes (16): assertFieldSize(), _binaryDecode(), binaryDecode(), binaryEncode(), _binaryEncodeUserBroadcastPush(), decode(), decodeBroadcast(), decodePush() (+8 more)

### Community 40 - "trigger"
Cohesion: 0.15
Nodes (14): cancelRefEvent(), cancelTimeout(), canPush(), destroy(), filterBindings(), isJoined(), isMember(), joinRef() (+6 more)

### Community 41 - "replay"
Cohesion: 0.27
Nodes (10): capture(), gamedvr(), gravacao(), keys(), midia(), nvidia_replay(), record(), replay() (+2 more)

### Community 42 - "getClaims"
Cohesion: 0.24
Nodes (10): fetchJwk(), _getAuthenticatorAssuranceLevel(), getClaims(), getSession(), getUser(), getUserIdentities(), mi(), pi() (+2 more)

### Community 43 - "_updateUser"
Cohesion: 0.33
Nodes (12): _getCodeChallengeAndMethod(), _getUrlForProvider(), _handleProviderSignIn(), K(), _maybeAppendFlowIdToRedirect(), resend(), resetPasswordForEmail(), signInWithOAuth() (+4 more)

### Community 44 - "q"
Cohesion: 0.22
Nodes (11): _adminDeletePasskey(), _adminListPasskeys(), createUser(), _deleteFactor(), deleteUser(), getUserById(), inviteUserByEmail(), _listFactors() (+3 more)

### Community 45 - "cloneRequestState"
Cohesion: 0.40
Nodes (5): cloneRequestState(), delete(), insert(), select(), upsert()

### Community 46 - "cleanable"
Cohesion: 0.24
Nodes (11): captures_dir(), cleanable(), d3d(), files(), mark(), old_programs(), old_shaders(), secs() (+3 more)

### Community 47 - "subscribe"
Cohesion: 0.18
Nodes (11): copyBindings(), _notThisChannelEvent(), _on(), _onClose(), _onError(), rt(), subscribe(), unsubscribe() (+3 more)

### Community 48 - "getPromise"
Cohesion: 0.20
Nodes (10): catch(), execute(), fe(), finally(), getOpenApiSpec(), getPromise(), ie(), pe() (+2 more)

### Community 49 - "keep"
Cohesion: 0.50
Nodes (8): copy_tree(), folder(), keep(), kept(), mirror(), put_back(), saves_are_kept_once_and_come_back(), the_cloud_holds_what_is_kept_here()

### Community 51 - "barra.js"
Cohesion: 0.33
Nodes (5): barraTopo, janelaTauri, painelInicio, pintaBarra(), traco()

### Community 52 - "kt"
Cohesion: 0.29
Nodes (8): createTable(), createTableIfNotExists(), dropTable(), kt(), listTables(), loadTable(), tableExists(), updateTable()

### Community 53 - "_getRequestUrl"
Cohesion: 0.40
Nodes (6): applyTransformOptsToQuery(), download(), _getFinalPath(), getPublicUrl(), _getRequestUrl(), ln()

### Community 54 - "ce"
Cohesion: 0.33
Nodes (6): ce(), maxAffected(), oe(), rollback(), rpc(), se()

### Community 55 - "Ze"
Cohesion: 0.47
Nodes (6): et(), onJoinPayload(), onLeavePayload(), Qe(), transformState(), Ze()

### Community 56 - "Dn"
Cohesion: 0.50
Nodes (5): Dn(), En(), j(), Tn(), wn()

### Community 57 - "Dt"
Cohesion: 0.40
Nodes (5): dropNamespace(), Dt(), listNamespaces(), loadNamespaceMetadata(), namespaceExists()

### Community 58 - "parseJSON"
Cohesion: 0.60
Nodes (5): fetchRequest(), parseJSON(), request(), xdomainRequest(), xhrRequest()

### Community 59 - "front_program"
Cohesion: 0.20
Nodes (9): abrir_app(), click(), collect(), Drive, drive_app(), fill_screen(), front_program(), keyboard() (+1 more)

### Community 60 - "m"
Cohesion: 0.67
Nodes (4): ee(), g(), h(), m()

### Community 61 - "Mutex"
Cohesion: 0.40
Nodes (4): AMIGOS, BACKDROP, OPENED_APP, UNDER

### Community 62 - "Response"
Cohesion: 0.50
Nodes (3): ler_captura(), ler_imagem(), pausa_fundo()

### Community 63 - "detectEnvironment"
Cohesion: 0.67
Nodes (3): detectEnvironment(), getWebSocketConstructor(), isWebSocketSupported()

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 301 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `at()` connect `pausa.js` to `constructor`, `supabase.js`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `main.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.09503843466107617 - nodes in this community are weakly interconnected._
- **Why does `Res` connect `atualiza.rs` to `main.rs`, `extras.rs`, `sessoes.rs`, `AppHandle`, `pc.rs`, `Res`, `replay`, `voltar_jogo`, `config.rs`, `drive_app`, `keep`, `lojas.rs`, `front_program`, `Response`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `extras.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.02937625754527163 - nodes in this community are weakly interconnected._
- **Why does `App` connect `main.rs` to `extras.rs`, `atualiza.rs`, `sessoes.rs`, `AppHandle`, `Res`, `cleanable`, `conquistas.rs`, `lojas.rs`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._