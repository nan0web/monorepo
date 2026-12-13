# Генератор автономних скриптів монтування (`vault compile`)

## Навіщо це
Замість ручного редагування bash-скриптів ви описуєте конфігурацію в простому YAML-файлі (наприклад, `work.yaml`), а `vault compile` генерує один самодостатній `/bin/sh`-скрипт для запуску в Linux ВМ без Node.js та інтернету.

## Приклад конфігу (`work.yaml`)
```yaml
name: work
container: /var/lib/cache/work.img
size: 2G
mountPoint: /mnt/work
hostRoot: /mnt/host

kdf:
  type: argon2id
  iterations: 4
  memoryPow2: 18
  parallelism: 2
  salt: "work-cache-v1"

binds:
  - from: arch/diary
  - from: 7i

overlays:
  - lower: /mnt/host/.gemini
    merged: /home/yaro/.gemini
    syncExistingOnUmount: true
```

## Використання
```sh
# 1. На хості (macOS): згенерувати скрипт
vault compile work.yaml -o work.sh

# 2. У ВМ (Linux): керувати контейнером без Node.js
sudo sh work.sh init
sudo sh work.sh mount
sudo sh work.sh status
sudo sh work.sh umount
```

## Метрики Виконання
- Витрачений час розробки (Годин): 1
- Кількість ітерацій: 2
- Фінальний бал RRS: 324

## Зворотний Зв'язок (Append-Only)
- Реалізовано моделі `KdfConfigModel`, `BindRuleModel`, `OverlayRuleModel`, `ContainerProfileModel`, генератор `generateMountScript`, CLI `compile` / `bundle` та вітрину `index.nan0` / `uk/index.nan0`.
- Покращено структуру згенерованого `sh`-скрипта за зауваженням Архітектора: чітка межа `CONFIGURATION` / `INTERNAL` (`KEY_FILE` після межі), `cmd_mount`/`cmd_umount` перенесено на початок, додано детальні коментарі для `OverlayFS`; у `tour.js` прибрано JSON моделі.
- У `cmd_mount`/`cmd_umount` захардкоджені шляхи замінено на змінні `"$MOUNT_POINT"`, `"$HOST_ROOT"` та `"$NAME"`.
