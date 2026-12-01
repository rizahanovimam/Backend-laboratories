# Лабораторная работа №4. Основы SQL. Работа с SQLite

* **Студент:** Ризаханов Имам Заурович
* **Группа:** ПИЖ-б-о-25-2
* **Вариант:** 7 (Сущности: «Города» и «Страны» — Продвинутый уровень)
* **Технология:** Node.js + `better-sqlite3` + SQLite 3

---

## Цель работы
Освоить базовые операции языка SQL, научиться создавать таблицы, наполнять их данными, выполнять выборку, обновление и удаление записей. Понять разницу между SQL-запросами и работой с данными в памяти. Научиться использовать SQLite в качестве локальной СУБД для прототипирования и обучения.

---

## Теоретическое обоснование
**SQL (Structured Query Language)** — язык структурированных запросов для работы с реляционными базами данных. SQL является декларативным языком: разработчик описывает, *какой* результат нужно получить, а СУБД сама определяет оптимальный план выполнения. Команды делятся на категории: DDL (определение схемы — `CREATE`, `DROP`), DML (манипуляция данными — `SELECT`, `INSERT`, `UPDATE`, `DELETE`), DCL (управление доступом) и TCL (управление транзакциями — `BEGIN`, `COMMIT`, `ROLLBACK`).

**SQLite** — встроенная (embedded) реляционная СУБД, которая хранит всю базу (таблицы, индексы, данные) в одном файле (`lab4.db`) и не требует запуска отдельного сервера.

### Основные типы данных SQLite:

| Тип | Описание | Пример |
| :--- | :--- | :--- |
| **INTEGER** | Целое число | `42`, `-7` |
| **REAL** | Число с плавающей точкой | `3.14`, `-0.5` |
| **TEXT** | Строка | `'Москва'` |
| **BLOB** | Бинарные данные | Изображение, файл |
| **NULL** | Отсутствие значения | `NULL` |

* **Связи и целостность:** `PRIMARY KEY` задаёт уникальный идентификатор записи (`AUTOINCREMENT` автоматически увеличивает его), а `FOREIGN KEY` связывает дочернюю таблицу с родительской, обеспечивая ссылочную целостность.
* **Параметризованные запросы:** подстановка значений через плейсхолдеры (`?`) в методе `db.prepare()` защищает приложение от SQL-инъекций.
* **Транзакции и индексы:** транзакции (`BEGIN`, `COMMIT`, `ROLLBACK`) гарантируют атомарность операций по принципу «всё или ничего», а индексы (`CREATE INDEX`) ускоряют поиск и фильтрацию без полного перебора строк.

---

## Практическая часть

### 3.1. Структура проекта и назначение файлов
В директории `lab4-sql-basics/` созданы следующие файлы:
* **`init_db.sql`** — скрипт миграции схемы БД. Включает проверку внешних ключей (`PRAGMA foreign_keys = ON`), пересоздаёт таблицы `countries` и `cities` со связью «один-ко-многим» и создаёт индексы по полям `population` и `country_id`.
* **`db.js`** — основной скрипт на Node.js. Подключается к базе `lab4.db`, считывает и выполняет миграцию из `init_db.sql`, наполняет таблицы начальными данными и последовательно запускает SQL-запросы базового, среднего и продвинутого уровней.
* **`lab4.db`** — файл базы данных SQLite, автоматически создаваемый при запуске скрипта.
* **`package.json` и `package-lock.json`** — конфигурация проекта и фиксация установленной зависимости `better-sqlite3`.
* **`.gitignore`** — исключает из репозитория папку `node_modules/` и бинарные файлы базы данных (`*.db`, `*.sqlite`).

