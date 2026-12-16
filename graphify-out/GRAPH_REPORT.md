# Graph Report - Central  (2026-12-16)

## Corpus Check
- 38 files · ~74,278 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .ttf 3, .ico 1)

## Summary
- 1237 nodes · 3130 edges · 67 communities (52 shown, 15 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 67 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a4782e21`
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
- front_program
- replay
- amigos.js
- contador.js
- Mutex
- conquistas.rs
- aviso.js
- pausa_fundo
- with
- PAUSED
- capturar.mjs
- central
- get_state_ex
- F
- _notifyAllSubscribers
- lojas.rs
- _debug
- constructor
- send
- log
- add
- t
- conta.js
- n
- decode
- _returnResult
- _challenge
- getClaims
- cloneRequestState
- cleanable
- subscribe
- getPromise
- keep
- trigger
- kt
- _getRequestUrl
- ce
- Ze
- Dn
- Dt
- parseJSON
- m
- detectEnvironment
- voltar_jogo
- serialize
- Bn
- build
- createNamespace
- encodeMetadata
- exists
- _getAccessToken
- throwOnError

## God Nodes (most connected - your core abstractions)
1. `Res` - 88 edges
2. `F()` - 83 edges
3. `App` - 73 edges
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
- `saved_choices_win_and_a_game_gone_from_its_store_is_left_out()` --calls--> `g()`  [INFERRED]
  src/lojas.rs → src/atualiza.rs
- `update()` --calls--> `copy_tree()`  [EXTRACTED]
  src/atualiza.rs → src/extras.rs

## Import Cycles
- None detected.

## Communities (67 total, 15 thin omitted)

### Community 0 - "main.rs"
Cohesion: 0.10
Nodes (28): abrir_pasta(), adicionar_fotos(), adicionar_midia(), App, as_json(), change(), escolher(), estado() (+20 more)

### Community 1 - "extras.rs"
Cohesion: 0.03
Nodes (18): amigos_guardar(), amigos_lidos(), B, battery(), battery_windows(), battery_xinput(), controle(), fechar_app() (+10 more)

### Community 2 - "app.js"
Cohesion: 0.10
Nodes (60): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), barra() (+52 more)

### Community 3 - "atualiza.rs"
Cohesion: 0.21
Nodes (24): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+16 more)

### Community 4 - "central.py"
Cohesion: 0.07
Nodes (40): abertos(), arte(), arte_de(), baixar(), contraste(), cores(), dura(), _exe() (+32 more)

### Community 5 - "pausa.js"
Cohesion: 0.09
Nodes (33): abreAmigos(), abrePC(), AMIGOS, antes, APP, bateria(), chamar(), DEPOIS (+25 more)

### Community 6 - "sessoes.rs"
Cohesion: 0.11
Nodes (25): apply(), darner_lines_are_set_added_and_taken_out(), INI, ini_is_read(), only_the_changed_line_changes(), pair(), parse_ini(), read() (+17 more)

### Community 7 - "AppHandle"
Cohesion: 0.16
Nodes (27): area(), avisar(), aviso(), aviso_com(), aviso_teste(), contador(), contador_teste(), game_ended() (+19 more)

### Community 8 - "pc.rs"
Cohesion: 0.16
Nodes (11): CREATE_NO_WINDOW, err(), ATE, desligar_em(), microfone(), oem(), plano(), saidas() (+3 more)

### Community 9 - "Res"
Cohesion: 0.12
Nodes (24): album(), cancelar_depois(), cloud(), depois(), energia(), espaco(), fechar_jogo(), guardar_saves() (+16 more)

### Community 10 - "console.js"
Cohesion: 0.20
Nodes (12): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), SEGURA, TECLAS (+4 more)

### Community 11 - "tauri.conf.json"
Cohesion: 0.09
Nodes (22): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+14 more)

### Community 12 - "front_program"
Cohesion: 0.20
Nodes (9): abrir_app(), click(), collect(), Drive, drive_app(), fill_screen(), front_program(), keyboard() (+1 more)

### Community 13 - "replay"
Cohesion: 0.27
Nodes (10): capture(), gamedvr(), gravacao(), keys(), midia(), nvidia_replay(), record(), replay() (+2 more)

### Community 14 - "amigos.js"
Cohesion: 0.21
Nodes (24): acao(), aceitar(), amigoPerfilJanela(), amigos, amigosCarregar(), amigosJanela(), amigosMudou(), amigosVolta() (+16 more)

### Community 15 - "contador.js"
Cohesion: 0.47
Nodes (5): c, gb(), linhas, tempo(), vez()

### Community 16 - "Mutex"
Cohesion: 0.40
Nodes (4): AMIGOS, BACKDROP, OPENED_APP, UNDER

### Community 17 - "conquistas.rs"
Cohesion: 0.18
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 18 - "aviso.js"
Cohesion: 0.40
Nodes (4): DESENHO, q, t, [um, dois]

### Community 21 - "with"
Cohesion: 0.08
Nodes (24): GITHUB_TOKEN, jobs, windows, name, on, push, workflow_dispatch, permissions (+16 more)

### Community 23 - "capturar.mjs"
Cohesion: 0.16
Nodes (17): c(), foto(), [id, pasta], js(), p, w, AUDITA, espera() (+9 more)

### Community 25 - "get_state_ex"
Cohesion: 0.22
Nodes (8): get_state_ex(), GetState, inicio(), pad_full(), pads(), start_mode(), start_value(), wait_for_pad()

### Community 28 - "F"
Cohesion: 0.09
Nodes (52): _adminDeletePasskey(), _adminListPasskeys(), _approveAuthorization(), Br(), _createCustomProvider(), _createOAuthClient(), createUser(), _deleteCustomProvider() (+44 more)

### Community 29 - "_notifyAllSubscribers"
Cohesion: 0.12
Nodes (34): Bi(), _callRefreshToken(), Cr(), _emitInitialSession(), _getUser(), Hi(), hr(), _hydrateSessionUser() (+26 more)

### Community 30 - "lojas.rs"
Cohesion: 0.12
Nodes (23): browse(), epic(), find(), gog(), ids_cannot_leave_the_folder(), media(), merge(), picture() (+15 more)

### Community 31 - "_debug"
Cohesion: 0.13
Nodes (27): _acquireLock(), _autoRefreshTokenTick(), _debug(), dispose(), exchangeCodeForSession(), _exchangeCodeForSession(), _getSessionFromURL(), _handleProviderSignIn() (+19 more)

### Community 32 - "constructor"
Cohesion: 0.07
Nodes (29): bt(), constructor(), decorateFetch(), $e(), from(), _getPayloadRecords(), _handleTokenChanged(), Ht() (+21 more)

### Community 33 - "send"
Cohesion: 0.15
Nodes (16): ajax(), batchSend(), close(), closeAndRetry(), endpointURL(), _fetchWithTimeout(), hasReceived(), httpSend() (+8 more)

### Community 34 - "log"
Cohesion: 0.09
Nodes (46): asStream(), clearHeartbeats(), connect(), connectionState(), connectWithFallback(), flushSendBuffer(), _handleNodeJsRaceCondition(), hasLogger() (+38 more)

### Community 35 - "add"
Cohesion: 0.09
Nodes (23): add(), _cancelPendingDisconnect(), channel(), disconnect(), eq(), getChannels(), gt(), gte() (+15 more)

### Community 36 - "t"
Cohesion: 0.07
Nodes (42): createBucket(), createIndex(), createSignedUploadUrl(), createSignedUrl(), createSignedUrls(), deleteBucket(), deleteIndex(), deleteVectors() (+34 more)

### Community 37 - "conta.js"
Cohesion: 0.31
Nodes (15): avatar(), contaCriar(), contaEntrar(), contaIniciar(), contaJanela(), contaMudou(), contaPerfil(), contaPerfilJanela() (+7 more)

### Community 38 - "n"
Cohesion: 0.07
Nodes (34): aa(), ai(), ar(), B(), ci(), clone(), fi(), Fr() (+26 more)

### Community 39 - "decode"
Cohesion: 0.13
Nodes (16): assertFieldSize(), _binaryDecode(), binaryDecode(), binaryEncode(), _binaryEncodeUserBroadcastPush(), decode(), decodeBroadcast(), decodePush() (+8 more)

### Community 40 - "_returnResult"
Cohesion: 0.35
Nodes (14): _getCodeChallengeAndMethod(), _getUrlForProvider(), K(), linkIdentity(), linkIdentityIdToken(), linkIdentityOAuth(), _maybeAppendFlowIdToRedirect(), resend() (+6 more)

### Community 41 - "_challenge"
Cohesion: 0.22
Nodes (10): _authenticate(), _challenge(), _challengeAndVerify(), ea(), _enroll(), qi(), _register(), signInWithPasskey() (+2 more)

### Community 42 - "getClaims"
Cohesion: 0.20
Nodes (12): fetchJwk(), _getAuthenticatorAssuranceLevel(), getClaims(), getSession(), getUser(), getUserIdentities(), Lr(), mi() (+4 more)

### Community 45 - "cloneRequestState"
Cohesion: 0.40
Nodes (5): cloneRequestState(), delete(), insert(), select(), upsert()

### Community 46 - "cleanable"
Cohesion: 0.29
Nodes (9): cleanable(), d3d(), files(), mark(), old_programs(), old_shaders(), secs(), size() (+1 more)

### Community 47 - "subscribe"
Cohesion: 0.18
Nodes (11): copyBindings(), _notThisChannelEvent(), _on(), _onClose(), _onError(), rt(), subscribe(), unsubscribe() (+3 more)

### Community 48 - "getPromise"
Cohesion: 0.20
Nodes (10): catch(), execute(), fe(), finally(), getOpenApiSpec(), getPromise(), ie(), pe() (+2 more)

### Community 49 - "keep"
Cohesion: 0.50
Nodes (8): copy_tree(), folder(), keep(), kept(), mirror(), put_back(), saves_are_kept_once_and_come_back(), the_cloud_holds_what_is_kept_here()

### Community 51 - "trigger"
Cohesion: 0.15
Nodes (14): cancelRefEvent(), cancelTimeout(), canPush(), destroy(), filterBindings(), isJoined(), isMember(), joinRef() (+6 more)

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

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 286 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `at()` connect `pausa.js` to `constructor`, `supabase.js`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `main.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.10034013605442177 - nodes in this community are weakly interconnected._
- **Why does `Res` connect `atualiza.rs` to `voltar_jogo`, `extras.rs`, `main.rs`, `sessoes.rs`, `AppHandle`, `pc.rs`, `Res`, `front_program`, `replay`, `keep`, `pausa_fundo`, `get_state_ex`, `lojas.rs`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Should `extras.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.02937625754527163 - nodes in this community are weakly interconnected._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._
- **Should `central.py` be split into smaller, more focused modules?**
  _Cohesion score 0.06886338393187708 - nodes in this community are weakly interconnected._