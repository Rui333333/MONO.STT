use serde_json::{json, Value};
use std::{path::Path, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};
use uuid::Uuid;

#[derive(Default)]
pub struct ExportLocation(Mutex<Option<(Uuid, PathBuf)>>);

impl ExportLocation {
    pub fn remember(app: &tauri::AppHandle, path: &Path) -> Result<Value, String> {
        let directory = path.parent().ok_or("无法找到导出目录")?;
        let id = Uuid::new_v4();
        let state = app.state::<Self>();
        *state.0.lock().unwrap_or_else(|error| error.into_inner()) =
            Some((id, directory.to_path_buf()));
        let name = path
            .file_name()
            .unwrap_or(path.as_os_str())
            .to_string_lossy()
            .into_owned();
        Ok(json!({ "id": id, "name": name }))
    }
}

#[tauri::command]
pub fn open_export_folder(location: State<'_, ExportLocation>, id: Uuid) -> Result<(), String> {
    let directory = location
        .0
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .as_ref()
        .filter(|(saved_id, _)| *saved_id == id)
        .map(|(_, directory)| directory.clone())
        .ok_or("无法找到这次导出的文件夹")?;
    crate::platform::open_directory(&directory)
}