### 3.2. Скрипт инициализации БД `init_db.sql`
```sql
-- Включаем проверку внешних ключей в SQLite
PRAGMA foreign_keys = ON;

-- Очистка старых таблиц (сначала дочернюю cities, потом родительскую countries!)
DROP TABLE IF EXISTS cities;
DROP TABLE IF EXISTS countries;

-- 1. Родительская таблица: Страны
CREATE TABLE countries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    continent TEXT NOT NULL
);

-- 2. Дочерняя таблица: Города (связь один-ко-многим: country_id -> countries.id)
CREATE TABLE cities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    population INTEGER NOT NULL,
    country_id INTEGER,
    FOREIGN KEY (country_id) REFERENCES countries(id)
);

-- 3. Индексы для ускорения поиска и фильтрации
CREATE INDEX idx_cities_population ON cities(population);
CREATE INDEX idx_cities_country_id ON cities(country_id);
```

### 3.3. Основной скрипт `db.js`
```javascript
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const db = new Database('lab4.db');


const initSql = fs.readFileSync(path.join(__dirname, 'init_db.sql'), 'utf8');
db.exec(initSql);
console.log('Миграция init_db.sql выполнена успешно!');


const insertCountry = db.prepare(
    'INSERT INTO countries (name, continent) VALUES (?, ?)'
);
insertCountry.run('Россия', 'Евразия');     // id = 1
insertCountry.run('Казахстан', 'Евразия');  // id = 2
insertCountry.run('Япония', 'Азия');        // id = 3
insertCountry.run('Германия', 'Европа');    // id = 4 

const insertCity = db.prepare(
    'INSERT INTO cities (name, population, country_id) VALUES (?, ?, ?)'
);
insertCity.run('Москва', 13000000, 1);
insertCity.run('Санкт-Петербург', 5600000, 1);
insertCity.run('Новосибирск', 1600000, 1);
insertCity.run('Екатеринбург', 1500000, 1);
insertCity.run('Алматы', 2000000, 2);
insertCity.run('Астана', 1350000, 2);
insertCity.run('Токио', 14000000, 3);
insertCity.run('Атлантида', 500000, null); // город без страны


console.log('\n--- 1. Все города (SELECT *) ---');
console.table(db.prepare('SELECT * FROM cities').all());

console.log('\n--- 2. Города с населением > 2 млн (WHERE) ---');
console.table(db.prepare('SELECT * FROM cities WHERE population > ?').all(2000000));

const updateRes = db.prepare('UPDATE cities SET population = ? WHERE id = ?').run(13500000, 1);
console.log(`\n--- 3. Обновлён город id=1 (изменено: ${updateRes.changes}) ---`);
console.table([db.prepare('SELECT * FROM cities WHERE id = ?').get(1)]);

const deleteRes = db.prepare('DELETE FROM cities WHERE id = ?').run(6);
console.log(`\n--- 4. Удалён город id=6 (удалено: ${deleteRes.changes}) ---`);


console.log('\n--- 5. Сортировка по названию (ORDER BY name ASC) ---');
console.table(db.prepare('SELECT * FROM cities ORDER BY name ASC').all());

console.log('\n--- 6. Сортировка по населению (ORDER BY population DESC) ---');
console.table(db.prepare('SELECT * FROM cities ORDER BY population DESC').all());

console.log('\n--- 7. Пагинация: страница 1 (LIMIT 3 OFFSET 0) ---');
console.table(db.prepare('SELECT * FROM cities ORDER BY id ASC LIMIT ? OFFSET ?').all(3, 0));

console.log('\n--- 8. Пагинация: страница 2 (LIMIT 3 OFFSET 3) ---');
console.table(db.prepare('SELECT * FROM cities ORDER BY id ASC LIMIT ? OFFSET ?').all(3, 3));

console.log('\n--- 9. Поиск по подстроке "бург" (LIKE) ---');
console.table(db.prepare('SELECT * FROM cities WHERE name LIKE ?').all('%бург%'));

console.log('\n--- 10. Население от 1.5 млн до 6 млн (BETWEEN) ---');
console.table(
    db.prepare('SELECT * FROM cities WHERE population BETWEEN ? AND ?').all(1500000, 6000000)
);

console.log('\n--- 11. Города стран с country_id IN (1, 2) ---');
console.table(db.prepare('SELECT * FROM cities WHERE country_id IN (?, ?)').all(1, 2));

console.log('\n--- 12. Агрегатные функции (COUNT, SUM, AVG, MIN, MAX) ---');
const stats = db.prepare(`
    SELECT
        COUNT(*) AS total_cities,
        SUM(population) AS total_population,
        ROUND(AVG(population)) AS avg_population,
        MIN(population) AS min_population,
        MAX(population) AS max_population
    FROM cities
