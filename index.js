/** Параметры разработчика */
const params = require('./params');

/** Библиотеки которые используются в проекте */
const lib = {
    fs: require('fs'),
    net: require('net'),
    os: require('os'),
    'public-ip': require('public-ip'),
};
// Вернуть значение после его озучивания;
console.logReturnLast = (...args) => {console.log(...args); return args.at(-1);};

// Узнать существует ли дериктория, файл
lib.fs.promises.exists = async (path) => {
    try {
    await lib.fs.promises.stat(path);
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') return false;
        throw err; // другие ошибки (например, EACCES) пробрасываем
    }
}
/** Сборщик внешних функций */
const utils = {
    /** Получить время по МСК в формате 00.00.00-00:00:00 
        * @returns {string}
    */
    mskTime: () => {
        const parts = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Europe/Moscow',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        }).formatToParts(new Date());

        const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
        return `${map.day}.${map.month}.${map.year}-${map.hour}:${map.minute}:${map.second}`;
    },

    /** Генерирует код из случайных цифр и строчных английских букв
        * @param {number} length - Длина кода
        * @returns {string}
    */
    generateCode: (length) => {
        if (!Number.isInteger(length) || length <= 0) {
            throw new Error('Длина должна быть положительным целым числом');
        }

        const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
        let code = '';

        for (let i = 0; i < length; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }

        return code;
    },

    /** Превращает текст в id и переводит в base64
        * @param {string} text - Текст который нужно превратить
        * @param {boolean} decode - True если нужно декодировать текст
        * @returns {string}
    */
    textToId: (text, decode) => decode ? Buffer.from(text, "base64").toString("utf8") : Buffer.from(text, "utf8").toString("base64"),
    
    /** Узнать доступен ли порт 
        * @param {number} port - Порт который нужно проверить
        * @param {string} host - Хост где проверять (не вводить)
    */
    isPortFree: async (port, host = '0.0.0.0') => {
        return await new Promise((resolve) => {
            const server = lib.net.createServer();

            server.once('error', (err) => {
                // EADDRINUSE — порт занят; остальные ошибки (например, EACCES) тоже считаем недоступным
                resolve(false);
            });

            server.once('listening', () => {
                server.close(() => resolve(true));
            });

            server.listen(port, host);
        });
    },
    /** Функция кодирования и декодирования текста 
        * @type {{ encode: (text: string) => string, decode: (text: string) => string }}
    */
    encoder: require('./encoder'),
}

// Приведствие
console.log(`\x1b[33m[${utils.mskTime()}]\x1b[32m Запуск RIF v0.3.1-BETA\x1b[0m`);

const paths = {
    /** Публичные параметры */
    paramsPublic: `${__dirname}/paramsPublic.json`,
    /** Путь к конфигу который запускает xray (он один) */
    xrayConfig: `${__dirname}/xrayConfig.json`
};

const DATA = { 
    /** Публичные параметры
        * @typedef {{id: string, name: string}} Configs
        * @typedef {{id: string, url: string, name: string, configs: Configs[]}} ConfigItem
        * @typedef {{
        *   dataConfigs: ConfigItem[],
        *   xraySocksPort: number,
        *   xrayHttpPort: number,
        *   mtprotoPort: number,
        *   mtprotoSecret: string,
        *   currentConfig: string[]
        * }} ParamsPublic
        * @type {ParamsPublic}
    */
    paramsPublic: {
        "dataConfigs": [],
        "xraySocksPort": 20011,
        "xrayHttpPort": 20012,
        "mtprotoPort": 20013,
        "mtprotoSecret": "eebc5426e0ca878810a141309e28eba78a7777772e676f6f676c652e636f6d",
        "currentConfig": [],
        // Если файл есть то заменяем данные на те которые в файле
        ...(lib.fs.existsSync(paths.paramsPublic) ? JSON.parse(lib.fs.readFileSync(paths.paramsPublic, 'utf8')) : {}),
    },
    /** Сохранить публичный текст */
    saveParamsPublic: async () => await lib.fs.promises.writeFile(paths.paramsPublic, JSON.stringify(DATA.paramsPublic, null, 4), 'utf8'),
    /** Тут будут сохраняться xray конфиги по надобности (пустой пока не понадобяться) */
    xrayConfigs: {},
};

// Путь к public сайту
const pathPublic = `${__dirname}/public`;

