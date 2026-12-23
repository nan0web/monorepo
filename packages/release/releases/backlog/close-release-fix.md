# Переніс releases/<version>/*.spec.js

```bash
# mv releases/<version>/*.spec.js -> src/test
rsync -avPR releases/3/4/v3.4.1/task.spec.js src/test/
mv src/test/releases/3/4/v3.4.1/task.spec.js src/test/releases/3/4/v3.4.1/task.test.js
rm releases/3/4/v3.4.1/task.spec.js
```

Після цього зазвичай для всіх імпортів `../../src/` змінити на `../..`
