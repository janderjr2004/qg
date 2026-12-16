//! Achievements. The emulators of the larp family keep the progress the game
//! reports (`achievements.txt` beside settings.ini: `<id>\t<percent>`, numbers
//! only); their names come from `dados\conquistas\<game>.json`
//! (`{ "titulo": "<title folder>", "lista": [{ id, nome, desc, pontos }] }`).
//! The progress of a title is the highest of every build that keeps one, so
//! larp, VODKA and Clancy count together. When each was first seen complete
//! is kept in `dados\conquistas\<game>-datas.json` (0: complete before QG looked).
use crate::{extras, lojas, App};
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering;
use std::time::Duration;
use tauri::{Emitter, Manager};

pub type Progress = BTreeMap<u32, u8>;

/// Reads `<id> <percent>` lines into `into`, keeping the highest per id.
pub fn parse(text: &str, into: &mut Progress) {
    for l in text.lines().map(str::trim).filter(|l| !l.starts_with('#')) {
        let mut p = l.split_whitespace();
        if let (Some(a), Some(b), None) = (p.next(), p.next(), p.next()) {
            if let (Ok(id), Ok(pc)) = (a.parse::<u32>(), b.parse::<u8>()) {
                let e = into.entry(id).or_insert(0);
                *e = (*e).max(pc.min(100));
            }
        }
    }
}

fn dir(app: &App) -> PathBuf {
    app.dir.join("conquistas")
}

/// The games with a names file, and the file read.
fn games(app: &App) -> Vec<(String, Value)> {
    let mut out: Vec<(String, Value)> = fs::read_dir(dir(app))
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let p = e.path();
            let id = p.file_stem()?.to_str()?.to_owned();
            if p.extension()? != "json" || id.ends_with("-datas") || !lojas::safe_id(&id) {
                return None;
            }
            Some((id, serde_json::from_str(&fs::read_to_string(&p).ok()?).ok()?))
        })
        .collect();
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

/// The progress files of a title: those of every ini build whose settings sit in the title's folder.
fn files(app: &App, title: &str) -> Vec<PathBuf> {
    let lib = app.lib.lock().unwrap();
    let mut v: Vec<PathBuf> = lib
        .builds
        .iter()
        .filter(|b| b.format == "ini")
        .filter_map(|b| {
            let d = Path::new(&b.settings).parent()?;
            d.file_name()?.to_str()?.eq_ignore_ascii_case(title).then(|| d.join("achievements.txt"))
        })
        .collect();
    v.sort();
    v.dedup();
    v
}

fn progress(app: &App, names: &Value) -> Progress {
    let mut p = Progress::new();
    for f in files(app, names["titulo"].as_str().unwrap_or_default()) {
        if let Ok(t) = fs::read_to_string(f) {
            parse(&t, &mut p);
        }
    }
    p
}

fn dates_file(app: &App, game: &str) -> PathBuf {
    dir(app).join(format!("{game}-datas.json"))
}

fn dates(app: &App, game: &str) -> BTreeMap<u32, i64> {
    fs::read_to_string(dates_file(app, game)).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

/// Every game's achievements as the screen shows them, by game id.
pub fn estado(app: &App) -> Value {
    let mut out = serde_json::Map::new();
    for (game, names) in games(app) {
        let (p, d) = (progress(app, &names), dates(app, &game));
        let lista: Vec<Value> = names["lista"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|a| {
                let id = a["id"].as_u64()? as u32;
                let pct = p.get(&id).copied().unwrap_or(0);
                Some(json!({ "id": id, "nome": a["nome"], "desc": a["desc"], "pontos": a["pontos"], "pct": pct, "grau": grau(a["pontos"].as_u64().unwrap_or(0)), "quando": d.get(&id).copied().filter(|_| pct >= 100) }))
            })
            .collect();
        let feitas = lista.iter().filter(|a| a["pct"] == 100).count();
        let andamento = lista.iter().filter(|a| a["pct"].as_u64().is_some_and(|p| p > 0 && p < 100)).count();
        let pontos = |todas: bool| lista.iter().filter(|a| todas || a["pct"] == 100).filter_map(|a| a["pontos"].as_u64()).sum::<u64>();
        out.insert(game, json!({ "lista": lista, "feitas": feitas, "andamento": andamento, "total": lista.len(), "pontos": pontos(false), "pontos_total": pontos(true) }));
    }
    Value::Object(out)
}

/// A trophy's metal by the points it is worth: the one of 0 is the one for all the others.
pub fn grau(pontos: u64) -> &'static str {
    match pontos {
        0 => "platina",
        50.. => "ouro",
        30.. => "prata",
        _ => "bronze",
    }
}

