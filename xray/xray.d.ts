declare function xray(options?: { language?: 'ru' | 'en' }): Promise<{

    /**
        * Запускает Xray
        * @param configPath - Относительный путь к файлу конфигурации
        * @param portSocks - Socks порт, файл сохраняет порт
        * @param portHttp - http порт, файл сохраняет порт
        * @return Получаем обьект .kill для остановки Xray
    */
    spawn: (configPath: string, portSocks: number, portHttp: number) => Promise<{
        /** Останавливает запущенный Xray */
        kill: () => Promise<void>;
    }>;

    /**
        * Получить массив конфигураций для Xray
        * @param url - Ссылка на получение конфигураций от VPN сервисов
        * @return Получаем обьект конфигураций
    */
    getConfigs: (url: string) => Promise<object>;
}>;

export = xray;