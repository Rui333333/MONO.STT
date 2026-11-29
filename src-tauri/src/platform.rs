use std::{
    ffi::OsStr,
    path::{Path, PathBuf},
    process::Command,
};

pub fn command(program: impl AsRef<OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command
}

pub fn curl() -> Result<PathBuf, String> {
    #[cfg(windows)]
    return Ok(
        PathBuf::from(std::env::var_os("SystemRoot").ok_or("缺少 SystemRoot")?)
            .join(r"System32\curl.exe"),
    );
    #[cfg(not(windows))]
    return Ok(PathBuf::from("/usr/bin/curl"));
}

pub fn data_root() -> Result<PathBuf, String> {
    #[cfg(target_os = "macos")]
    return Ok(
        PathBuf::from(std::env::var_os("HOME").ok_or("无法找到用户目录")?)
            .join("Library/Application Support/MONO.STT"),
    );
    #[cfg(not(target_os = "macos"))]
    return std::env::current_exe()
        .map_err(|error| error.to_string())?
        .parent()
        .map(std::path::Path::to_path_buf)
        .ok_or_else(|| "找不到应用目录".into());
}

pub fn open_url(url: &str) -> Result<(), String> {
    open_target(OsStr::new(url)).map_err(|error| format!("无法打开链接：{error}"))
}

pub fn open_directory(directory: &Path) -> Result<(), String> {
    if !directory.is_absolute() || !directory.is_dir() {
        return Err("该文件夹不存在或已被移动".into());
    }
    open_target(directory.as_os_str())
}

fn open_target(target: &OsStr) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
        let target: Vec<u16> = target.encode_wide().chain([0]).collect();
        let result = unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                std::ptr::null(),
                target.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                SW_SHOWNORMAL,
            )
        };
        if result as isize <= 32 {
            return Err(format!("系统错误码 {}", result as isize));
        }
    }
    #[cfg(not(windows))]
    {
        let status = command("/usr/bin/open")
            .arg(target)
            .status()
            .map_err(|error| error.to_string())?;
        if !status.success() {
            return Err(format!("系统程序退出，状态 {status}"));
        }
    }
    Ok(())
}
