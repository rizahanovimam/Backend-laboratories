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