`).get();
console.table([stats]);

console.log('\n--- 12.1. Группировка по странам (GROUP BY) ---');
const groupedByCountry = db.prepare(`
    SELECT
        countries.name AS country,
        COUNT(cities.id) AS cities_count,
        SUM(cities.population) AS total_population
    FROM cities
    INNER JOIN countries ON cities.country_id = countries.id
    GROUP BY countries.name
`).all();
console.table(groupedByCountry);


// 13. INNER JOIN — только города, у которых есть страна (Атлантида НЕ попадёт)
console.log('\n--- 13. INNER JOIN (города со странами) ---');
const innerJoin = db.prepare(`
    SELECT cities.id, cities.name AS city, cities.population, countries.name AS country, countries.continent
    FROM cities
    INNER JOIN countries ON cities.country_id = countries.id
`).all();
console.table(innerJoin);

// 14. LEFT JOIN — ВСЕ города, даже если country_id = NULL
console.log('\n--- 14. LEFT JOIN (все города, включая без страны) ---');
const leftJoin = db.prepare(`
    SELECT cities.id, cities.name AS city, cities.population, countries.name AS country
    FROM cities
    LEFT JOIN countries ON cities.country_id = countries.id
`).all();
console.table(leftJoin);

// 15. GROUP BY + HAVING — страны, у которых больше 1 города
console.log('\n--- 15. GROUP BY + HAVING (страны с > 1 городом) ---');
const groupedHaving = db.prepare(`
    SELECT
        countries.name AS country,
        COUNT(cities.id) AS cities_count,
        SUM(cities.population) AS total_population
    FROM cities
    INNER JOIN countries ON cities.country_id = countries.id
    GROUP BY countries.name
    HAVING COUNT(cities.id) > 1
`).all();
console.table(groupedHaving);

// 16. Подзапрос (SELECT внутри SELECT) — города с населением выше среднего
console.log('\n--- 16. Подзапрос (население выше среднего) ---');
const aboveAvg = db.prepare(`
    SELECT name, population
    FROM cities
    WHERE population > (SELECT AVG(population) FROM cities)
`).all();
console.table(aboveAvg);

// 17. Транзакции (BEGIN, COMMIT, ROLLBACK)
console.log('\n--- 17. Транзакция с COMMIT (успешное добавление Казани) ---');
db.exec('BEGIN');
try {
    insertCity.run('Казань', 1300000, 1);
    db.exec('COMMIT');
    console.log('COMMIT: Казань сохранена в БД');
} catch (err) {
    db.exec('ROLLBACK');
    console.log('ROLLBACK:', err.message);
}

console.log('\n--- 18. Транзакция с ROLLBACK (ошибка FOREIGN KEY — откат всех изменений) ---');
db.exec('BEGIN');
try {
    insertCity.run('ВременныйГород', 100000, 1);
    // Специально вставляем несуществующий country_id = 999
    insertCity.run('ОшибкаГород', 50000, 999);
    db.exec('COMMIT');
} catch (err) {
    db.exec('ROLLBACK');
    console.log('ROLLBACK сработал! Ошибка:', err.message);
}

// Проверяем: Казань есть, а ВременныйГород откатился и его нет
const checkTx = db.prepare("SELECT * FROM cities WHERE name IN ('Казань', 'ВременныйГород')").all();
console.table(checkTx);

// 19. Проверка работы индекса через EXPLAIN QUERY PLAN
console.log('\n--- 19. Проверка индекса (EXPLAIN QUERY PLAN) ---');
const plan = db.prepare('EXPLAIN QUERY PLAN SELECT * FROM cities WHERE population > 2000000').all();
console.table(plan);

db.close();
```

