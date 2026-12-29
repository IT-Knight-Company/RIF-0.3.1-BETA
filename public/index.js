// Кодирование и декордирование текста
import encoder from './encoder.js';

// Работа с куки
import cookie from './cookie.js';

/** Отправить запрос в корень сайта API */
const getData = async (url) => {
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
        return text;
    }
};

// Проверить пароль на правильность
const isPassword = async (_password_) => {
    if(!_password_) return;
    return await getData(`/${encoder.encode((JSON.stringify([true])), _password_)}`);
}

/** Скопировать текст
    * @param {string} - Текст который нужно скопировать
*/
const copy = (textCopy) => {
    textCopy = textCopy.trim();
    const ta = document.createElement('textarea');
    ta.value = textCopy;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
}

/** Главные неизменяемые блоки */
const globalsBlock = {
    /** Блок который выводит ошибки */
    error: document.querySelector('#errorBlock'),
    /** Блок для ввода пароля */
    password: document.querySelector('#password'),
    /** Панель которая имеет в себе блоки для ввода пароля */
    passwordPanel: document.querySelector('#passwordPanel'),
    /** Весь контент сайта */
    content: document.querySelector('#content'),
    /** Поле с локальный ip */
    localIp: document.querySelector('#localIp'),
    /** Поле с публичным ip */
    publicIp: document.querySelector('#publicIp'),
    /** xraySocksPort input */
    xraySocksPortInput: document.querySelector('#xraySocksPort'),
    /** xrayHttpPort input */
    xrayHttpPortInput: document.querySelector('#xrayHttpPort'),
    /** mtprotoPort input */
    mtprotoPortInput: document.querySelector('#mtprotoPort'),
    /** mtprotoSecret inpit */
    mtprotoSecretInput: document.querySelector('#mtprotoSecret'),
    /** Блок со всеми конфигами */
    configs: document.querySelector('#configsBlock'),
    /** url input */
    urlInput: document.querySelector('#url'),
    /** nameUrl inpit */
    nameUrlInput: document.querySelector('#nameUrl'),
    /** addUrl button */
    addUrlButton: document.querySelector('#addUrl'),
    /** Блок копирования локального ip */
    copyLocalIpButton: document.querySelector('#copyLocalIp'),
    /** Блок копирования публичного ip */
    copyPublicIpButton: document.querySelector("#copyPublicIp"),
    /** Кнопк копирования xray socks pory*/
    copyXraySocksPortButton: document.querySelector('#copyXraySocksPort'),
    /** Кнопка копированич xray http port */
    copyXrayHttpPortButton: document.querySelector('#copyXrayHttpPort'),
    /** mtproto блок */
    mtproto: document.querySelector('#mtproto'),
    /** Кнопка копирования порта mtproto */
    copyMtprotoPortButton: document.querySelector('#copyMtprotoPort'),
    /** Кнопка копирования секрета mtproto */
    copyMtprotoSecretButton: document.querySelector('#copyMtprotoSecret'),
    /** Статус api */
    apiStatus: document.querySelector('#apiStatus'),
    /** Кнопка генерации порта socks xrat */
    generateXraySocksPortButton: document.querySelector('#generateXraySocksPort'),
    /** Кнопка генерации порта xray http */
    generateXrayHttpPortButton: document.querySelector('#generateXrayHttpPort'),
    /** Кнопка генерации порта mtproto port */
    generateMtprotoPortButton: document.querySelector('#generateMtprotoPort'),
    /** Кнопка генерации секрета mtproto secret */
    generateMtprotoSecretButton: document.querySelector('#generateMtprotoSecret'),
    /** process */
    processButton: document.querySelector('#process'),
    /** time */
    time: document.querySelector('#time'),
};

/** Пароль */
let password = cookie.get('password');

let apiStatus = false;
/**  Функция связи с API */
const API = new Proxy({}, {
    get(target, prop) {
        // Возвращаем функцию, которая перехватит вызов
        return async (...args) => {

            // Если статус занят то следующий запрос не происходит
            if(apiStatus) return;

            // Меняем статус
            apiStatus = true; globalsBlock.apiStatus.style.display = 'block';

            //console.log('Вызвана функция:', prop);
            //console.log('Аргументы:', args);

            // Получаем ответ
            const data = await getData(`/${encoder.encode(JSON.stringify([prop, args]), password)}`);
            
            // Меняем статус
            apiStatus = false; globalsBlock.apiStatus.style.display = 'none';

            // Если ответ не зашифрован и пришел обьектом то выводим  вконсоль
            if(typeof data == 'object') {
                return data;
            }

            // Декодируем зашифрованный текст и превращаем в обьект
            const decodeData = JSON.parse(encoder.decode(data, password));

            // Блок с ошибками
            const errBlock = globalsBlock.error;

            // Если пришел error то выводим в блок вывода ошибок
            if(decodeData.error !== undefined) {
                errBlock.textContent = decodeData.error;
                // Убираем ошибку если блок досих пор ее держит через 10сек
                setTimeout(() => {if(errBlock.textContent == decodeData.error) errBlock.textContent = '-';}, 
                10000);
                return;
            } else if(decodeData.errorLog !== undefined) { // Если пришла ошибка именно в консоль
                console.log('ERROR:', decodeData.errorLog); 
                return;
            }

            // Меняем статус
            apiStatus = false; globalsBlock.apiStatus.style.display = 'none';

            return decodeData;
        };
    },
});

