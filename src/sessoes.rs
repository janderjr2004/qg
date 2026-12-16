//! Play time: each log of a build is one session. Found once, a session is
//! kept in `sessoes.json` even after its log is deleted.
use crate::{write_whole, App, Res};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::Path;

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Session {
    build: String,
    game: String,
    start: i64,
    end: i64,
    /// Seconds in the game itself (not the menu, nor shaders being made).
    played: f64,
    /// Average of the real frames a second in the open world; 0: unknown.
    fps: f64,
    /// "jogo", "teste" (an automatic benchmark) or "ignorar" (a copy of one).
    kind: String,
    size: u64,
    /// The most of the card's memory in use, in MB, and its budget then; 0: unknown.
    vram: u64,
    limite: u64,
    /// Of the readings in the open world, those with a frame of over 150 ms.
    engasgos: u32,
    leituras: u32,
    /// Which reading of the log this is: an older one is read again.
    v: u32,
    /// The build's way of opening it ran with, from the log's name.
    preset: String,
}

const READING: u32 = 3;

type All = BTreeMap<String, Session>;

pub fn read(dir: &Path) -> All {
    fs::read_to_string(dir.join("sessoes.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

fn save(dir: &Path, all: &All) -> Res<()> {
    write_whole(&dir.join("sessoes.json"), &serde_json::to_string(all).map_err(|e| e.to_string())?)
}

fn stamp(line: &str) -> Option<i64> {
    // Some builds colour their log even in a file: `ESC[2m2026-...`.
    let line = match line.strip_prefix('\u{1b}') {
        Some(l) => l.split_once('m')?.1,
        None => line,
    };
    NaiveDateTime::parse_from_str(line.get(..19)?, "%Y-%m-%dT%H:%M:%S").ok().map(|t| t.and_utc().timestamp())
}

/// The frames a second and the draws a frame of a frame-rate line.
pub fn rate(line: &str) -> Option<(f64, f64)> {
    let word_before = |at: usize| line[..at].rsplit(' ').next().and_then(|w| w.parse::<f64>().ok());
    Some((word_before(line.find(" fps,")?)?, word_before(line.find(" draws/frame")?)?))
}

/// The number that follows some words.
fn after(line: &str, words: &str) -> Option<f64> {
    let t = &line[line.find(words)? + words.len()..];
    let end = t.find(|c: char| !c.is_ascii_digit() && c != '.').unwrap_or(t.len());
    t[..end].trim_end_matches('.').parse().ok()
}

pub fn scan(lines: impl Iterator<Item = String>) -> Option<Session> {
    let mut s = Session { kind: "jogo".into(), ..Default::default() };
    let (mut before, mut sum, mut n) = (None::<i64>, 0.0, 0u32);
    let mut longest = 0.0;
    for line in lines {
        let Some(t) = stamp(&line) else { continue };
        if s.start == 0 {
            s.start = t;
        }
        s.end = t;
        if let Some(x) = after(&line, "longest ").filter(|_| line.contains("times between presents") || line.contains("frame times:")) {
            longest = x;
        }
        if let Some(mb) = after(&line, "the card's own in use ") {
            let mb = mb as u64;
            if mb > s.vram {
                s.vram = mb;
                s.limite = after(&line, "of a budget of ").unwrap_or(0.0) as u64;
            }
        }
        if let Some((fps, draws)) = rate(&line) {
            if draws > 300.0 {
                s.played += before.map_or(0, |b| (t - b).clamp(0, 30)) as f64;
            }
            if draws > 1500.0 {
                sum += fps;
                n += 1;
                if longest > 150.0 {
                    s.engasgos += 1;
                }
            }
            before = Some(t);
        }
    }
    // Under a minute in the world says nothing of the speed.
    s.fps = if n >= 12 { sum / f64::from(n) } else { 0.0 };
    s.leituras = n;
    s.v = READING;
    (s.start > 0).then_some(s)
}

fn scan_file(path: &Path) -> Option<Session> {
    let mut r = BufReader::with_capacity(1 << 20, fs::File::open(path).ok()?);
    let mut buf = Vec::new();
    scan(std::iter::from_fn(move || {
        buf.clear();
        (r.read_until(b'\n', &mut buf).ok()? > 0).then(|| String::from_utf8_lossy(&buf).into_owned())
    }))
}

/// `play-20261209-221608-folga-cpu.log` ran with "folga-cpu".
fn preset_of(path: &Path) -> String {
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    stem.strip_prefix("play-").and_then(|r| r.get(16..)).unwrap_or("").to_owned()
}

pub fn add(app: &App, game: &str, build: &str, start: i64, end: i64) -> Res<()> {
    let _one = app.syncing.lock().unwrap();
    let mut all = read(&app.dir);
    let s = Session { build: build.into(), game: game.into(), start, end, played: (end - start) as f64, kind: "jogo".into(), ..Default::default() };
    all.insert(format!("{build}:{game}:{start}"), s);
    save(&app.dir, &all)
}

pub fn sync(app: &App) -> Res<()> {
    let _one = app.syncing.lock().unwrap();
    let mut all = read(&app.dir);
    let lib = app.lib.lock().unwrap().clone();
    let opened = app.opened.lock().unwrap().clone();
    let first = lib.games.iter().find(|g| !g.build.is_empty()).map(|g| g.id.clone()).unwrap_or_default();
    let mut changed = false;
    for b in lib.builds.iter().filter(|b| !b.logs.is_empty()) {
        for f in fs::read_dir(&b.logs).into_iter().flatten().flatten() {
            let path = f.path();
            if path.extension().is_none_or(|e| e != "log") || path.to_string_lossy().ends_with(".crash.log") {
                continue;
            }
            let Ok(meta) = f.metadata() else { continue };
            let key = path.to_string_lossy().into_owned();
            let known = all.get(&key);
            if known.is_some_and(|k| k.size == meta.len() && k.v >= READING) {
                continue;
            }
            let (kind, game) = known.map_or((None, None), |k| (Some(k.kind.clone()), Some(k.game.clone())));
            let Some(mut s) = scan_file(&path) else { continue };
            s.size = meta.len();
            s.build = b.id.clone();
            s.preset = preset_of(&path);
            let here = opened.as_ref().filter(|o| o.1 == b.id && s.end >= o.2).map(|o| o.0.clone());
            s.game = game.or(here).unwrap_or_else(|| first.clone());
            if let Some(k) = kind {
                s.kind = k;
            }
            all.insert(key, s);
            changed = true;
        }
    }
    if changed {
        save(&app.dir, &all)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_menu_is_not_play_and_a_gap_is_capped() {
        let l = |t: &str, d: u32| format!("2026-12-05T{t}.5Z  INFO x::host: 20.0 fps, 50 ms/frame (1 ms), {d} draws/frame; x");
        let s = scan([l("10:00:00", 11), l("10:00:05", 11), l("10:00:10", 2000), l("10:00:15", 400), l("10:05:00", 2000)].into_iter()).unwrap();
        assert_eq!((s.end - s.start, s.played), (300, 40.0));
        assert_eq!(s.fps, 0.0);
        assert_eq!(stamp("\u{1b}[2m2026-12-05T22:17:29.187837Z\u{1b}[0m x"), stamp("2026-12-05T22:17:29"));
        assert!(stamp("2026-12-05T22:17:29").is_some());
        assert_eq!(after("x longest 48.7; y", "longest "), Some(48.7));
        assert_eq!(after("the card's own in use 5872 MB of a budget of 6642 MB, z", "of a budget of "), Some(6642.0));
        assert_eq!(rate("a 23.5 fps, b, 3697 draws/frame"), Some((23.5, 3697.0)));
        assert_eq!(preset_of(Path::new("C:/l/play-20261209-221608-folga-cpu.log")), "folga-cpu");
        assert_eq!(preset_of(Path::new("C:/l/play-20261209-221608.log")), "");
    }
}