### 3.4. Краткое объяснение ключевых фрагментов кода

1. **Инициализация схемы и наполнение данными:**
   При запуске `db.js` считывает файл `init_db.sql` через `fs.readFileSync()` и применяет его командой `db.exec()`. Благодаря `DROP TABLE IF EXISTS` в начале SQL-скрипта таблицы пересоздаются при каждом запуске без дублирования данных. Далее через подготовленные выражения `db.prepare()` добавляются 4 страны и 8 городов (включая город без привязки к стране — `country_id = null`).

2. **Базовые CRUD-операции:**
   * `SELECT *` и фильтрация через `WHERE population > ?` выводят выборку из таблицы `cities`.
   * `UPDATE` изменяет население Москвы (`id = 1`), а `DELETE` удаляет Астану (`id = 6`). Для выполнения запросов с изменением данных используется метод `.run()`, для получения одной строки — `.get()`, для массива строк — `.all()`.

3. **Сортировка, пагинация и фильтрация (средний уровень):**
   * Сортировка реализована через `ORDER BY` по возрастанию (`ASC`) и убыванию (`DESC`).
   * Постраничный вывод организован с помощью связки `LIMIT 3 OFFSET 0` (1-я страница) и `LIMIT 3 OFFSET 3` (2-я страница).
   * Поиск и диапазоны реализованы операторами `LIKE '%бург%'`, `BETWEEN` и `IN`.
   * Агрегатные функции (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) рассчитывают общую статистику по городам, а `GROUP BY` группирует количество городов и суммарное население по странам.

4. **Объединения, подзапросы, транзакции и индексы (продвинутый уровень):**
   * `INNER JOIN` выводит только города, у которых заполнена связь со страной (запись «Атлантида» исключается), тогда как `LEFT JOIN` сохраняет все записи из таблицы `cities`.
   * `GROUP BY` с условием `HAVING COUNT(cities.id) > 1` оставляет в выборке только страны, в которых более одного города.
   * Подзапрос `(SELECT AVG(population) FROM cities)` внутри блока `WHERE` отбирает города с населением выше среднего по всей таблице.
   * В блоках транзакций (`BEGIN ... COMMIT / ROLLBACK`) проверяется целостность данных: добавление Казани успешно фиксируется (`COMMIT`), а попытка вставить запись с несуществующим `country_id = 999` вызывает ошибку внешнего ключа и откатывает всю транзакцию целиком (`ROLLBACK`), отменяя и предыдущую вставку «ВременногоГорода».
   * Запрос `EXPLAIN QUERY PLAN` подтверждает, что при поиске по населению SQLite использует созданный индекс `idx_cities_population`.

### 3.5. Скриншоты выполнения запросов

<img src="screenshots/2026-12-01_22-19-23.png" width="500" alt="Скриншот: Базовый уровень">

##### Рис. 1 — Выполнение миграции init_db.sql и базовых CRUD-запросов (SELECT, WHERE, UPDATE, DELETE)

<img src="screenshots/2026-12-01_22-20-04.png" width="500" alt="Скриншот: Средний уровень">

##### Рис. 2 — Выборка с сортировкой (ORDER BY), пагинацией (LIMIT/OFFSET), фильтрацией (LIKE, BETWEEN, IN), агрегацией и группировкой (GROUP BY)

<img src="screenshots/2026-12-01_22-21-20.png" width="500" alt="Скриншот: Продвинутый уровень">

##### Рис. 3 — Выполнение INNER JOIN, LEFT JOIN, HAVING, подзапроса, транзакций (COMMIT / ROLLBACK) и проверки индекса (EXPLAIN QUERY PLAN)

---

## Итог

В ходе лабораторной работы №4 были изучены основы языка SQL и практическая работа с встраиваемой СУБД SQLite в среде Node.js с помощью библиотеки `better-sqlite3`.

