//! A game's look, fetched by QG itself (no Claude needed): the Steam store's public pictures and trailer
//! for any game it sells, also when the game was bought elsewhere. Saved in dados/arte/<id>/ with the
//! names the rest of QG reads (banner, logo, capa, cartao, foto-N, video); what was there goes to
//! "antigas", never deleted. Nothing is shipped with QG: each player's copy downloads only for their games.
use crate::{err, lojas, App, Res};
use serde_json::{json, Value};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::{Emitter, Manager, State};

const CDN: &str = "https://cdn.cloudflare.steamstatic.com/steam/apps";
const AGENTE: &str = "QG/0.7 (biblioteca de jogos)";

fn pede(url: &str) -> Result<ureq::Response, String> {
    ureq::get(url).set("User-Agent", AGENTE).timeout(std::time::Duration::from_secs(40)).call().map_err(|e| e.to_string())
}

fn json_de(url: &str) -> Res<Value> {
    pede(url)?.into_json().map_err(err)
}

/// A file, when the store has it, at most `limite` bytes.
fn baixa(url: &str, limite: u64) -> Option<Vec<u8>> {
    let r = pede(url).ok()?;
    if r.status() != 200 {
        return None;
    }
    let mut v = Vec::new();
    r.into_reader().take(limite).read_to_end(&mut v).ok()?;
    (v.len() > 1000).then_some(v)
}

fn codifica(t: &str) -> String {
    t.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect()
}

/// The store's games for a name: id, name and a small picture, the best match first.
#[tauri::command]
pub async fn steam_busca(nome: String) -> Res<Vec<Value>> {
    tauri::async_runtime::spawn_blocking(move || {
        let r = json_de(&format!("https://store.steampowered.com/api/storesearch/?term={}&l=brazilian&cc=br", codifica(nome.trim())))?;
        Ok(r["items"].as_array().into_iter().flatten().take(8).map(|x| json!({ "appid": x["id"], "nome": x["name"], "img": x["tiny_image"] })).collect())
    })
    .await
    .map_err(err)?
}

/// Moves what a kind of picture had to "antigas" (kept, never deleted) before the new one comes in.
fn guarda_antiga(dir: &Path, prefixo: &str) {
    let velhas = dir.join("antigas");
    for f in fs::read_dir(dir).into_iter().flatten().flatten().map(|e| e.path()).filter(|p| p.is_file()) {
        let stem = f.file_stem().map(|s| s.to_string_lossy().to_lowercase()).unwrap_or_default();
        if stem == prefixo || (prefixo == "foto" && stem.starts_with("foto")) {
            let _ = fs::create_dir_all(&velhas);
            let alvo = velhas.join(format!("{}-{}", chrono::Local::now().format("%Y%m%d%H%M%S"), f.file_name().unwrap_or_default().to_string_lossy()));
            let _ = fs::rename(&f, alvo);
        }
    }
}

fn grava(dir: &Path, nome: &str, bytes: &[u8]) -> Res<()> {
    let tmp = dir.join(format!(".{nome}.parte"));
    fs::write(&tmp, bytes).map_err(err)?;
    fs::rename(&tmp, dir.join(nome)).map_err(err)
}

/// Fetches the whole look of one game from its store page and saves it. Tells the window each step
/// ("visual-progresso": { jogo, etapa, feito }), and answers what it got.
#[tauri::command]
pub async fn visual_auto(handle: tauri::AppHandle, jogo: String, appid: String, video: Option<bool>) -> Res<Value> {
    if !lojas::safe_id(&jogo) || appid.is_empty() || !appid.chars().all(|c| c.is_ascii_digit()) {
        return Err("Jogo inválido.".into());
    }
    let dir = handle.state::<App>().dir.join("arte").join(&jogo);
    tauri::async_runtime::spawn_blocking(move || {
        fs::create_dir_all(&dir).map_err(err)?;
        let passo = |etapa: &str| {
            let _ = handle.emit("visual-progresso", json!({ "jogo": jogo, "etapa": etapa }));
        };
        let mut got = serde_json::Map::new();
        // The big pictures from the store's library art: the 2x ones are sharp in full screen.
        for (tipo, arquivo, nomes, limite) in [
            ("banner", "banner.jpg", &["library_hero_2x.jpg", "library_hero.jpg"][..], 12 << 20),
            ("logo", "logo.png", &["logo_2x.png", "logo.png"][..], 6 << 20),
            ("capa", "capa.jpg", &["library_600x900_2x.jpg", "library_600x900.jpg"][..], 6 << 20),
            ("cartao", "cartao.jpg", &["capsule_616x353.jpg", "header.jpg"][..], 4 << 20),
        ] {
            passo(match tipo { "banner" => "Banner", "logo" => "Logo", "capa" => "Capa", _ => "Cartão" });
            if let Some(b) = nomes.iter().find_map(|n| baixa(&format!("{CDN}/{appid}/{n}"), limite)) {
                guarda_antiga(&dir, tipo);
                grava(&dir, arquivo, &b)?;
                got.insert(tipo.into(), json!(true));
            }
        }
        // Screenshots and the trailer, from the store page.
        passo("Fotos");
        let d = json_de(&format!("https://store.steampowered.com/api/appdetails?appids={appid}&l=brazilian&cc=br")).unwrap_or(Value::Null);
        let d = &d[&appid]["data"];
        let fotos: Vec<String> = d["screenshots"].as_array().into_iter().flatten().take(8).filter_map(|s| s["path_full"].as_str().map(|u| u.split('?').next().unwrap_or(u).to_owned())).collect();
        if !fotos.is_empty() {
            guarda_antiga(&dir, "foto");
            let mut n = 0;
            for (i, u) in fotos.iter().enumerate() {
                passo(&format!("Fotos {}/{}", i + 1, fotos.len()));
                if let Some(b) = baixa(u, 8 << 20) {
                    n += 1;
                    grava(&dir, &format!("foto-{n:02}.jpg"), &b)?;
                }
            }
            got.insert("fotos".into(), json!(n));
        }
        // The trailer: a plain MP4 where the store still has one; else the streamed one (DASH), its pieces joined.
        if video.unwrap_or(true) {
            let filmes: Vec<&Value> = {
                let mut l: Vec<&Value> = d["movies"].as_array().into_iter().flatten().collect();
                l.sort_by_key(|m| m["highlight"] != true);
                l
            };
            let mp4 = filmes.iter().find_map(|m| m["mp4"]["max"].as_str().or_else(|| m["mp4"]["480"].as_str()).map(str::to_owned));
            let b = match mp4 {
                Some(u) => {
                    passo("Trailer");
                    baixa(&u, 150 << 20)
                }
                None => filmes.iter().find_map(|m| m["dash_h264"].as_str()).and_then(|u| trailer_dash(u, &passo)),
            };
            if let Some(b) = b {
                guarda_antiga(&dir, "video");
                grava(&dir, "video.mp4", &b)?;
                got.insert("video".into(), json!(true));
            }
        }
        got.insert("nome".into(), d["name"].clone());
        passo("Pronto");
        if got.len() <= 1 {
            return Err("A Steam não tem imagens desse jogo.".into());
        }
        Ok(Value::Object(got))
    })
    .await
    .map_err(err)?
}

