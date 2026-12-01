const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const db = new Database('lab4.db');

// 0. Запуск скрипта миграции init_db.sql (таблицы countries, cities, FOREIGN KEY, индексы)
const initSql = fs.readFileSync(path.join(__dirname, 'init_db.sql'), 'utf8');
db.exec(initSql);
console.log('Миграция init_db.sql выполнена успешно!');

// ============ ЗАПОЛНЕНИЕ ТАБЛИЦ (INSERT) ============
const insertCountry = db.prepare(
    'INSERT INTO countries (name, continent) VALUES (?, ?)'
);
insertCountry.run('Россия', 'Евразия');     // id = 1
insertCountry.run('Казахстан', 'Евразия');  // id = 2
insertCountry.run('Япония', 'Азия');        // id = 3
insertCountry.run('Германия', 'Европа');    // id = 4 (страна без городов)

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
insertCity.run('Атлантида', 500000, null); // город без страны — для наглядности LEFT JOIN

// ============ БАЗОВЫЙ УРОВЕНЬ ============
console.log('\n--- 1. Все города (SELECT *) ---');
console.table(db.prepare('SELECT * FROM cities').all());

console.log('\n--- 2. Города с населением > 2 млн (WHERE) ---');
console.table(db.prepare('SELECT * FROM cities WHERE population > ?').all(2000000));

const updateRes = db.prepare('UPDATE cities SET population = ? WHERE id = ?').run(13500000, 1);
console.log(`\n--- 3. Обновлён город id=1 (изменено: ${updateRes.changes}) ---`);
console.table([db.prepare('SELECT * FROM cities WHERE id = ?').get(1)]);

const deleteRes = db.prepare('DELETE FROM cities WHERE id = ?').run(6);
console.log(`\n--- 4. Удалён город id=6 (удалено: ${deleteRes.changes}) ---`);

// ============ СРЕДНИЙ УРОВЕНЬ ============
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

// ============ ПРОДВИНУТЫЙ УРОВЕНЬ ============

// 13. INNER JOIN — только города, у которых есть страна (Атлантида НЕ попадёт)
console.log('\n--- 13. INNER JOIN (города со странами) ---');
const innerJoin = db.prepare(`
    SELECT cities.id, cities.name AS city, cities.population, countries.name AS country, countries.continent
    FROM cities
    INNER JOIN countries ON cities.country_id = countries.id
`).all();
console.table(innerJoin);

// 14. LEFT JOIN — ВСЕ города, даже если country_id = NULL (Атлантида попадёт с country = null)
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
    // Специально вставляем несуществующий country_id = 999, чтобы сработала ошибка FOREIGN KEY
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