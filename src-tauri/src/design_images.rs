use base64::Engine;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::Path;

const PREFIX: &str = "output/design-variants/";
const MAX_BYTES: u64 = 8 * 1024 * 1024;

fn accepted_path(path: &str) -> bool {
    let Some((run, name)) = path
        .strip_prefix(PREFIX)
        .and_then(|p| p.strip_suffix(".png"))
        .and_then(|p| p.split_once('/'))
    else {
        return false;
    };
    let Some(id) = run
        .strip_prefix("office_")
        .or_else(|| run.strip_prefix("req_"))
    else {
        return false;
    };
    id.len() == 36
        && id.bytes().enumerate().all(|(i, b)| {
            if [8, 13, 18, 23].contains(&i) {
                b == b'-'
            } else {
                b.is_ascii_digit() || (b'a'..=b'f').contains(&b)
            }
        })
        && !name.is_empty()
        && name.len() <= 70
        && name.as_bytes()[0].is_ascii_alphanumeric()
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        && !name.split(['-', '_']).any(|part| {
            matches!(
                part.to_ascii_lowercase().as_str(),
                "auth"
                    | "credential"
                    | "credentials"
                    | "password"
                    | "private"
                    | "secret"
                    | "secrets"
                    | "token"
            )
        })
}

fn png_extent(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.get(..16)? != b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR" || bytes.len() < 45 {
        return None;
    }
    let width = u32::from_be_bytes(bytes.get(16..20)?.try_into().ok()?);
    let height = u32::from_be_bytes(bytes.get(20..24)?.try_into().ok()?);
    (width > 0
        && height > 0
        && width <= 6400
        && height <= 6400
        && u64::from(width) * u64::from(height) <= 16_000_000)
        .then_some((width, height))
}

#[derive(Serialize)]
pub(crate) struct DesignImage {
    sha256: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    data: Option<String>,
}

fn scoped_png(
    root: &Path,
    path: &str,
    reported: Option<&str>,
    run_folder: Option<&str>,
    expected_digest: Option<&str>,
) -> Result<DesignImage, String> {
    if !accepted_path(path)
        || [reported, run_folder, expected_digest]
            .into_iter()
            .flatten()
            .count()
            != 1
    {
        return Err("이 시안의 파일을 확인할 수 없어요.".into());
    }
    let root = root
        .canonicalize()
        .map_err(|_| "방울의 폴더를 열 수 없어요.")?;
    if let Some(reported) = reported {
        // Relative tool paths come from the run's working directory; absolute
        // reports must resolve to this exact allowed file, not a shared suffix.
        let path_matches = reported.replace('\\', "/") == path
            || (Path::new(reported).is_absolute()
                && Path::new(reported).canonicalize().ok().as_ref() == Some(&root.join(path)));
        if !path_matches {
            return Err("이 요청에서 만든 시안이 아니에요.".into());
        }
    }
    if let Some(run_folder) = run_folder {
        // Binary emitters may not report per-file writes. Such a receipt can
        // only name the dedicated directory minted for this exact execution.
        if path
            .strip_prefix(PREFIX)
            .and_then(|p| p.split_once('/'))
            .map(|(run, _)| run)
            != Some(run_folder)
        {
            return Err("이 요청에서 만든 시안이 아니에요.".into());
        }
    }
    let pixels =
        crate::preview_bytes(&root, path, MAX_BYTES).map_err(|_| "시안 파일을 읽을 수 없어요.")?;
    if png_extent(&pixels).is_none() {
        return Err("미리 볼 수 있는 PNG 크기가 아니에요.".into());
    }
    let sha256 = Sha256::digest(&pixels)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    if let Some(digest) = expected_digest {
        if digest != sha256 {
            return Err("저장한 뒤 시안 파일이 바뀌었어요.".into());
        }
    }
    Ok(DesignImage {
        sha256,
        // Do not move full images across the app boundary until the user opens
        // this review. On open the saved digest also pins the exact version.
        data: expected_digest.map(|_| {
            format!(
                "data:image/png;base64,{}",
                base64::engine::general_purpose::STANDARD.encode(pixels)
            )
        }),
    })
}

