# Stay with Tauri, on Linux, macOS and Windows

Approved by Noam Sellam, 2027-01-02.

The editor must run on Linux, macOS and Windows, not on Linux alone, and must feel like a desktop app. We stay with Tauri: it runs on all three, uses the system's own web view, and keeps the editor that M1 built and tested for Hebrew and Arabic.

## Considered options

- Electron: one browser engine everywhere, so right-to-left behaviour would mostly be checked once. Rejected because Noam doesn't want the weight and feel of a packaged web app.
- Qt: the strongest native option. Rejected because the editor would have to be rewritten, and right-to-left caret bugs are reported in its text editor.
- Avalonia, Flutter and the Rust toolkits: a rewrite too, and we found no good evidence of mixed-direction editing in them.

## Consequences

- Each system has a different web engine, so caret movement, input methods and screen readers have to be checked on each.
- The app uses native menus, shortcuts and dialogs, opens files from the file manager, and shows no browser menus.