(async () => {

    let isMtproto = true;
    let time;

    // Проверям ппавильность пароля, если правильности не будет то ждем пока пароль будет введен
    if(!password || !await isPassword(password)) {

        // Старое значение
        let oldValue;

        // Тут постоянно проверяем на правильность ввода пароля, если правильно то иждем дальше
        while(true) {

            await new Promise(r => setTimeout(r, 500));

            const value = globalsBlock.password.value;
            
            if(value.trim().length == 0) continue;

            if(oldValue == value) continue; else oldValue = value;

            const isPass = await isPassword(value);

            if(!isPass) continue;

            cookie.set('password', value);
            password = value; 

            break;

        }
    }

    // Убираем пароль
    globalsBlock.passwordPanel.style.display = 'none';

    const updateData = async () => {
        /** Публичные параметры
            * @typedef {{id: string, name: string}} Configs
            * @typedef {{id: string, url: string, name: string, configs: Configs[]}} ConfigItem
            * @typedef {{
            *   dataConfigs: ConfigItem[],
            *   xraySocksPort: number,
            *   xrayHttpPort: number,
            *   mtprotoPort: number,
            *   mtprotoSecret: string,
            *   currentConfig: string[],
            *   localIp: string,
            *   publicIp: string,
            *   time: number
            * }} ParamsPublic
            * @type {ParamsPublic}
        */
        const newData = await API.getData(); if(!newData) return;
        
        // Убирает mtproto если его нет
        if(!newData.mtprotoPort) { 
            isMtproto = false;
            globalsBlock.mtproto.style.display = 'none'
        }

        // Есть время идет значит процесс есть 
        if(newData.time) {
            time = newData.time;
            globalsBlock.processButton.classList.add('button_control_start');
        } else {
            time = false;
            globalsBlock.processButton.classList.remove('button_control_start');
        }

        // Показываем весь контент
        globalsBlock.content.style.display = 'block';
        
        // Заполняем поля
        globalsBlock.localIp.textContent = newData.localIp;
        globalsBlock.publicIp.textContent = newData.publicIp;
        //
        globalsBlock.xraySocksPortInput.value = newData.xraySocksPort;
        globalsBlock.xrayHttpPortInput.value = newData.xrayHttpPort;
        //
        if(newData.mtprotoPort) globalsBlock.mtprotoPortInput.value = newData.mtprotoPort;
        if(newData.mtprotoSecret) globalsBlock.mtprotoSecretInput.value = newData.mtprotoSecret;

        globalsBlock.configs.innerHTML = '';

        newData.dataConfigs.forEach(urlConfig => {

            const name = urlConfig.name;
            
            let htmlConfig = '';
            urlConfig.configs.forEach(config => htmlConfig+=`<div class="l"></div>  <div class="c">${config.name.trim()}</div>`);

            globalsBlock.configs.innerHTML+=`
            <div class="configs">
                <div class="config">
                    <div class="name_config">
                        <div class="name">${name}</div>
                        <div class="buttons">
                            <button id="hide"><img src="./img/arrow.svg" alt="arrow" class="arrow"></button>
                            <button id="generateConfigs"><img src="./img/generate.svg" alt="generate"></button>
                            <button><img src="./img/basket.svg" alt="basket" id="deleteConfigs"></button>
                        </div>
                    </div>
                    ${htmlConfig}
                </div>
            </div>`.trim();

            const configs = document.querySelector('.configs');

            configs.querySelector('#deleteConfigs').onclick = async () => {
                if(await API.deleteUrl(urlConfig.id)) await updateData();
            };

            configs.querySelector('#hide').onclick = (event) => {
                const cAll = configs.querySelectorAll('.c');
                const lAll = configs.querySelectorAll('.l');
                if(cAll[0].style.display !== 'none') {
                    cAll.forEach(c => c.style.setProperty('display', 'none'));
                    lAll.forEach(l => l.style.setProperty('display', 'none'));
                    event.currentTarget.querySelector('img').style.transform = 'rotate(0deg)'
                } else {
                    cAll.forEach(c => c.style.removeProperty('display'));
                    lAll.forEach(l => l.style.removeProperty('display'));
                    event.currentTarget.querySelector('img').style.transform = 'rotate(180deg)'
                }
            }

            configs.querySelector('#generateConfigs').onclick = async () => {
                if(await API.updateConfigs(urlConfig.id)) await updateData();
            }

            const config = configs.querySelector('.config');
            if(newData.currentConfig[0] == urlConfig.id) {
                config.classList.add('config_right');
            }

            const configsC = configs.querySelectorAll('.c');

            for(let n = 0; n < urlConfig.configs.length; n++) {

                if(urlConfig.configs[n].id == newData.currentConfig[1]) {
                    configsC[n].classList.add('c_right');
                }

                configsC[n].onclick = async () => {
                    if(await API.setCurrentConfig(urlConfig.id, urlConfig.configs[n].id)) await updateData();
                }
            }

        });
    };

    await updateData();

    globalsBlock.addUrlButton.onclick = async () => {
        if(await API.addUrl(globalsBlock.urlInput.value, globalsBlock.nameUrlInput.value)) {
            await updateData();
        }
    };

    setInterval(() => {

        if(!time) {
            globalsBlock.time.textContent = '00:00:00';
            return;
        }

        const ms = Date.now()-time;

        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const pad = (n) => String(n).padStart(2, '0');

        globalsBlock.time.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        
    }, 1000);

    // Кнопки копирования
    globalsBlock.copyLocalIpButton.onclick = () => {
        copy(globalsBlock.localIp.textContent);
    }
    globalsBlock.copyPublicIpButton.onclick = () => {
        copy(globalsBlock.publicIp.textContent);
    }
    globalsBlock.copyXraySocksPortButton.onclick = () => {
        copy(globalsBlock.xraySocksPortInput.value);
    }
    globalsBlock.copyXrayHttpPortButton.onclick = () => {
        copy(globalsBlock.xrayHttpPortInput.value);
    }
    globalsBlock.copyMtprotoPortButton.onclick = () => {
        copy(globalsBlock.mtprotoPortInput.value);
    }
    globalsBlock.copyMtprotoSecretButton.onclick = () => {
        copy(globalsBlock.mtprotoSecretInput.value);
    }

    /** Обновить все вводные данные */
    const updateGenerate = async () => {
        await API.setXraySocksPort(Number(globalsBlock.xraySocksPortInput.value)); 
        await API.setXrayHttpPort(Number(globalsBlock.xrayHttpPortInput.value));
        if(isMtproto) {
            await API.setMtprotoPort(Number(globalsBlock.mtprotoPortInput.value));
            await API.setMtprotoSecret(globalsBlock.mtprotoSecretInput.value);
        } 
        await updateData();
    }

    // Кнопки генерации
    globalsBlock.generateXraySocksPortButton.onclick = async () => {
        const port = await API.generatePort([
            Number(globalsBlock.xrayHttpPortInput.value),
            ...(isMtproto ? Number(globalsBlock.mtprotoPortInput.value) : []),
        ]);
        if(!port) return;
        globalsBlock.xraySocksPortInput.value = port;
        await updateGenerate();
    }
    globalsBlock.generateXrayHttpPortButton.onclick = async () => {
        const port = await API.generatePort([
            Number(globalsBlock.xraySocksPortInput.value),
            ...(isMtproto ? Number(globalsBlock.mtprotoPortInput.value) : []),
        ]);
        if(!port) return;
        globalsBlock.xrayHttpPortInput.value = port;
        await updateGenerate();
    }
    globalsBlock.generateMtprotoPortButton.onclick = async () => {
        const port = await API.generatePort([
            Number(globalsBlock.xrayHttpPortInput.value),
            Number(globalsBlock.xraySocksPortInput.value),
        ]);
        if(!port) return;
        globalsBlock.mtprotoPortInput.value = port;
        await updateGenerate();
    }
    globalsBlock.generateMtprotoSecretButton.onclick = async () => {
        const secret = await API.generateMtprotoSecret();
        if(!secret) return;
        globalsBlock.mtprotoSecretInput.value = secret;
        await updateGenerate();
    }

    // Кнопка процесса
    globalsBlock.processButton.onclick = async () => {
        if(time) {
            await updateGenerate()
            await API.stopProcess()
            await updateData();
        } else {
            await updateGenerate()
            await API.startProcess()
            await updateData()
        }
    }
    

})();