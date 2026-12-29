// Все библиотеки
const lib = {
    fs: require('fs'),
    stream: require('stream'),
    child_process: require('child_process'),
    net: require('net'),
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
                    process.stdout.write(`\x1b[33m\r${downloadedMB.toFixed(2)}\x1b[0m`);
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
const unZip = async (file, output) => await new (require('./amdZip'))(file).extractAllToAsync(output, true);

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

module.exports = async (args = {}) => {

    // Проверить язык
    if(!args.language) args.language = 'ru'; else if(['en', 'ru'].includes(args.language)) args.language = 'ru';

    const tempPath = `${__dirname}/.temp`;
    const xrayPath = `${__dirname}/xray`;

    // Временную папку полностью очищаем
    if(true) {
        // Если временная папка существует то удалить ее
        if ( await lib.fs.promises.exists(tempPath) ) await lib.fs.promises.rm(tempPath, { recursive: true, force: true });
        // Создать временную папку
        await lib.fs.promises.mkdir(tempPath, { recursive: true });
    }

    // Создать папку где храняться xray если ее не существует
    if ( ! await lib.fs.promises.exists(xrayPath) ) await lib.fs.promises.mkdir(xrayPath, { recursive: true });

    const platform = require('os').platform();

    // Если платформы нету в списке xray 
    if(!versionList[platform]) {
        throw new Error({
            en: `\n\x1b[31mERROR 1: Your \x1b[33m${platform}\x1b[0m\x1b[31m mdevice is not supported by the script\x1b[0m\n\n`,
            ru: `\n\x1b[31mERROR 1: Ваше устройство \x1b[33m${platform}\x1b[0m\x1b[31m не поддерживается скриптом\x1b[0m\n\n`,
        }[args.language]);
        return;
    }

    // Если xray есть
    if(await lib.fs.promises.exists(`${xrayPath}/${platform}`)) {
        
        // Получаем текущую версию xray
        const version = await lib.fs.promises.readFile(`${xrayPath}/${platform}/version`, 'utf8');
        
        // Проверяю что id совпадают
        if(versionList[platform].version !== version) {

            // Если нет то удаляем старую версию, потом установим новую версию

            console.log({
                en: `\x1b[36mXray version \x1b[0m\x1b[33mv${version}\x1b[0m\x1b[36m is outdated, we are replacing it with the new version xray\x1b[0m \x1b[33mv${versionList[platform].version}\x1b[0m`,
                ru: `\x1b[36mXray версия \x1b[0m\x1b[33mv${version}\x1b[0m\x1b[36m устарела, начинаем обновление xray\x1b[0m \x1b[33mv${versionList[platform].version}\x1b[0m`
            }[args.language]);

            await lib.fs.promises.rm(`${xrayPath}/${platform}`, { recursive: true, force: true });
        
        }
        
        
    } else {
        // Если xray вообще не скачан
        console.log({
            en: `\x1b[36mThe xray for\x1b[0m \x1b[33m${platform}\x1b[0m\x1b[36m was not found on the device\x1b[0m`,
            ru: `\x1b[36mXray для\x1b[0m \x1b[33m${platform}\x1b[0m\x1b[36m не был найден\x1b[0m`
        }[args.language]);
    }

    // Если xray не скачан то скачиваем его
    if(! await lib.fs.promises.exists(`${xrayPath}/${platform}`)) {

        console.log({
            en: `\n\x1b[36mWe’re starting to download the archive from Xray\x1b[0m\n`,
            ru: `\n\x1b[36mНачинаем загружать архив с подходящим Xray\x1b[0m\n`,
        }[args.language]);

        // Присваиваем временное имя для файла которая равна дате в миллисекундах
        const tempName = Date.now();

        // Путь к временному архиву 
        const tempZipFile = `${tempPath}/${tempName}.zip`;

        // Скачиваем подходящий архив
        if(await (async () => {

            for(let url of versionList[platform].list) {

                console.log({
                    en: `\x1b[36mXray download link \x1b[33m${url}\x1b[0m\n`,
                    ru: `\x1b[36mСсылка загрузки Xray \x1b[33m${url}\x1b[0m\n`
                }[args.language]);

                try {
                    await download( url, tempZipFile ); return true;
                } catch (error) {
                    console.log({
                        en: `\x1b[36mERROR 2: An error occurred while loading Xray; we are loading it from another link\x1b[0m\n`,
                        ru: `\x1b[31mERROR 2: При загрузке Xray произошла ошибка загружаем с другой ссылки\x1b[0m\n`
                    }[args.language]);
                }
            }

        })() !== true) {
            throw new Error({
                en: `\n\x1b[31mERROR 3: It was not possible to download Xray from the services, add more backup links to versionList\x1b[0m\n\n`,
                ru: `\n\x1b[31mERROR 3: Не удалось скачать Xray с сервисов, добавьте больше резервных ссылок в versionList\x1b[0m\n\n`,
            }[args.language]);
            return;
        };

        console.log({
            en: `\n\x1b[36mThe file download is completed, and we are starting to unzip the archive\x1b[0m`,
            ru: `\n\x1b[36mЗагрузка файла завершена, начинаем распаковывать архив\x1b[0m`
        }[args.language]);

        // Путь папки где мы разархивируем архив
        const dirPath = `${tempPath}/${tempName}`;

        // Разархивация
        await unZip(tempZipFile, dirPath);

        // Перемещаем готовый xray для платформы в дерикторию  xray
        await lib.fs.promises.rename(
            dirPath,
            //
            `${xrayPath}/${platform}`
        );

        // Создаем файл с версией
        await lib.fs.promises.writeFile(`${xrayPath}/${platform}/version`, versionList[platform].version, 'utf8');

        // Удаляем временный архив
        await lib.fs.promises.unlink(tempZipFile);

        // Удаляем временную дерикторию
        await lib.fs.promises.rm(dirPath, { recursive: true, force: true });

        console.log({
            en: `\n\x1b[36mXray for ${platform} has been successfully downloaded\x1b[0m`,
            ru: `\n\x1b[36mXray для ${platform} успешно установлен\x1b[0m\n`
        }[args.language]);
    }

    return {
        // Запустить xray
        spawn: async (configPath, portSocks, portHttp) => {

            // Проверить порты, если они заняты то выводим ошибку (чтобы проверять доступность портов заранее)
            if(!await isPortFree(portSocks)) {
                throw new Error({
                    en: `\n\x1b[31mERROR 3: The port \x1b[33m${portSocks}\x1b[31m for xray socks is occupied by another process\x1b[0m\n\n`,
                    ru: `\n\x1b[31mERROR 4: Порт \x1b[33m${portSocks}\x1b[31m для xray socks занят другим процессом\x1b[0m\n\n`,
                }[args.language]);
            } else if(!isPortFree(portHttp)) {
                throw new Error({
                    en: `\n\x1b[31mERROR 3: The port \x1b[33m${portHttp}\x1b[31m for xray http is occupied by another process\x1b[0m\n\n`,
                    ru: `\n\x1b[31mERROR 4: Порт \x1b[33m${portHttp}\x1b[31m для xray http занят другим процессом\x1b[0m\n\n`,
                }[args.language]);
            }

            // Получаем обьект config
            const configObject = JSON.parse(await lib.fs.promises.readFile(configPath, 'utf8'));

            // Меняем порты если нужно
            const configUpdate = (() => {
                let bool;

                configObject.inbounds.forEach(i => {
                    if(portSocks && i.protocol == 'socks' && i.port !== portSocks) { i.port = portSocks; bool = true; };
                    if(portHttp && i.protocol == 'http' && i.port !== portHttp) { i.port = portHttp; bool = true; };
                    if(i.listen !== '0.0.0.0') {i.listen = '0.0.0.0'; bool = true;}
                });

                return bool;
            })();

            //console.log(configPath, configObject.inbounds);

            // Если порты изменились перезаписываем файл
            if(configUpdate) await lib.fs.promises.writeFile(configPath, JSON.stringify(configObject, null, 4), 'utf8');

            // Путь к xray файлу
            const xrayPathProgram = `${xrayPath}/${platform}/xray`;

            // Если платформа не виндовс то разрешаем запуск xray файла
            if(platform !== 'win32') try { await lib.child_process.execSync(`chmod +x ${xrayPathProgram}`); } catch (error) {};
            
            let xrayProcess = lib.child_process.spawn(xrayPathProgram, ['-c', configPath], {});

            // Обработка ошибок запуска
            xrayProcess.on('error', (err) => {
                console.error('❌ Error Xray:', err.message);
            });

            while(true) { // Отслеживаем порт что бы пропустить дальше

                await new Promise(r => setTimeout(r, 100));
                
                if(await new Promise((resolve) => {
                    const socket = lib.net.connect(configObject.inbounds[0].port, '127.0.0.1', () => {
                    socket.end();
                    resolve(true); // Порт открыт, Xray слушает
                    });
                    socket.on('error', () => resolve(false));
                })) break;

            }

            return {
                kill: async () => {
                    await new Promise(r => {
                        xrayProcess.on('exit', () => {r();});
                        xrayProcess.kill('SIGKILL');
                    });
                }
            };

        },
        // Получить конфиги из ссылок
        getConfigs: require('./getConfigs')
    }
}