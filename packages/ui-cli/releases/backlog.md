
- [ ] **Select Hotkeys Hints:** Відображення хоткеїв у `Select` сірим текстом на початку або в кінці кожного елемента (`❯ 1 ↑ Move up` або `❯ ↑ Move up > 1`, `> d | CTRL + d`, `> q | ESCAPE | BACKSPACE | DELETE | LEFT`).
- [ ] **Shell Autocomplete (ModelAsApp):** Стандарт динамічного локалізованого автодоповнення для всіх UI-CLI-додатків (`llimo3 str<Tab> e<Tab>`):
  - `__complete <words...>` — динамічний резолв команд, вкладених підкоманд, ключів конфігу та прапорців із локалізованими описами (`i18n`) на льоту;
  - `completion zsh | powershell` (та `bash`) — тонкі обгортки, що делегують у `__complete`;
  - автоматичне встановлення без ручних дій: `site-functions` (через `brew` / `pnpm postinstall` на macOS/Linux) та `Register-ArgumentCompleter` у `$PROFILE` (Windows PowerShell). *(Еталон: `/Users/i/arch/cnai/agents/bin/agents.py`, `completions/_agents`)*
- [x] **ProgressBar Transient/Clear Mode:** Можливість очищати рядок прогрес-бару після завершення (`clear: true` / transient), щоб не залишався рядок `[00:01] [ <=> ] 0 ✔ ...` над інтерактивним меню. *(v3.5.7)*
