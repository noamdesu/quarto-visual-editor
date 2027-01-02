# Checked by hand

`npm run test:desktop` drives the real window on Linux, macOS and Windows, but it answers for the system's file dialogs, and its keys don't come from a keyboard. A person checks this on each system before a milestone is done, with one Hebrew and one Arabic document.

1. Open a document with a Hebrew or Arabic name through the system's Open dialog.
2. Type a word with the Hebrew or Arabic keyboard layout on, move the caret through a line that also holds Latin words, and undo everything.
3. Edit one line and save. Only that line has changed in the file.
4. Save As with a new name, then onto a file that is there. The system asks before it replaces that one.
5. Edit, then close the window from its title bar. The app asks about the changes.
6. Open a `.qmd` with a Hebrew or Arabic name from Finder, Explorer or the Linux file manager ("Open With"), once while the app isn't running and once while it is.
7. Right-click in the text and in an empty part of the window. In text there is Cut, Copy, Paste and Select All, and they work. Elsewhere there is nothing.
8. With the Hebrew or Arabic layout on, use New, Save, Undo, Left-to-right (on macOS Terminal wants Cmd+Shift+A too) and Quit from the keyboard, and look through the menus.
9. Press F5 and Ctrl+R (Cmd+R), zoom with Ctrl and + or the wheel (Cmd and +), pinch on a touchpad, and drop a file on the window. Nothing happens. Above all on Windows: the test's keys don't reach WebView2's own shortcuts.
10. On macOS, with unsaved changes in two windows, choose Quit in the Dock, and cancel in the second. Both are still open. Then minimise every window: New Window in the menu still works.
11. Make a paragraph a heading from the list in the toolbar, with the mouse and with the arrow keys, from the menu, and with Ctrl (Cmd)+Alt+1, 2 and 0. Then, with a French or German layout on, type `@` or `}` with AltGr: it is typed, and the style stays. With a screen reader, moving into a heading says its level.