#[tauri::command]
pub fn read_design_image(
    app: tauri::AppHandle,
    project_id: String,
    path: String,
    reported: Option<String>,
    run_folder: Option<String>,
    sha256: Option<String>,
) -> Result<DesignImage, String> {
    let Some(saved) = crate::load_state(app.clone()).ok().flatten() else {
        return Err("저장된 방울을 열 수 없어요.".into());
    };
    let data: serde_json::Value =
        serde_json::from_str(&saved).map_err(|_| "저장된 방울을 열 수 없어요.")?;
    let dir = data["projects"]
        .as_array()
        .and_then(|ps| ps.iter().find(|p| p["id"].as_str() == Some(&project_id)))
        .and_then(|p| p["dir"].as_str())
        .ok_or("연결된 방울을 찾을 수 없어요.")?;
    let root = crate::project_dir(&app, dir).map_err(|_| "방울의 폴더를 열 수 없어요.")?;
    scoped_png(
        &root,
        &path,
        reported.as_deref(),
        run_folder.as_deref(),
        sha256.as_deref(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn png() -> Vec<u8> {
        base64::engine::general_purpose::STANDARD.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZLgAAAAASUVORK5CYII=").unwrap()
    }

    #[test]
    fn comparison_has_one_narrow_path_and_bounds_raster_metadata() {
        for denied in [
            "http://domain/work.png",
            "output/../work.png",
            "output/design-variants/./a.png",
            "output/design-variants/a.svg",
            "output/design-variants/a.png#x",
            "output/design-variants/auth-token.png",
            "output/design-variants/x/a.png",
            "output/design-variants/./.png",
            "output/design-variants/é.png",
        ] {
            assert!(!accepted_path(denied), "{denied}");
        }
        assert!(accepted_path(
            "output/design-variants/office_142b3a02-66e0-486e-9d13-58c77087dcfa/draft-3.png"
        ));
        assert_eq!(png_extent(&png()), Some((1, 1)));
        let mut big = png();
        big[16..20].copy_from_slice(&10_000_u32.to_be_bytes());
        assert_eq!(png_extent(&big), None);
        assert_eq!(png_extent(b"<svg>an actual image it isn't</svg>"), None);
    }

    #[test]
    fn only_the_observed_asset_and_its_exact_saved_bytes_can_be_reviewed() {
        let root = std::env::temp_dir().join(format!("toru-design-{}", std::process::id()));
        let own = root.join("ours");
        let foreign = root.join("theirs");
        let run = "office_142b3a02-66e0-486e-9d13-58c77087dcfa";
        let relative =
            "output/design-variants/office_142b3a02-66e0-486e-9d13-58c77087dcfa/idea.png";
        for dir in [&own, &foreign] {
            let path = dir.join(relative);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(&path, png()).unwrap();
        }
        let seen = own.join(relative).canonicalize().unwrap();
        assert!(scoped_png(
            &own,
            relative,
            Some(foreign.join(relative).to_str().unwrap()),
            None,
            None
        )
        .is_err());
        let valid = scoped_png(&own, relative, seen.to_str(), None, None).unwrap();
        assert!(valid.data.is_none());
        assert!(scoped_png(&own, relative, None, Some("office_other"), None).is_err());
        assert_eq!(
            scoped_png(&own, relative, None, Some(run), None)
                .unwrap()
                .sha256,
            valid.sha256
        );
        let loaded = scoped_png(&own, relative, None, None, Some(&valid.sha256)).unwrap();
        assert!(loaded.data.unwrap().starts_with("data:image/png;base64,"));
        let mut changed = png();
        changed.push(0);
        std::fs::write(own.join(relative), changed).unwrap();
        assert!(scoped_png(&own, relative, None, None, Some(&valid.sha256)).is_err());
        std::fs::remove_dir_all(root).unwrap();
    }
}
