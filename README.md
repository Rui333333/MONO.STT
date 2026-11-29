# MONO.STT

MONO.STT 是一款 Windows 和 macOS 桌面转录工具。导入音频或视频，即可在本机生成带时间戳的逐字稿。转录结果可以回听、校对和导出，适合整理访谈、课程和会议记录。

## 下载与安装

| 平台 | 计算设备 | 0.2.0 安装包 |
| --- | --- | --- |
| Windows x64 | CPU、兼容的 NVIDIA CUDA | [下载 EXE](https://github.com/Rui333333/MONO.STT/releases/download/v0.2.0/MONO.STT_0.2.0_x64-setup.exe) |
| macOS 14 及以上，Apple Silicon（M 系列） | CPU、Apple Metal | [下载 DMG](https://github.com/Rui333333/MONO.STT/releases/download/v0.2.0/MONO.STT_0.2.0_arm64.dmg) |

- **Windows** 双击 EXE 并按提示安装。可以在「偏好设置 → 通用 → 检查更新」手动检查新版。
- **macOS** 打开 DMG，将 MONO.STT 拖入「应用程序」。当前安装包尚未完成 Apple 公证，首次打开可能会出现系统提示。macOS 在线更新暂未启用。 [Apple 官方说明](https://support.apple.com/zh-cn/102445)

两个安装包都内置转录引擎。首次启动时按引导下载模型或选择已有模型目录，然后用内置普通话音频试转录。其他版本见 [GitHub Releases](https://github.com/Rui333333/MONO.STT/releases)。

## 功能

- **本地转录** 支持 Whisper Large v3 Turbo、Whisper Large v3 和面向中文的 Paraformer INT8（228 MB 极速模型，支持原生字级时间戳与中文同音热词纠错）。支持拖拽、文件/文件夹导入、队列批量处理、单页实时流式预览与断点续传。
- **查找替换与纠错词库** 支持文内查找与批量替换（`Ctrl+F` / `Ctrl+H`）及一键撤销；提供顶部独立的「全局纠错词库」和导入前双栏词语纠正，可按需勾选或自动应用于后续转录。
- **时间轴校对** 点击时间戳或单字跳转回听，右下角悬浮胶囊提供回到顶部、滚动跟随与倍速切换（`1×`–`2×`）；支持逐行编辑以及「已删除段落」恢复。
- **文件导出** 单条记录可导出 TXT、Markdown、SRT 和逐字 JSON。批量导出支持搜索、分页和跨页勾选，可将 TXT、SRT 或两种格式打包进一个 ZIP。
- **飞书云文档** 配置自建应用凭据后，可把转录内容写入飞书，更新或删除已关联的文档。

语音识别和回听在本机运行。下载模型、检查更新或主动发布到飞书时需要网络。删除转录记录会清理应用保存的配套音频，导入原件保留在原位置。

## 数据位置

| 平台 | 转录和设置 | 默认模型目录 |
| --- | --- | --- |
| Windows | 安装目录下的 `data/` | 安装目录下的 `models/` |
| macOS | `~/Library/Application Support/MONO.STT/data/` | `~/Library/Application Support/MONO.STT/models/` |

两个平台都可以在偏好设置中修改模型目录。转录记录保存在 `data/mono.db`，回听音轨保存在 `data/audio/`。

## 从源码构建

先运行 `npm --prefix frontend ci` 安装锁定的依赖。可用 `npm --prefix frontend test` 运行前端测试。Tauri CLI 开发和生产构建会执行对应的 Vite 命令。直接运行 Cargo 测试或构建前，先执行 `npm --prefix frontend run build` 生成前端资源。

### Windows

在 Windows x64 上准备 PowerShell 7、Node.js 20.19+ 或 22、Python、Rust MSVC 工具链、Visual Studio C++ 生成工具和 Windows SDK。从仓库根目录运行：

```powershell
pwsh -File .\build-windows.ps1 -Slim
```

安装包输出到 `src-tauri/target/release/bundle/windows/`。精简包包含本地推理运行环境。使用 GPU 加速时需要可用的 NVIDIA CUDA 运行库。

Windows 发布、代码签名和自动更新配置见 [UPDATES.md](UPDATES.md)。

### macOS

在 GitHub Actions 运行 **Windows and macOS packages**，从同一份代码生成 Windows x64 EXE 和 macOS Apple Silicon DMG。macOS 构建会打包 arm64 转录引擎，并挂载 DMG 运行 CPU 示例转录。试打包和标签发布见 [发布说明](UPDATES.md)。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `frontend/` | 桌面界面的 React 源码、前端构建和测试 |
| `src-tauri/` | Tauri 桌面应用、SQLite 存储和系统集成 |
| `backend/` | Python 转录引擎 |
| `installer/` | Windows 安装器和打包工具 |

## 许可证

MONO.STT 项目代码使用 [MIT License](LICENSE)。第三方依赖、字体和模型权重适用各自的许可证。[拼音字典来源和许可证](backend/PINYIN-LICENSE.txt)。


## 本地模型配置

- **Apple Metal**。在偏好设置中选择 Apple Metal，并在 CTranslate2 模型目录旁创建同名加 `-mlx` 的目录。Turbo 使用 [MLX Turbo 固定版本](https://huggingface.co/mlx-community/whisper-large-v3-turbo/tree/a4aaeec0636e6fef84abdcbe3544cb2bf7e9f6fb) 的 `config.json` 和 `weights.safetensors`。Large v3 使用 [MLX Large v3 固定版本](https://huggingface.co/mlx-community/whisper-large-v3-mlx/tree/49e6aa286ad60c14352c404340ded53710378a11) 的 `config.json` 和 `weights.npz`。Metal 推理和 CPU 推理使用各自的权重格式。导入后会比对文件大小与 SHA-256。
- **逐字播放**。在时间轴点击汉字可跳到对应时间。中文模型词本身覆盖多个汉字时，应用在该词的时间范围内分配字的位置。手工校对后，改动段落使用段落级播放定位。
