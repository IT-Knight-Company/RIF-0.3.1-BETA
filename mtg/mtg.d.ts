declare function mtg(options?: { language?: 'ru' | 'en' }): Promise<{

    /** Запустить mtg */
    spawn: (options: { 
        /** Секрет в формате ee + 16 байт hex + hex-домен (FakeTLS) */
        secret: string,
        /** Хост mtg */
        mtgHost: string,
        /** Порт mtg */
        mtgPort: Number,
        /** Порт socks5 тунелирования */
        socks5Port: Number,
        /** Хост socks5 тунелирования */
        socks5Host: string,
    }) => Promise<{
        /** Останавливает запущенный Xray */
        kill: () => Promise<void>;
    }>;

    /**
        * Получить сгенерированный секрет
        * @param domain - Домен
        * @return Получаем секрет
    */
    generateSecret: (domain: string) => string;

}>;

export = mtg;