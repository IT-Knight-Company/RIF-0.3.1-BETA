// Дериктория куда скачиваем
const pathDist = `${__dirname}/dist`;

// Все библиотеки (Не обязательные ставить внутри функций)
const lib = {
    fs: require('fs'),
    stream: require('stream'),
    child_process: require('child_process'),
    net: require('net'),
    os: require('os'),
}

/**
    * Проверить папку или файл на существование.
    * @param {string} path - путь к файлу или папке
    * @returns {Promise<boolean>}
*/
lib.fs.promises.exists = async (path) => {

    try {
    await lib.fs.promises.stat(path);
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') return false;
        throw err; // другие ошибки (например, EACCES) пробрасываем
    }
}

// Список версий xray
const versionList = require(`${__dirname}/versionList.js`);

// Установка файла
const download = async (url, dest) => {

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // Получаем общий размер из заголовка Content-Length
    const totalBytes = parseInt(res.headers.get('content-length') || '0', 10);
    const totalMB = totalBytes / (1024 * 1024);

    let downloadedBytes = 0;
    let lastLog = 0;

    const { Transform: TransformStream } = lib.stream;

    const progressStream = new TransformStream({
        transform(chunk, encoding, callback) {
            downloadedBytes += chunk.length;

            const now = Date.now();
            // Обновляем не чаще 500 мс, чтобы не засорять консоль
            if (now - lastLog > 500) {
                lastLog = now;
                const downloadedMB = downloadedBytes / (1024 * 1024);
                const percent = totalBytes
                    ? ((downloadedBytes / totalBytes) * 100).toFixed(2)
                    : '?';

                if (totalBytes) {
                    process.stdout.write(
                        `\x1b[36m\r${downloadedMB.toFixed(2)} / ${totalMB.toFixed(2)} (${percent}%)\x1b[0m`
                    );
                } else {
                    process.stdout.write(`\x1b[33m\r${downloadedMB.toFixed(2)} MB\x1b[0m`);
                }
            }

            callback(null, chunk);
        }
    });

    const fileStream = lib.fs.createWriteStream(dest);
    await lib.stream.promises.pipeline(res.body, progressStream, fileStream);

    // Финальная строка
    const finalMB = downloadedBytes / (1024 * 1024);
    process.stdout.write(
        `\r\x1b[33m${finalMB.toFixed(2)}\x1b[0m\n`
    );
};

// Функция разархивации архива
const unZip = async (file, output) => {

    const zip = new (require('./adm-zip'))(file);

    zip.getEntries().forEach(entry => {
        if (entry.isDirectory) return;
        zip.extractEntryTo(entry.entryName, output, false, true);
    });

    return { extracted: zip.getEntries().filter(e => !e.isDirectory).length };
}

/** Узнать доступен ли порт 
    * @param {number} port - Порт который нужно проверить
    * @param {string} host - Хост где проверять (не вводить)
*/
const isPortFree = async (port, host = '0.0.0.0') => {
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
}

