# FemboyCode

<p align="center">
  <img src="resources/mascot.png" width="190" alt="FemboyCode mascot" />
</p>

<p align="center">
  <b>Розовый ИИ-агент, который живёт на твоём ПК.</b><br/>
  Windows-приложение с автономным агентом и iOS-приложение с чатом.
</p>

<p align="center">
  <a href="https://github.com/Gahaglet/FemboyCode/releases/latest">Скачать</a> ·
  <a href="#провайдеры">Провайдеры</a> ·
  <a href="#сборка">Сборка</a> ·
  <a href="#безопасность">Безопасность</a>
</p>

![FemboyCode welcome](docs/screenshots/welcome.png)

## Что это

FemboyCode — это чат с ИИ и автономный агент для Windows. Агент умеет читать и писать файлы,
запускать PowerShell-команды, искать по проекту и работать с правами администратора.
На iOS доступен только чат: без файлов, команд и доступа к компьютеру.

- **Windows**: Electron + React, тёмная розовая тема, маскот, сохранение чатов, экспорт в Markdown.
- **iOS**: SwiftUI, тот же список провайдеров, Keychain для ключей, чаты в `Documents/chats.json`.
- **Провайдеры**: SmartAPI, OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, OpenCode Zen, Pollinations, Ollama и любой OpenAI-совместимый endpoint.
- **Ключи**: шифруются Windows DPAPI на ПК и хранятся в Keychain на iPhone.
- **Агент**: `run_command`, `read_file`, `write_file`, `list_dir`, `search_files`, `delete_path`, `system_info`.
- **Права администратора**: Windows-сборка запрашивает elevation через манифест `requireAdministrator`.

## Скачать

Готовые файлы лежат в [релизах](https://github.com/Gahaglet/FemboyCode/releases/latest):

| Файл | Платформа | Описание |
| --- | --- | --- |
| `FemboyCode-Setup-1.0.1.exe` | Windows x64 | Установщик (NSIS), создаёт ярлыки |
| `FemboyCode-Portable-1.0.1.exe` | Windows x64 | Портативная версия |
| `FemboyCode-1.0.1-unsigned.ipa` | iOS 17+ | Неподписанный IPA для sideload |

> Сборки не подписаны. Windows SmartScreen может показать предупреждение — это нормально для
> open-source проекта без платного сертификата. IPA нужно подписать самостоятельно через
> AltStore, Sideloadly, TrollStore или Xcode.

## Скриншоты

| Чат | Настройки провайдеров |
| --- | --- |
| ![Чат](docs/screenshots/chat.png) | ![Провайдеры](docs/screenshots/settings-providers.png) |

| Агент | Welcome |
| --- | --- |
| ![Агент](docs/screenshots/settings-agent.png) | ![Welcome](docs/screenshots/welcome.png) |

## Провайдеры

| Провайдер | Ключ | Base URL | Пример модели |
| --- | --- | --- | --- |
| SmartAPI | нужен | `https://api.smartapi.pro/v1` | `claude-opus-5-5` |
| OpenAI | нужен | `https://api.openai.com/v1` | `gpt-6.2-astra` |
| Anthropic Claude | нужен | `https://api.anthropic.com/v1` | `claude-opus-5-5` |
| Google Gemini | нужен | `https://generativelanguage.googleapis.com/v1beta` | `gemini-4-carbon` |
| OpenRouter | нужен | `https://openrouter.ai/api/v1` | `anthropic/claude-opus-5.5` |
| DeepSeek | нужен | `https://api.deepseek.com/v1` | `deepseek-flash` |
| OpenCode Zen | нужен | `https://opencode.ai/zen/v1` | `deepseek-v4.1-flash-free` |
| Pollinations | не нужен | `https://text.pollinations.ai/openai` | `openai-fast` |
| Ollama | не нужен | `http://127.0.0.1:11434/v1` | `qwen3.8` |
| Свой endpoint | по желанию | любой `/v1` | любая модель |

Актуальные пресеты: GPT-6.2 Astra/Sol, Claude Opus/Sonnet/Haiku 5.5, Gemini 4 Carbon/Neon/Hydrogen,
DeepSeek V4.1 Flash / V4 Pro, Grok 4.7, Qwen 4 Max, GLM-5.4 и бесплатные модели OpenCode Zen.

Список моделей подтягивается кнопкой «Загрузить модели» через `/models`. Если провайдер не
поддерживает этот endpoint, модель можно вписать вручную.

## Сборка

### Windows

Нужны Node.js 22+ и Windows 10/11.

```powershell
npm install
npm run dev      # разработка
npm run build    # typecheck + сборка main/preload/renderer
npm run dist     # NSIS + portable в release/
```

Готовые файлы появятся в `release/`:

- `FemboyCode-Setup-1.0.1.exe`
- `FemboyCode-Portable-1.0.1.exe`

### iOS

Нужны macOS, Xcode 16+ и [XcodeGen](https://github.com/yonaskolb/XcodeGen).

```bash
cd ios
xcodegen generate
open FemboyCode.xcodeproj
```

Или запусти workflow **iOS IPA** в GitHub Actions — он соберёт неподписанный IPA на macOS-раннере.

## Как пользоваться агентом

1. Открой **Настройки → Провайдеры**, вставь API-ключ и загрузи модели.
2. Выбери модель и нажми «Сделать активным».
3. В **Настройках → Агент** укажи рабочую папку и включи «Выполнять инструменты автоматически».
4. Пиши задачу в чат. Агент сам вызовет нужные инструменты и покажет карточки с результатами.

Инструменты выполняются на твоём ПК с теми правами, с которыми запущено приложение. Будь
осторожен: агент может удалять файлы и менять систему. Автономный режим можно выключить в
настройках — тогда инструменты не выполняются.

## Безопасность

- API-ключи не попадают в чаты и логи. На Windows они шифруются через Electron `safeStorage`
  (DPAPI), на iOS — через Keychain.
- История чатов хранится локально: `%APPDATA%\FemboyCode\chats.json` на Windows и
  `Documents/chats.json` на iOS.
- Приложение не отправляет данные никуда, кроме выбранного тобой API-провайдера.
- Windows-сборка запускается с правами администратора, потому что агент должен уметь работать
  с защищёнными папками и системными командами. Не запускай её на чужом компьютере.
- Сборки не подписаны. Проверяй SHA-256 из релиза.

## Структура

```
src/main       Electron main: IPC, настройки, чаты, провайдеры, агент
src/preload    мост contextBridge
src/renderer   React UI
src/shared     общие типы и метаданные провайдеров
ios            SwiftUI-приложение и project.yml
build          иконки Windows
resources      маскот и иконка
.github        workflow сборки IPA
```

## Лицензия

MIT. См. [LICENSE](LICENSE) и [NOTICE](NOTICE).
