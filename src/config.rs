//! The settings files of the builds: read into a list the screen draws, and
//! written back one line at a time, so comments and unknown lines stay.
use crate::{err, write_whole, Build, Res};
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

fn text(path: &str) -> Res<String> {
    let bytes = fs::read(path).map_err(|_| format!("Não achei o arquivo de configurações: {path}"))?;
    String::from_utf8(bytes).map(|t| t.trim_start_matches('\u{feff}').to_owned()).map_err(|_| "O arquivo de configurações não está em UTF-8; não vou mexer nele.".into())
}

fn pair(line: &str) -> Option<(&str, &str)> {
    let l = line.trim();
    if l.starts_with([';', '#', '[']) {
        return None;
    }
    l.split_once('=').map(|(k, v)| (k.trim(), v.trim()))
}

/// larp's file: `; Label. About` and `; Values: a, b. When.` above each `key = value`.
pub fn parse_ini(text: &str) -> Vec<Value> {
    let (mut out, mut section, mut notes) = (Vec::new(), String::new(), Vec::<&str>::new());
    for line in text.lines() {
        let l = line.trim();
        if let Some(c) = l.strip_prefix(';') {
            notes.push(c.trim());
        } else if l.starts_with('[') {
            section = l.trim_matches(['[', ']']).to_owned();
            notes.clear();
        } else if let Some((key, value)) = pair(l) {
            let values_line = notes.iter().find_map(|n| n.strip_prefix("Values: ")).unwrap_or("");
            // The list ends at ". Takes effect"; a value may hold a point itself (0.25).
            let (list, when) = values_line.split_once(". Takes effect").unwrap_or((values_line, ""));
            let values: Vec<&str> = list.trim_end_matches('.').split(", ").map(str::trim).filter(|v| !v.is_empty()).collect();
            let about = notes.iter().find(|n| !n.starts_with("Values: ")).copied().unwrap_or("");
            let (label, about) = about.split_once(". ").unwrap_or((about.trim_end_matches('.'), ""));
            out.push(json!({ "key": key, "label": if label.is_empty() { key } else { label }, "about": about, "values": values,
                "value": value, "group": section, "restart": when.contains("next start") }));
            notes.clear();
        } else {
            notes.clear();
        }
    }
    out
}

pub fn read(dir: &Path, b: &Build) -> Res<Value> {
    if b.settings.is_empty() {
        return Ok(json!([]));
    }
    if b.format == "darner" {
        let schema = fs::read_to_string(dir.join("darner.json")).map_err(err)?;
        let mut items: Vec<Value> = serde_json::from_str(&schema).map_err(err)?;
        let t = text(&b.settings).unwrap_or_default();
        let have: BTreeMap<_, _> = t.lines().filter_map(pair).collect();
        for i in &mut items {
            let v = i["key"].as_str().and_then(|k| have.get(k)).map_or(Value::Null, |v| json!(v));
            i["value"] = v;
        }
        return Ok(json!(items));
    }
    let t = fs::read_to_string(dir.join("traducoes.json")).unwrap_or_default();
    let words: Value = serde_json::from_str(&t).unwrap_or(Value::Null);
    let mut items = parse_ini(&text(&b.settings)?);
    for i in &mut items {
        let w = words[i["key"].as_str().unwrap_or("")].clone();
        for f in ["label", "about"] {
            if let Some(s) = w[f].as_str() {
                i[f] = json!(s);
            }
        }
    }
    Ok(json!(items))
}

/// `changes`: a key to its new value; none takes the line out (Darner only).
pub fn apply(text: &str, changes: &BTreeMap<String, Option<String>>, ini: bool) -> Res<String> {
    for (k, v) in changes {
        let bad = k.is_empty() || !k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
        if bad || v.as_ref().is_some_and(|v| v.contains(['\r', '\n'])) {
            return Err(format!("Valor inválido para {k}."));
        }
    }
    let nl = if text.contains("\r\n") { "\r\n" } else { "\n" };
    let mut left = changes.clone();
    let mut lines = Vec::new();
    for line in text.lines() {
        let key = pair(line).map(|(k, _)| k.to_owned());
        match key.as_ref().and_then(|k| changes.get(k).map(|v| (k, v))) {
            None => lines.push(line.to_owned()),
            Some((k, v)) => {
                left.remove(k);
                if let Some(v) = v {
                    lines.push(if ini { format!("{k} = {v}") } else { format!("{k}={v}") });
                } else if ini {
                    lines.push(format!("{k} = default"));
                }
            }
        }
    }
    for (k, v) in left {
        if ini {
            return Err(format!("A opção {k} não existe no arquivo desta build."));
        }
        if let Some(v) = v {
            lines.push(format!("{k}={v}"));
        }
    }
    Ok(lines.join(nl) + nl)
}

pub fn write(b: &Build, changes: &BTreeMap<String, Option<String>>) -> Res<()> {
    let ini = b.format != "darner";
    let old = if ini || Path::new(&b.settings).exists() { text(&b.settings)? } else { String::new() };
    let new = apply(&old, changes, ini)?;
    let bak = format!("{}.bak-central-{}", b.settings, chrono::Local::now().format("%Y%m%d"));
    if !old.is_empty() && !Path::new(&bak).exists() {
        fs::copy(&b.settings, &bak).map_err(err)?;
    }
    write_whole(Path::new(&b.settings), &new)
}

#[cfg(test)]
mod tests {
    use super::*;

    const INI: &str = "; head\n\n[picture]\n\n; Exposure (EV). Brightness, in EV.\n; Values: default, -0.5, +0.75. Takes effect at once. X wins.\nexposure = +0.75\n\n; Resolution. Size.\n; Values: default, 2560x1440. Takes effect at the next start (once).\nresolution = default\n";

    #[test]
    fn ini_is_read() {
        let v = parse_ini(INI);
        assert_eq!(v.len(), 2);
        assert_eq!(v[0]["label"], "Exposure (EV)");
        assert_eq!(v[0]["values"], json!(["default", "-0.5", "+0.75"]));
        assert_eq!((v[0]["value"].as_str(), v[0]["restart"].as_bool()), (Some("+0.75"), Some(false)));
        assert_eq!(v[1]["restart"], true);
    }

    #[test]
    fn only_the_changed_line_changes() {
        let c = BTreeMap::from([("exposure".to_owned(), Some("default".to_owned()))]);
        assert_eq!(apply(INI, &c, true).unwrap(), INI.replace("exposure = +0.75", "exposure = default"));
        let bad = BTreeMap::from([("nada".to_owned(), Some("1".to_owned()))]);
        assert!(apply(INI, &bad, true).is_err());
        let two = BTreeMap::from([("exposure".to_owned(), Some("1\nx = 2".to_owned()))]);
        assert!(apply(INI, &two, true).is_err());
    }

    #[test]
    fn darner_lines_are_set_added_and_taken_out() {
        let c = BTreeMap::from([
            ("DARNER_A".to_owned(), Some("2".to_owned())),
            ("DARNER_B".to_owned(), None),
            ("DARNER_C".to_owned(), Some(String::new())),
        ]);
        assert_eq!(apply("# x\r\nDARNER_A=1\r\nDARNER_B=1\r\n", &c, false).unwrap(), "# x\r\nDARNER_A=2\r\nDARNER_C=\r\n");
    }
}