// Проверить SECRET для MTG
const isValidMtgSecret = s => typeof s === 'string' && (b => b.length >= 18 && b[0] === 0xEE && b.subarray(1,17).some(x => x !== 0) && b.subarray(17).length > 0 && /^[\x20-\x7E]+$/.test(b.subarray(17).toString('latin1')))(/^ee[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0 ? Buffer.from(s, 'hex') : Buffer.from(s.replace(/-/g,'+').replace(/_/g,'/'), 'base64'));

module.exports = async (args = {}) => {

    // Проверить язык
    let language = ['en', 'ru'].includes(args.language) ? args.language : 'ru';

    const platform = lib.os.platform();

    // Если платформы нету в списке xray 
    if(!versionList[platform]) {
        throw new Error({
            en: `\x1b[31mERROR 1: Your \x1b[33m${platform}\x1b[0m\x1b[31m mdevice is not supported by the script\x1b[0m\n\n`,
            ru: `\x1b[31mERROR 1: Ваше устройство \x1b[33m${platform}\x1b[0m\x1b[31m не поддерживается скриптом\x1b[0m\n\n`,
        }[language]);
    }

    // Путь к версии
    const pathVersion = `${pathDist}/version`;

    // Если version поставлен, значит что программа скачана
    if(await lib.fs.promises.exists(pathVersion)) {

        const jsonData = JSON.parse(await lib.fs.promises.readFile(pathVersion, 'utf8'));

        // Проверяю что id совпадают
        if(versionList[platform].version !== jsonData.version) {

            // Если нет то удаляем старую версию, потом установим новую версию

            console.log({
                en: `\x1b[36mMTG version \x1b[0m\x1b[33mv${jsonData.version}\x1b[0m\x1b[36m is outdated, we are replacing it with the new version xray\x1b[0m \x1b[33mv${versionList[platform].version}\x1b[0m`,
                ru: `\x1b[36mMTG версия \x1b[0m\x1b[33mv${jsonData.version}\x1b[0m\x1b[36m устарела, начинаем обновление xray\x1b[0m \x1b[33mv${versionList[platform].version}\x1b[0m`
            }[language]);

            // Удаляем dist со всем содержимым
            await lib.fs.promises.rm(pathDist, { recursive: true, force: true });
        
        } else if(platform !== jsonData.platform) {
            // Если нет то удаляем старую версию, потом установим новую версию

            console.log({
                en: `\x1b[36mThe installed MTG for \x1b[0m\x1b[33mv${jsonData.platform}\x1b[0m\x1b[36m we are starting the installation of the version for your platform \x1b[0m \x1b[33mv${platform}\x1b[0m`,
                ru: `\x1b[36mУстановленная платформа предназначена для другой платформы \x1b[0m\x1b[33mv${jsonData.platform}\x1b[0m\x1b[36m, начинаем установку для вашей платформы\x1b[0m \x1b[33m${platform}\x1b[0m`
            }[language]);

            // Удаляем dist со всем содержимым
            await lib.fs.promises.rm(pathDist, { recursive: true, force: true });
        }

    } else {

        // Если xray вообще не скачан
        console.log({
            en: `\x1b[36mThe MTG for\x1b[0m \x1b[33m${platform}\x1b[0m\x1b[36m was not found on the device\x1b[0m`,
            ru: `\x1b[36mMTG для\x1b[0m \x1b[33m${platform}\x1b[0m\x1b[36m не был найден\x1b[0m`
        }[language]);

        // Удаляем dist со всем содержимым
        await lib.fs.promises.rm(pathDist, { recursive: true, force: true });
    }

    // Если dist удалили создаем ее
    if ( !await lib.fs.promises.exists(pathDist) ) await lib.fs.promises.mkdir(pathDist, { recursive: true });

    // Путь к веременной дериктории
    const tempPath = `${pathDist}/.temp`;

    // Если .temp существует то удаляем его
    if( await lib.fs.promises.exists(tempPath) ) await lib.fs.promises.rm(tempPath, { recursive: true, force: true });

    // Если version нету то скачиваем программу
    if(! await lib.fs.promises.exists(pathVersion)) {
        
        console.log({
            en: `\n\x1b[36mWe’re starting to download the archive from MTG\x1b[0m\n`,
            ru: `\n\x1b[36mНачинаем загружать архив с подходящим MTG\x1b[0m\n`,
        }[language]);

        // Присваиваем временное имя для файла которая равна дате в миллисекундах
        const tempName = Date.now();

        // Путь к временному архиву 
        const tempZipFile = `${tempPath}/${tempName}.zip`;

        // Создаем пустой .temp
        await lib.fs.promises.mkdir(tempPath, { recursive: true });

        if(await (async () => {

            for(let url of versionList[platform].list) {

                console.log({
                    en: `\x1b[36mMTG download link \x1b[33m${url}\x1b[0m\n`,
                    ru: `\x1b[36mСсылка загрузки MTG \x1b[33m${url}\x1b[0m\n`
                }[language]);

                try {
                    await download( url, tempZipFile ); return true;
                } catch (error) {
                    console.log({
                        en: `\x1b[36mERROR 2: An error occurred while loading MTG; we are loading it from another link\x1b[0m\n`,
                        ru: `\x1b[31mERROR 2: При загрузке MTG произошла ошибка загружаем с другой ссылки\x1b[0m\n`
                    }[language]);
                }
            }

        })() !== true) {
            throw new Error({
                en: `\x1b[31mERROR 3: It was not possible to download MTG from the services, add more backup links to versionList\x1b[0m\n\n`,
                ru: `\x1b[31mERROR 3: Не удалось скачать MTG с сервисов, добавьте больше резервных ссылок в versionList\x1b[0m\n\n`,
            }[language]);
        };

        console.log({
            en: `\n\x1b[36mThe file download is completed, and we are starting to unzip the archive\x1b[0m`,
            ru: `\n\x1b[36mЗагрузка файла завершена, начинаем распаковывать архив\x1b[0m`
        }[language]);

        await unZip(tempZipFile, pathDist);

        // Создаем файл с версией
        await lib.fs.promises.writeFile(pathVersion, JSON.stringify({
            version: versionList[platform].version,
            platform: platform,
        }, null, 4), 'utf8');

        await lib.fs.promises.rm(tempPath, { recursive: true, force: true });

        console.log({
            en: `\n\x1b[36mMTG for ${platform} has been successfully downloaded\x1b[0m`,
            ru: `\n\x1b[36mMTG для ${platform} успешно установлен\x1b[0m\n`
        }[language]);

    }

    // Путь к конфигу
    const pathConfig = `${pathDist}/config.toml`;

    // Путь к программе
    const pathProgram = `${pathDist}/mtg${platform == 'win32' ? '.exe' : ''}`;

    return {
        spawn: async (args) => {

            // Проверить введенные данные
            if(true) {

                // Проверить secret
                if(args.secret) {

                    if(!isValidMtgSecret(args.secret)) throw new Error({
                        ru: '\x1b[31mSecret был введен неправильно\x1b[0m',
                        en: '\x1b[31mThe secret was entered incorrectly\x1b[0m',
                    }[language])

                } else throw new Error({
                    ru: '\x1b[31mSecret не был введен\x1b[0m',
                    en: '\x1b[31mSecret was not entered\x1b[0m',
                }[language])
                // Проверка mtgHost
                if(!args.mtgHost) throw new Error({
                    ru: '\x1b[31mmtgHost не был введен\x1b[0m',
                    en: '\x1b[31mmtgHost was not entered\x1b[0m',
                }[language]);
                // Проверка mtgPort
                if(!args.mtgPort) throw new Error({
                    ru: '\x1b[31mmtgPort не был введен\x1b[0m',
                    en: '\x1b[31mmtgPort was not entered\x1b[0m',
                }[language]);
                //
                if(!args.socks5Port) throw new Error({
                    ru: '\x1b[31msocks5Port не был введен\x1b[0m',
                    en: '\x1b[31msocks5Port was not entered\x1b[0m',
                }[language]);
                //
                if(!args.socks5Host) throw new Error({
                    ru: '\x1b[31msocks5Host не был введен\x1b[0m',
                    en: '\x1b[31msocks5Host was not entered\x1b[0m',
                }[language]);

            }

            // Проверить порты, если они заняты то выводим ошибку (чтобы проверять доступность портов заранее)
            if(!await isPortFree(args.mtgPort)) {
                throw new Error({
                    en: `\n\x1b[31mERROR 3: The port \x1b[33m${args.mtgPort}\x1b[31m for MTG is occupied by another process\x1b[0m\n\n`,
                    ru: `\n\x1b[31mERROR 4: Порт \x1b[33m${args.mtgPort}\x1b[31m для MTG занят другим процессом\x1b[0m\n\n`,
                }[args.language]);
            }

            //
            const config = ([
                `secret = "${args.secret}"`,
                `bind-to = "${args.mtgHost}:${args.mtgPort}"`,
                `[network]`,
                `proxies = [ "socks5://${args.socks5Host}:${args.socks5Port}" ]`,
            ].join(lib.os.EOL));

            await lib.fs.promises.writeFile(pathConfig, config, 'utf8');

            // Если платформа не виндовс то разрешаем запуск xray файла
            if(platform !== 'win32') try { lib.child_process.execSync(`chmod +x ${pathProgram}`); } catch (error) {};
            
            let process = lib.child_process.spawn(pathProgram, ['run', pathConfig], {});

            // Обработка ошибок запуска
            process.on('error', (err) => {
                console.error('❌ Error Xray:', err.message);
            });

            while(true) { // Отслеживаем порт что бы пропустить дальше

                await new Promise(r => setTimeout(r, 100));
                
                if(await new Promise((resolve) => {
                    const socket = lib.net.connect(args.mtgPort, '127.0.0.1', () => {
                    socket.end();
                    resolve(true); // Порт открыт, mtg слушает
                    });
                    socket.on('error', () => resolve(false));
                })) break;

            }

            return {
                kill: async () => {
                    await new Promise(r => {
                        process.kill();
                        process.on('exit', () => {r();});
                    });
                }
            };

        },
        generateSecret: (domain = 'www.google.com') => {
            const key = require('crypto').randomBytes(16).toString('hex');
            const domainHex = Buffer.from(domain).toString('hex');
            return `ee${key}${domainHex}`;
        }
    }

}