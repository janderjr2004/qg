# Graph Report - Central  (2026-12-16)

## Corpus Check
- 45 files · ~89,277 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .ttf 3, .ico 1)

## Summary
- 1350 nodes · 3440 edges · 70 communities (58 shown, 12 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 73 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `07efee06`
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
- State
- console.js
- tauri.conf.json
- chat.js
- config.rs
- amigos.js
- contador.js
- _handleProviderSignIn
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
- getClaims
- _updateUser
- q
- cloneRequestState
- cleanable
- subscribe
- getPromise
- keep
- visual.rs
- barra.js
- kt
- _getRequestUrl
- ce
- Ze
- Dn
- Dt
- parseJSON
- m
- detectEnvironment
- connectWithFallback
- serialize
- Bn
- build
- createNamespace
- encodeMetadata
- exists
- _getAccessToken
- throwOnError
- visual.js

## God Nodes (most connected - your core abstractions)
1. `Res` - 99 edges
2. `F()` - 83 edges
3. `App` - 78 edges
4. `Y()` - 65 edges
5. `_returnResult()` - 53 edges
6. `t()` - 43 edges
7. `desenhar()` - 40 edges
8. `constructor()` - 35 edges
9. `_useSession()` - 33 edges
10. `_debug()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `dir()` --references--> `App`  [EXTRACTED]
  src/conquistas.rs → src/main.rs
- `desligar_em()` --references--> `Res`  [EXTRACTED]
  src/pc.rs → src/main.rs
- `save()` --calls--> `write_whole()`  [INFERRED]
  src/sessoes.rs → src/main.rs
- `saved_choices_win_and_a_game_gone_from_its_store_is_left_out()` --calls--> `g()`  [INFERRED]
  src/lojas.rs → src/atualiza.rs
- `abreSub()` --indirect_call--> `at()`  [INFERRED]
  ui/pausa.js → ui/vendor/supabase.js

## Import Cycles
- None detected.

## Communities (70 total, 12 thin omitted)

### Community 0 - "main.rs"
Cohesion: 0.09
Nodes (34): settings(), tema(), tema_qg(), wait_for_pad(), abrir_entrada(), abrir_pasta(), abrir_principal(), App (+26 more)

### Community 1 - "extras.rs"
Cohesion: 0.03
Nodes (38): abrir_app(), AMIGOS, B, BACKDROP, battery(), battery_windows(), battery_xinput(), click() (+30 more)

### Community 2 - "app.js"
Cohesion: 0.08
Nodes (76): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), baixar() (+68 more)

### Community 3 - "atualiza.rs"
Cohesion: 0.16
Nodes (28): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+20 more)

### Community 4 - "central.py"
Cohesion: 0.07
Nodes (40): abertos(), arte(), arte_de(), baixar(), contraste(), cores(), dura(), _exe() (+32 more)

### Community 5 - "pausa.js"
Cohesion: 0.08
Nodes (45): abreAmigo(), abreAmigos(), abrePC(), abreSub(), AMIGOS, antes, APP, bateria() (+37 more)

### Community 6 - "sessoes.rs"
Cohesion: 0.19
Nodes (14): a_menu_is_not_play_and_a_gap_is_capped(), add(), after(), All, preset_of(), rate(), read(), READING (+6 more)

### Community 7 - "AppHandle"
Cohesion: 0.12
Nodes (35): area(), avisar(), aviso(), aviso_com(), aviso_teste(), capture(), contador(), contador_teste() (+27 more)

### Community 8 - "pc.rs"
Cohesion: 0.15
Nodes (11): CREATE_NO_WINDOW, err(), ATE, desligar_em(), microfone(), oem(), plano(), saidas() (+3 more)

### Community 9 - "State"
Cohesion: 0.14
Nodes (15): amigos_guardar(), amigos_lidos(), cancelar_depois(), depois(), energia(), espaco(), fechar_jogo(), live_fps() (+7 more)

### Community 10 - "console.js"
Cohesion: 0.19
Nodes (13): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), paraBaixar(), SEGURA (+5 more)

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

### Community 17 - "conquistas.rs"
Cohesion: 0.15
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 18 - "aviso.js"
Cohesion: 0.40
Nodes (4): DESENHO, q, t, [um, dois]

### Community 20 - "_debug"
Cohesion: 0.13
Nodes (33): _acquireLock(), _autoRefreshTokenTick(), _callRefreshToken(), Cr(), _debug(), dispose(), _emitInitialSession(), _getSessionFromURL() (+25 more)

### Community 21 - "with"
Cohesion: 0.08
Nodes (24): GITHUB_TOKEN, jobs, windows, name, on, push, workflow_dispatch, permissions (+16 more)

### Community 22 - "_notifyAllSubscribers"
Cohesion: 0.17
Nodes (23): Br(), exchangeCodeForSession(), _exchangeCodeForSession(), Hi(), linkIdentity(), linkIdentityIdToken(), _notifyAllSubscribers(), _saveSession() (+15 more)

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
Cohesion: 0.13
Nodes (47): _approveAuthorization(), _authenticate(), _challenge(), _challengeAndVerify(), _createCustomProvider(), _createOAuthClient(), _deleteCustomProvider(), _deleteOAuthClient() (+39 more)

### Community 29 - "_hydrateSessionUser"
Cohesion: 0.67
Nodes (3): _hydrateSessionUser(), _i(), vi()

### Community 30 - "lojas.rs"
Cohesion: 0.10
Nodes (31): base64(), browse(), epic(), epic_nao_instalados(), find(), gog(), ids_cannot_leave_the_folder(), media() (+23 more)

### Community 31 - "entrar.js"
Cohesion: 0.31
Nodes (5): abre(), chamar(), espera(), mostraQuem(), sb

### Community 32 - "constructor"
Cohesion: 0.06
Nodes (31): ar(), bt(), constructor(), decorateFetch(), $e(), from(), _getPayloadRecords(), _handleTokenChanged() (+23 more)

### Community 33 - "send"
Cohesion: 0.15
Nodes (16): ajax(), batchSend(), close(), closeAndRetry(), endpointURL(), _fetchWithTimeout(), hasReceived(), httpSend() (+8 more)

### Community 34 - "log"
Cohesion: 0.13
Nodes (33): clearHeartbeats(), connect(), connectionState(), flushSendBuffer(), _handleNodeJsRaceCondition(), hasLogger(), heartbeatCallback(), heartbeatTimeout() (+25 more)

### Community 35 - "add"
Cohesion: 0.09
Nodes (23): add(), _cancelPendingDisconnect(), channel(), disconnect(), eq(), getChannels(), gt(), gte() (+15 more)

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
Cohesion: 0.17
Nodes (13): cancelRefEvent(), cancelTimeout(), canPush(), destroy(), filterBindings(), isJoined(), isMember(), joinRef() (+5 more)

### Community 42 - "getClaims"
Cohesion: 0.22
Nodes (11): fetchJwk(), _getAuthenticatorAssuranceLevel(), getClaims(), getSession(), getUser(), getUserIdentities(), _listFactors(), mi() (+3 more)

### Community 43 - "_updateUser"
Cohesion: 0.38
Nodes (11): _getCodeChallengeAndMethod(), _getUrlForProvider(), K(), _maybeAppendFlowIdToRedirect(), resend(), resetPasswordForEmail(), signInWithOtp(), signInWithSSO() (+3 more)

### Community 44 - "q"
Cohesion: 0.24
Nodes (10): _adminDeletePasskey(), _adminListPasskeys(), createUser(), _deleteFactor(), deleteUser(), getUserById(), inviteUserByEmail(), q() (+2 more)

### Community 45 - "cloneRequestState"
Cohesion: 0.40
Nodes (5): cloneRequestState(), delete(), insert(), select(), upsert()

### Community 46 - "cleanable"
Cohesion: 0.24
Nodes (12): album(), captures_dir(), cleanable(), d3d(), files(), limpar(), mark(), old_programs() (+4 more)

### Community 47 - "subscribe"
Cohesion: 0.18
Nodes (11): copyBindings(), _notThisChannelEvent(), _on(), _onClose(), _onError(), rt(), subscribe(), unsubscribe() (+3 more)

### Community 48 - "getPromise"
Cohesion: 0.20
Nodes (10): catch(), execute(), fe(), finally(), getOpenApiSpec(), getPromise(), ie(), pe() (+2 more)

### Community 49 - "keep"
Cohesion: 0.23
Nodes (17): cloud(), copy_tree(), folder(), guardar_saves(), keep(), keep_before(), keeping(), kept() (+9 more)

### Community 50 - "visual.rs"
Cohesion: 0.22
Nodes (12): AGENTE, baixa(), CDN, codifica(), grava(), guarda_antiga(), json_de(), pede() (+4 more)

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

### Community 60 - "m"
Cohesion: 0.67
Nodes (4): ee(), g(), h(), m()

### Community 63 - "detectEnvironment"
Cohesion: 0.67
Nodes (3): detectEnvironment(), getWebSocketConstructor(), isWebSocketSupported()

### Community 64 - "connectWithFallback"
Cohesion: 0.20
Nodes (14): asStream(), connectWithFallback(), makeRef(), off(), on(), onClose(), onError(), onMessage() (+6 more)

### Community 75 - "visual.js"
Cohesion: 0.31
Nodes (12): aplicarVisual(), completarTodos(), contraste(), coresDe(), hexa(), hsv(), luz(), melhorDaLoja() (+4 more)

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 306 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `at()` connect `pausa.js` to `constructor`, `supabase.js`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `main.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.09427609427609428 - nodes in this community are weakly interconnected._
- **Why does `Res` connect `atualiza.rs` to `main.rs`, `extras.rs`, `sessoes.rs`, `AppHandle`, `pc.rs`, `State`, `config.rs`, `cleanable`, `keep`, `visual.rs`, `lojas.rs`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `extras.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.026875699888017916 - nodes in this community are weakly interconnected._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08291708291708291 - nodes in this community are weakly interconnected._
- **Should `central.py` be split into smaller, more focused modules?**
  _Cohesion score 0.06886338393187708 - nodes in this community are weakly interconnected._