/// A streamed trailer made whole: the 720p video (no sound; QG plays the game's music itself), its first minute.
/// The manifest names a first piece and numbered 3-second pieces; one after the other they are a playable MP4.
fn trailer_dash(mpd: &str, passo: &dyn Fn(&str)) -> Option<Vec<u8>> {
    let base = &mpd[..mpd.rfind('/')? + 1];
    let txt = pede(mpd).ok()?.into_string().ok()?;
    let attr = |bloco: &str, nome: &str| -> Option<String> {
        let i = bloco.find(&format!("{nome}=\""))? + nome.len() + 2;
        Some(bloco[i..i + bloco[i..].find('"')?].to_owned())
    };
    // Total length, "PT2M3.3S".
    let dur = attr(&txt, "mediaPresentationDuration")?;
    let segs = {
        let t = dur.trim_start_matches("PT");
        let (m, s) = t.split_once('M').map_or(("0", t), |(m, s)| (m, s));
        m.parse::<f64>().unwrap_or(0.0) * 60.0 + s.trim_end_matches('S').parse::<f64>().unwrap_or(0.0)
    };
    // The video representations; the 720p one, else the smallest above it.
    let video = &txt[txt.find("contentType=\"video\"")?..];
    let video = &video[..video.find("</AdaptationSet>")?];
    let reps: Vec<&str> = video.split("<Representation ").skip(1).collect();
    let rep = reps.iter().find(|r| attr(r, "height").as_deref() == Some("720")).or_else(|| reps.last())?;
    let id = attr(rep, "id")?;
    let passo_us: f64 = attr(rep, "duration")?.parse().ok()?;
    let escala: f64 = attr(rep, "timescale")?.parse().ok()?;
    let ini = attr(rep, "initialization")?.replace("$RepresentationID$", &id);
    let media = attr(rep, "media")?.replace("$RepresentationID$", &id);
    let total = ((segs.min(60.0)) / (passo_us / escala)).ceil() as usize;
    let mut out = baixa(&format!("{base}{ini}"), 1 << 20).or_else(|| {
        let r = pede(&format!("{base}{ini}")).ok()?;
        let mut v = Vec::new();
        r.into_reader().take(1 << 20).read_to_end(&mut v).ok()?;
        Some(v)
    })?;
    for n in 1..=total {
        passo(&format!("Trailer {}%", n * 100 / total.max(1)));
        let nome = media.replace("$Number%05d$", &format!("{n:05}"));
        let r = pede(&format!("{base}{nome}")).ok()?;
        r.into_reader().take(16 << 20).read_to_end(&mut out).ok()?;
    }
    (out.len() > 100_000).then_some(out)
}

/// The accent the screen picked from the new banner: "accent text dark", as the skill writes it.
#[tauri::command]
pub fn salvar_cor(app: State<App>, jogo: String, cor: String) -> Res<()> {
    let ok = cor.split(' ').count() == 3 && cor.split(' ').all(|c| c.len() == 7 && c.starts_with('#') && c[1..].chars().all(|x| x.is_ascii_hexdigit()));
    if !lojas::safe_id(&jogo) || !ok {
        return Err("Cor inválida.".into());
    }
    let dir: PathBuf = app.dir.join("arte").join(&jogo);
    fs::create_dir_all(&dir).map_err(err)?;
    guarda_antiga(&dir, "cor");
    fs::write(dir.join("cor.txt"), cor).map_err(err)
}
