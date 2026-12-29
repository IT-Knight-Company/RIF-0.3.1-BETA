const cookie = {
    /** Получить значение по имени 
        * @param {string} name - Имя значения
    */
    get: (name) => {
        const match = document.cookie.match(
            new RegExp('(?:^|; )' + encodeURIComponent(name) + '=([^;]*)')
        );
        return match ? decodeURIComponent(match[1]) : null; // ← декодируем
    },
    /** Изменить или изменить значение по имени
        * @param {string} name - Имя значения
        * @param {string} value - value значения
        * @param {string} days - Сколько дней оно будет держать до удаления
    */
    set: (name, value, days = 30) => {
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; path=/`;
    },
}

export default cookie;