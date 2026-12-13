---
version: 0.3.0
type: feature
status: done
locale: uk
models:
  - KdfConfigModel
  - BindRuleModel
  - OverlayRuleModel
  - ContainerProfileModel
---

# 🚀 Mission: Генератор автономних bash/sh-скриптів для крипто-контейнерів (`vault compile`)

## 🏁 Overview (Огляд)
Додати до `@nan0web/vault` декларативну модель профілю контейнера та генератор автономних POSIX `sh`-скриптів (`vault compile <profile.yaml> -o <script.sh>`).
Це дозволяє:
- конфігурувати монтування VeraCrypt-контейнерів, `mount --bind` та `OverlayFS` через простий YAML-файл;
- запускати згенерований скрипт у мінімальній Linux ВМ (UTM Debian 13) **без Node.js, `npm` та доступу до інтернету**;
- використовувати нейтральні назви профілів і контейнерів (`work`, `docs`, `cache.img`) без маркерів рівнів.

## 👥 User Stories (Сценарії)
- Як користувач, я хочу описати профіль контейнера в одному `work.yaml`, щоб не редагувати bash-скрипти вручну.
- Як користувач у ізольованій ВМ, я хочу згенерувати один `sh`-скрипт на хості й запускати його (`init`, `mount`, `umount`, `status`) без встановлення Node.js.
- Як користувач, я хочу, щоб ключ із `argon2id` генерувався лише в `/dev/shm` і гарантовано затирався (`shred`) при завершенні або помилці.

## 🏗 Data-Driven Architecture (Моделювання)
1. **`KdfConfigModel`** (`src/models/KdfConfigModel.js`):
   - `type`: `'argon2id'`
   - `iterations`: `4`
   - `memoryPow2`: `18` (256 MB RAM)
   - `parallelism`: `2`
   - `salt`: рядок (нейтральний ідентифікатор)
2. **`BindRuleModel`** (`src/models/BindRuleModel.js`):
   - `from`: відносний шлях усередині `mountPoint` (напр. `arch/diary`)
   - `to`: відносний шлях усередині `hostRoot` (опційно; за замовчуванням дорівнює `from`)
3. **`OverlayRuleModel`** (`src/models/OverlayRuleModel.js`):
   - `lower`: шлях базової теки (напр. `/mnt/host/.gemini`)
   - `merged`: точка злиття (напр. `/home/yaro/.gemini`)
   - `syncExistingOnUmount`: `boolean` (повертати зміни вже існуючих у `lower` файлів при `umount`)
4. **`ContainerProfileModel`** (`src/models/ContainerProfileModel.js`):
   - `name`: нейтральна назва (`work`, `docs`, `archive`)
   - `container`: шлях до `.img` файлу
   - `size`: розмір тому при `init` (`2G`)
   - `mountPoint`: точка розшифрування (`/mnt/work`)
   - `hostRoot`: корінь спільної теки (`/mnt/host`)
   - `kdf`: `KdfConfigModel`
   - `binds`: масив `BindRuleModel`
   - `overlays`: масив `OverlayRuleModel`

## 🎯 Scope (Задачі)
- [x] Реалізувати `KdfConfigModel`, `BindRuleModel`, `OverlayRuleModel`, `ContainerProfileModel` за стандартом Model-as-Schema.
- [x] Реалізувати чистий генератор `generateMountScript(profile)` (POSIX `sh`, `argon2`, `veracrypt`, `mount --bind`, `overlay`, `rsync`, `trap` + `shred`).
- [x] Додати CLI-команду `vault compile <profile.yaml> [-o <out.sh>]` (з опційним деплоєм у ВМ по SSH/stdin без збереження у відкритому `tmp`).
- [x] Додати CLI-команди `vault bundle pack <dir> -o <out.gpg>` та `vault bundle unpack <in.gpg> [-C <dir>]` (обгортка над `tar` + `gpg --symmetric` + авто-відновлення прав `chmod 700/600` для `.gnupg`).
- [x] Покрити контрактними та юніт-тестами.

## ✅ Acceptance Criteria (DoD)
- **Контрактні тести** (`task.spec.js`) написані і успішно проходять (Green).
- **Model-as-Schema**: Жодного використання JS class fields. Лише JSDoc типізація всередині `constructor()` та метадані у `static`.
- **Zero Node.js in VM**: Згенерований скрипт виконується чистим `/bin/sh` без Node.js.
