use base64::Engine;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};

const MAX_FILE_BYTES: usize = 64 * 1024 * 1024;
static SAVE_DIALOG_OPEN: AtomicBool = AtomicBool::new(false);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachmentSaveReceipt {
    status: &'static str,
    name: Option<String>,
    size_bytes: usize,
}

struct DialogGuard;
impl Drop for DialogGuard {
    fn drop(&mut self) {
        SAVE_DIALOG_OPEN.store(false, Ordering::Release);
    }
}

fn validate_name(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.len() > 240
        || name == "."
        || name == ".."
        || name
            .chars()
            .any(|c| c.is_control() || matches!(c, '/' | '\\' | ':'))
    {
        return Err("nome de arquivo inválido".into());
    }
    Ok(())
}

/// Only a user-selected NSSavePanel destination can be written. No path, URL,
/// shell command or bookmark is accepted from the webview.
#[tauri::command]
pub async fn attachment_save_original(
    app: tauri::AppHandle,
    file_name: String,
    base64_data: String,
) -> Result<AttachmentSaveReceipt, String> {
    validate_name(&file_name)?;
    if base64_data.len() > MAX_FILE_BYTES.div_ceil(3) * 4 {
        return Err("arquivo maior que 64 MB; use a versão web".into());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|_| "conteúdo do arquivo inválido".to_string())?;
    if bytes.is_empty() || bytes.len() > MAX_FILE_BYTES {
        return Err("tamanho de arquivo inválido".into());
    }
    if SAVE_DIALOG_OPEN
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("já existe uma janela de salvamento aberta".into());
    }
    let guard = DialogGuard;
    let (send, receive) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let _guard = guard;
        let _ = send.send(save_selected(&file_name, &bytes));
    })
    .map_err(|_| "não foi possível abrir a janela de salvamento".to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        receive
            .recv()
            .map_err(|_| "a janela de salvamento foi encerrada".to_string())?
    })
    .await
    .map_err(|_| "falha ao aguardar o salvamento".to_string())?
}

#[cfg(target_os = "macos")]
fn save_selected(name: &str, bytes: &[u8]) -> Result<AttachmentSaveReceipt, String> {
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSModalResponseCancel, NSModalResponseOK, NSSavePanel};
    use objc2_foundation::{NSData, NSDataWritingOptions, NSString};
    let main = MainThreadMarker::new().ok_or("janela fora da thread principal")?;
    let panel = NSSavePanel::savePanel(main);
    panel.setTitle(Some(&NSString::from_str("salvar original")));
    panel.setNameFieldStringValue(&NSString::from_str(name));
    panel.setCanCreateDirectories(true);
    let result = panel.runModal();
    if result == NSModalResponseCancel {
        return Ok(AttachmentSaveReceipt {
            status: "cancelled",
            name: None,
            size_bytes: 0,
        });
    }
    if result != NSModalResponseOK {
        return Err("não foi possível abrir a janela de salvamento".into());
    }
    let url = panel.URL().ok_or("nenhum destino foi selecionado")?;
    let path = url.path().ok_or("destino local inválido")?.to_string();
    // Cocoa retains the user-selected sandbox extension while writing. Atomic
    // replacement preserves the previous file if the write itself fails.
    NSData::with_bytes(bytes)
        .writeToURL_options_error(&url, NSDataWritingOptions::Atomic)
        .map_err(|_| "não foi possível salvar no destino escolhido".to_string())?;
    let written =
        std::fs::read(&path).map_err(|_| "arquivo salvo, mas a verificação falhou".to_string())?;
    if written != bytes {
        return Err("o arquivo salvo não corresponde ao original".into());
    }
    Ok(AttachmentSaveReceipt {
        status: "saved",
        name: url.lastPathComponent().map(|value| value.to_string()),
        size_bytes: bytes.len(),
    })
}

#[cfg(not(target_os = "macos"))]
fn save_selected(_name: &str, _bytes: &[u8]) -> Result<AttachmentSaveReceipt, String> {
    Err("salvamento nativo ainda não disponível nesta plataforma".into())
}

#[cfg(test)]
mod tests {
    use super::validate_name;
    #[test]
    fn only_basename_reaches_panel() {
        for invalid in [
            "",
            ".",
            "..",
            "../secret",
            "/tmp/test.png",
            "a\\b",
            "a:b",
            "a\0b",
        ] {
            assert!(validate_name(invalid).is_err());
        }
        assert!(validate_name("foto original (1).png").is_ok());
        assert!(validate_name("citação ' e $literal.png").is_ok());
    }
}