**Реализованы:**
* **Базовый уровень:** Проектирование таблицы, наполнение данными (`INSERT`), выборка (`SELECT`, `WHERE`), обновление (`UPDATE`) и удаление (`DELETE`) записей.
* **Средний уровень:** Сортировка (`ORDER BY`), пагинация (`LIMIT`/`OFFSET`), поиск по шаблону (`LIKE`), фильтрация по диапазону (`BETWEEN`) и списку (`IN`), агрегатные функции и группировка (`GROUP BY`).
* **Продвинутый уровень:** Отдельный скрипт миграции (`init_db.sql`), связь «один-ко-многим» (`FOREIGN KEY`), объединения `INNER JOIN` и `LEFT JOIN`, фильтрация групп (`HAVING`), вложенные подзапросы, управление транзакциями (`BEGIN`, `COMMIT`, `ROLLBACK`) и проверка работы индексов (`EXPLAIN QUERY PLAN`).

---

## Контрольные вопросы

1. **Что такое SQL? Для чего он используется?**
   SQL (Structured Query Language) — декларативный язык структурированных запросов, используемый для создания схем, выборки, добавления, обновления и удаления данных в реляционных базах данных.
2. **Что такое SQLite? Чем он отличается от PostgreSQL/MySQL?**
   SQLite — встраиваемая реляционная СУБД, хранящая всю базу в одном локальном файле. В отличие от клиент-серверных СУБД (PostgreSQL, MySQL), SQLite не требует установки отдельного сервера, настройки сетевых портов и пользователей, но не рассчитан на высокую нагрузку с конкурентной записью.
3. **Чем отличается `WHERE` от `HAVING`?**
   `WHERE` фильтрует отдельные строки таблицы *до* группировки и не может содержать агрегатные функции. `HAVING` фильтрует уже сформированные группы *после* выполнения `GROUP BY` с использованием агрегатных функций.
4. **Что такое `FOREIGN KEY`? Зачем нужен?**
   `FOREIGN KEY` (внешний ключ) — ограничение, связывающее поле дочерней таблицы с первичным ключом (`PRIMARY KEY`) родительской. Оно обеспечивает ссылочную целостность и не позволяет привязать запись к несуществующему идентификатору.
5. **Чем отличается `INNER JOIN` от `LEFT JOIN`?**
   `INNER JOIN` возвращает только те записи, для которых нашлось совпадение в обеих таблицах. `LEFT JOIN` возвращает все записи из левой (первой) таблицы и совпавшие из правой, подставляя `NULL` при отсутствии пары.
6. **Что такое подзапрос? Приведите пример.**
   Подзапрос — это запрос `SELECT`, вложенный внутрь другого SQL-запроса (например, в блок `WHERE`). Пример: `SELECT name FROM cities WHERE population > (SELECT AVG(population) FROM cities);`.
7. **Что такое транзакция? Что делают `BEGIN`, `COMMIT`, `ROLLBACK`?**
   Транзакция — группа операций с БД, выполняемая как единое неделимое целое. `BEGIN` начинает транзакцию, `COMMIT` сохраняет все выполненные изменения в БД, а `ROLLBACK` отменяет их при возникновении ошибки.
8. **Что такое индекс? Зачем нужен? Как создать?**
   Индекс — структура данных (B-дерево), ускоряющая поиск и фильтрацию по столбцу без полного перебора строк таблицы. Создаётся командой `CREATE INDEX idx_name ON table(column);`.
9. **Как избежать SQL-инъекций? Что такое параметризованные запросы?**
   Для защиты от SQL-инъекций нельзя подставлять пользовательский ввод в строку запроса через конкатенацию. Используются параметризованные запросы (`db.prepare()` с плейсхолдерами `?`), где СУБД обрабатывает переданные аргументы строго как данные, а не как исполняемый SQL-код.
10. **Что такое `EXPLAIN`? Как использовать для анализа запросов?**
    В SQLite команда `EXPLAIN QUERY PLAN` выводит стратегию выполнения запроса оптимизатором, позволяя проверить, используется ли созданный индекс (`USING INDEX`) или выполняется полный перебор таблицы (`SCAN`).