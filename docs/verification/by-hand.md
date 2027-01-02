# Checked by hand

`npm run test:desktop` drives the real window on Linux, macOS and Windows, but it answers for the system's file dialogs, and its keys don't come from a keyboard. A person checks this on each system before a milestone is done, with one Hebrew and one Arabic document:

1. Open a document with a Hebrew or Arabic name through the system's Open dialog.
2. Type a word with the Hebrew or Arabic keyboard layout on, move the caret through a line that also holds Latin words, and undo everything.
3. Edit one line and save. Only that line has changed in the file.
4. Save As with a new name, then onto a file that is there. The system asks before it replaces that one.
5. Edit, then close the window from its title bar. The app asks about the changes.
