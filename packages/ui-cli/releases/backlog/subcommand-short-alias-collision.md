---
title: "Subcommand short alias collision in modelFromArgv"
status: backlog
locale: uk
priority: high
---

# Конфлікт коротких прапорців (`alias`) між підкомандами у `modelFromArgv`

## Проблема
У `packages/ui-cli/src/ui/core/modelFromArgv.js` функція `extract(ModelClass)` рекурсивно збирає опції **всіх** підкоманд (`descriptor.options` / `descriptor.type`) у один плоский об'єкт `options` для `node:util` `parseArgs`.

В результаті, якщо дві різні підкоманди мають однаковий однобуквений `alias` (наприклад, `-s` для `scope` в `ListIndexIntent` та `-s` для `short` в `AgentsDocument` у `@nan0web/cnai`), одна команда перехоплює короткий прапорець у іншої.

## Очікувана поведінка
- Спочатку визначати обрану підкоманду (перший позиційний аргумент) або будувати `parseArgs` options із контексту активної підкоманди.
- Короткі прапорці (`-s`, `-f` тощо) однієї підкоманди не повинні перезаписуватися або перехоплюватися опціями інших підкоманд.