/// The ids newly complete between two readings.
pub fn new_ones(before: &Progress, now: &Progress) -> Vec<u32> {
    now.iter().filter(|(id, pc)| **pc >= 100 && before.get(id).copied().unwrap_or(0) < 100).map(|(id, _)| *id).collect()
}

/// Looks at the progress every few seconds: an achievement newly complete gets its
/// date and, during a game, a notice over it.
pub fn watch(handle: tauri::AppHandle) {
    let app = handle.state::<App>();
    let mut before: BTreeMap<String, Progress> = BTreeMap::new();
    let mut first = true;
    loop {
        for (game, names) in games(&app) {
            let now = progress(&app, &names);
            let mut d = dates(&app, &game);
            let fresh = if first { Vec::new() } else { new_ones(before.get(&game).unwrap_or(&Progress::new()), &now) };
            // Those complete before QG ever looked have no date.
            let mut changed = false;
            for (id, pc) in &now {
                if *pc >= 100 && !d.contains_key(id) {
                    d.insert(*id, if fresh.contains(id) { chrono::Local::now().timestamp() } else { 0 });
                    changed = true;
                }
            }
            if changed {
                let _ = fs::write(dates_file(&app, &game), serde_json::to_string(&d).unwrap_or_default());
            }
            for id in &fresh {
                let a = names["lista"].as_array().into_iter().flatten().find(|a| a["id"].as_u64() == Some(*id as u64));
                let nome = a.and_then(|a| a["nome"].as_str()).map_or(format!("Conquista {id}"), str::to_owned);
                let pontos = a.and_then(|a| a["pontos"].as_u64()).unwrap_or(0);
                if app.playing.load(Ordering::Relaxed) {
                    // Each look says it in its own way: a trophy and its metal, or the points first.
                    match extras::tema(&app).as_str() {
                        "ps5" => extras::aviso_com(&handle, &format!("Você ganhou um troféu\n{nome}"), &format!("&grau={}", grau(pontos))),
                        "xbox" => extras::aviso_com(&handle, &format!("Conquista desbloqueada\n{pontos}G – {nome}"), ""),
                        _ => extras::aviso(&handle, &format!("Conquista desbloqueada\n{nome}{}", if pontos > 0 { format!(" · {pontos} G") } else { String::new() })),
                    }
                }
            }
            if !fresh.is_empty() {
                let _ = handle.emit("conquistas", ());
            }
            before.insert(game, now);
        }
        first = false;
        std::thread::sleep(Duration::from_secs(5));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_keep_the_highest_and_skip_the_rest() {
        let mut p = Progress::new();
        parse("# larp achievement progress\n1\t100\n13\t24\nnonsense\n7 300\n", &mut p);
        parse("13\t20\n15\t44\n", &mut p);
        assert_eq!(p, Progress::from([(1, 100), (13, 24), (15, 44)]));
    }

    #[test]
    fn only_those_reaching_100_are_new() {
        let before = Progress::from([(1, 100), (13, 24), (19, 90)]);
        let now = Progress::from([(1, 100), (13, 30), (19, 100), (20, 100)]);
        assert_eq!(new_ones(&before, &now), vec![19, 20]);
    }
}