(async () => {

    // Xray
    const xray = await (require('./xray/xray'))({'language': 'ru'});
    // MTG
    const mtg = params.mtproto ? await (require('./mtg/mtg'))({'language': 'ru'}) : false;

    // Мои айпишники
    const myIp = {
        local: (() => {
            const interfaces = lib.os.networkInterfaces();
            
            for (const name of Object.keys(interfaces)) {
                for (const iface of interfaces[name]) {
                    if (iface.family === 'IPv4' && !iface.internal) {
                        if(Number((iface.address).split('.')[2]) < 100) {
                            return iface.address
                        }
                    }
                }
            }
            return '127.0.0.1';
        })(),
        public: await lib['public-ip'].publicIpv4(),
    }

    // Показываем айпишники
    console.log(`\n\x1b[36mIP: Локальный \x1b[33m[ ${myIp.local} ]\x1b[36m, Публичный \x1b[33m[ ${myIp.public} ]\x1b[0m`);
    
    /** Все процессы */
    const process = { mtg: undefined, xray: undefined, time: undefined }

    const API = {
        /** Добавить url 
            * @param {string} url - Ссылка на конфиг
            * @param {string} name - Имя конфига для сохранения
        */
        addUrl: async (url, name) => {

            // Если данные не введены
            if(url.trim() == '') return console.logReturnLast(utils.mskTime(), {
                error: 'ERROR: url не был введен'
            }); else if(name.trim() == '') return console.logReturnLast(utils.mskTime(), {
                error: 'ERROR: name не был введен'
            });

            // Получить список конфигов по url
            let xrayConfigs;
            try {
                xrayConfigs = await xray.getConfigs(url);
            } catch (error) {
                return console.logReturnLast(utils.mskTime(), {
                    error: 'ERROR: Данный URL написан неправильно'
                });
            }

            // Проверить что конфиги сущесвутют
            if(xrayConfigs.statusCode) return console.logReturnLast(utils.mskTime(), {
                error: 'ERROR: Данный URL не рабочий'
            }); else if (xrayConfigs.length == 0) return console.logReturnLast(utils.mskTime(), {
                error: 'ERROR: Данный URL не имеет конфигов, либо ошибка в getConfigs.js'
            });

            // Проверить что такоего url нету
            if (DATA.paramsPublic.dataConfigs.some(dpc => dpc.url === url)) return console.logReturnLast(utils.mskTime(), { error: 'ERROR: Такой url уже существует' });

            // Получаем ничейчный id
            let id; 
            do {
                id = utils.generateCode(5);
            } while (DATA.paramsPublic.dataConfigs.some(c => c.id === id));

            // Сохраняем данные
            DATA.paramsPublic.dataConfigs.push({id, url, name});
            DATA.xrayConfigs[id] = xrayConfigs;
            
            // Сохраняем в файл
            await DATA.saveParamsPublic();

            return id;

        },
        /** Обновить конфиги ссылки
            * @param {string} idUrl - id url
        */
        updateConfigs: async (idUrl) => {
            
            // Получаю данные url по id
            const dataConfigs = DATA.paramsPublic.dataConfigs.find(dc => dc.id == idUrl);
            
            // Проверяю что данные по url существовали
            if(!dataConfigs) return console.logReturnLast(utils.mskTime(), {error: 'ERROR: URL по idUrl не существует'});

            // Обновляем конфиги
            DATA.xrayConfigs[dataConfigs.id] = await xray.getConfigs(dataConfigs.url);

            return true;

        },
        /** Удалить url 
            * @param {string} idUrl - id ссылки
        */
        deleteUrl: async (idUrl) => {
            DATA.paramsPublic.dataConfigs = DATA.paramsPublic.dataConfigs.filter(
                item => item.id !== idUrl
            );
            if(DATA.paramsPublic.dataConfigs.length == 0) DATA.paramsPublic.currentConfig = [];
            await DATA.saveParamsPublic();
            return true;
        },
        /** Получить все данные */
        getData: async () => {

            // Получить публичные данные
            const paramsPublic = JSON.parse(JSON.stringify(DATA.paramsPublic));

            // Убираем mtproto если его нету
            if(!params.mtproto) {delete paramsPublic.mtprotoPort; delete paramsPublic.mtprotoSecret};
            
            // Получаем id из конфигов
            for(pc of paramsPublic.dataConfigs) {

                // Если конфига нету то создаем его и заводим за щеку
                if(!DATA.xrayConfigs[pc.id]) DATA.xrayConfigs[pc.id] = await xray.getConfigs(pc.url);

                // Звлекаем название и даем id
                pc.configs = DATA.xrayConfigs[pc.id].map(config => ({id: utils.textToId(config.remarks), name: config.remarks}));

            };

            return {
                ...paramsPublic,
                localIp: myIp.local,
                publicIp: myIp.public,
                time: process.time,
            }

        },
        /** Изменить порт XraySocksPort 
            * @param {number} port - На какой порт поменять 
        */
        setXraySocksPort: async (port) => {

            // Проверить порт
            if(1024 > port || port > 49151) return console.logReturnLast(utils.mskTime(), {error: 'ERROR: Неправильный socks порт для xray'});

            // Меняем порт
            DATA.paramsPublic.xraySocksPort = port;
            await DATA.saveParamsPublic();
            return true;
        },
        /** Изменить порт XrayHttpPort 
            * @param {number} port - На какой порт поменять 
        */
        setXrayHttpPort: async (port) => {

            // Проверить порт
            if(1024 > port || port > 49151) return console.logReturnLast(utils.mskTime(), {error: 'ERROR: Неправильный http порт для xray'});

            // Меняем порт
            DATA.paramsPublic.xrayHttpPort = port;
            await DATA.saveParamsPublic();
            return true;
        },
        /** Изменить порт mtprotoPort 
            * @param {number} port - На какой порт поменять 
        */
        setMtprotoPort: async (port) => {

            // Проверить порт
            if(1024 > port || port > 49151) return console.logReturnLast(utils.mskTime(), {error: 'ERROR: Неправильный http порт для xray'});

            // Меняем порт
            DATA.paramsPublic.mtprotoPort = port;
            await DATA.saveParamsPublic();
            return true;
        },
        /** Сгенерировать порт
            * @param {object} isPort - Массив портов которые точно не должны быть
        */
        generatePort: async (isPort = []) => {
            let portNum = 1024;
            while(true) if( ! ( isPort.includes(portNum) ) && await utils.isPortFree(portNum)) {return portNum;} else portNum++;
        },
        /** Cгенгерировать секрет для mtg */
        generateMtprotoSecret: async () => await mtg.generateSecret(),
        /** Изменить secret mtprotoSecret 
            * @param {string} secret - На какой порт поменять 
        */
        setMtprotoSecret: async (secret) => {
            // Меняем порт
            DATA.paramsPublic.mtprotoSecret = secret;
            await DATA.saveParamsPublic();

            return true;
        }, 
        /** Изменить currentConfig 
            * @param {string} idUrl - id url
            * @param {string} idConfig - id config
        */
        setCurrentConfig: async (idUrl, idConfig) => {

            // Проверяем существует ли xray config по idUrl idConfig
            const xrayConfig = await API.getXrayConfig(idUrl, idConfig);

            // Если не существует то отдаем
            if(typeof xrayConfig == 'string') return console.logReturnLast(utils.mskTime(), {error: xrayConfig});
            
            // Сохраняем
            DATA.paramsPublic.currentConfig = [idUrl, idConfig]; 
            
            await DATA.saveParamsPublic();

            return true;

        },
        /** Получить время если оно есть, тагже с помощью этого можно проверять запущен ли процесс */
        getProcessTime: async () => {return process.time ? process.time : false},
        /** Получить конфиг xray
            * @param {string} idUrl - id url
            * @param {string} idConfig - id config
        */
        getXrayConfig: async (idUrl, idConfig) => {
            // Получить данные по url
            const dataConfigs = DATA.paramsPublic.dataConfigs.find(dc => dc.id == idUrl);
            
            // Проверяю что данные по url существовали
            if(!dataConfigs) return 'ERROR: URL по idUrl не существует';

            // Тагже проверяю что бы когфиги существовали длч xray, если нет создаем
            if(!DATA.xrayConfigs[dataConfigs.id]) DATA.xrayConfigs[dataConfigs.id] = await xray.getConfigs(dataConfigs.url);

            // Превращяем из idConfig в настоящее название конфига .remarks
            const remarks = utils.textToId(idConfig, true);

            // Получить данные по url
            const xrayConfig = (DATA.xrayConfigs[dataConfigs.id]).find(config => config.remarks == remarks);

            // Проверяем что бы такое название было
            if(!xrayConfig) return 'ERROR: config по idConfig не существует';

            return xrayConfig;

        },
        /** Запустить процессы */
        startProcess: async () => {

            const paramsPublic = DATA.paramsPublic;

            // Проверка на добавьте
            if(paramsPublic.dataConfigs.length == 0) return {error: 'Добавьте конфигурации'};
            if(paramsPublic.currentConfig.length !== 2) return {error: 'Выберете конфигурацию'};
            if(!paramsPublic.xraySocksPort || !paramsPublic.xrayHttpPort) return {error: 'Добавьте порты для  Xray'};
            if(params.mtproto) if(!paramsPublic.mtprotoPort) return {error: 'Добавьте порт для mtproto'};
            if(params.mtproto) if(!paramsPublic.mtprotoSecret) return {error: 'Добавьте secret для mtproto'};

            // Проверить что бы порты не повторялись
            const portsMass = [paramsPublic.xraySocksPort, paramsPublic.xrayHttpPort, ...(params.mtproto ? [paramsPublic.mtprotoPort] : [])];
            if((new Set(portsMass).size !== portsMass.length)) return {error: 'Порты повторяются'};

            // Получаем конфиг
            const xrayConfig = await API.getXrayConfig(...DATA.paramsPublic.currentConfig);
            
            // Если не существует то выводим ошибку
            if(typeof xrayConfig == 'string') return console.logReturnLast(utils.mskTime(), {error: xrayConfig});

            // Проверка доступности портов
            if(!await utils.isPortFree(DATA.paramsPublic.xraySocksPort)) {
                return console.logReturnLast(utils.mskTime(), {error: `Порт ${DATA.paramsPublic.xraySocksPort} для xray socks занят другим процессом`});
            } else if(!await utils.isPortFree(DATA.paramsPublic.xrayHttpPort)) {
                return console.logReturnLast(utils.mskTime(), {error: `Порт ${DATA.paramsPublic.xrayHttpPort} для xray http занят другим процессом`});
            } else if(params.mtproto) if(!await utils.isPortFree(DATA.paramsPublic.mtprotoPort)) {
                return console.logReturnLast(utils.mskTime(), {error: `Порт ${DATA.paramsPublic.xrayHttpPort} для MTG занят другим процессом`});
            }
            
            // Останавливаем текущее
            if(process.xray) { await process.xray.kill(); process.xray = undefined };
            if(process.mtg) { await process.mtg.kill(); process.mtg = undefined; }

            // Создаем конфиг файл
            await lib.fs.promises.writeFile(paths.xrayConfig, JSON.stringify(xrayConfig, null, 4), 'utf8');

            // Создаем xray
            process.xray = await xray.spawn(paths.xrayConfig, DATA.paramsPublic.xraySocksPort, DATA.paramsPublic.xrayHttpPort);
            
            // Создаем mtproto
            if(mtg) process.mtg = await mtg.spawn({
                secret: DATA.paramsPublic.mtprotoSecret,
                mtgPort: DATA.paramsPublic.mtprotoPort,
                socks5Port: DATA.paramsPublic.xraySocksPort,
                mtgHost: '0.0.0.0',
                socks5Host: '127.0.0.1'
            });

            process.time = Date.now();

            return process.time;

        },
        /** Остановить процессы */
        stopProcess: async () => {
            // Останавливаем текущее
            if(process.xray) { await process.xray.kill(); process.xray = undefined };
            if(process.mtg) { await process.mtg.kill(); process.mtg = undefined; }
            process.time = false;
            return true;
        },
    };

    // Есть есть автостарт
    if(params.autoStart) {
        const startProcess = await API.startProcess();
        console.log(`\n\x1b[36m${typeof startProcess == 'number' ? `AutoStart успешно запущен` : `AutoStart НЕ запустился, причина: \x1b[33m${startProcess.error}`}\x1b[0m`);
    }

    // Открываем сайт и соединение
    (async (fun) => {
        await new Promise(r => {
            const express = require('express');
            const app = express();

            // Раздаём файлы из папки "public"
            app.use(express.static(pathPublic));

            app.get('/*splat', fun);

            app.listen(params.port, '0.0.0.0', () => {r()});
        });
    })(async (req, res) => {

        // Получаем аргументы и декодируем их
        args = (req.originalUrl).replace(/^\//, '');
        try {
            args = JSON.parse(utils.encoder.decode(args, params.password));
        } catch (error) {
            return res.json(false);
        }

        if(args[0] == true) return res.json(true);

        // Функция отправки кодирования данных
        const sendEncodeAnswer = (_obj_) => res.send(utils.encoder.encode(JSON.stringify(_obj_), params.password));

        // Если такой функции не существует
        if(!API[args[0]]) return sendEncodeAnswer({error: 'Ошибка, такой функции не существует'});

        // Ну и тут обрабатывает функцию и отправляем ответ
        try {
            return sendEncodeAnswer(await API[args[0]](...args[1]));
        } catch (error) {
            return sendEncodeAnswer({errorLog: error.toString()});
        }
    });

    // Показываем что запустили сайт на http порту
    console.log(`\n\x1b[36mСайт HTTP доступен на порту \x1b[33m[ ${params.port} ]\x1b[0m`);

    return;

    async function getData(url) {
        const res = await fetch(url);

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const contentType = res.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
            const data = await res.json();
            console.log('Объект:', data);
            return data;
        } else {
            const text = await res.text();
            console.log('Текст:', text);
            console.log('Декодированный текст:', JSON.parse(utils.encoder.decode(text, params.password)));
            return text;
        }
    }

    const encodeDATA = utils.encoder.encode(JSON.stringify(['getTime1', []]), params.password);

    getData(`http://127.0.0.1:${params.port}/${encodeDATA}`)
    .catch(err => console.error('Ошибка:', err.message));


})();