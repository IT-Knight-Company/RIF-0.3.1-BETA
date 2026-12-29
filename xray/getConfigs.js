const lib = {
    url: require('url'),
    https: require('https'),
}

// Функция получения конфигов из ссылки
const getConfigs = async (url) => {
    const URLData = await new Promise(r => {
        lib.https.get(url, { headers: { 'User-Agent': 'v2rayNG/1.8.5', 'Accept': '*/*' } }, (res) => {
            let data = '';

            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => { 
                try {
                    // Проверяем, выглядит ли строка как Base64
                    if (/^[A-Za-z0-9+/=]+$/.test(data.trim())) {
                        r(Buffer.from(data.trim(), 'base64').toString('utf-8')); return;
                    }
                    r(data); return;
                } catch (e) {
                    r(data); return;
                }
            });
        });
    });

    const URLDataToObject = (() => {
        try {
            return JSON.parse(URLData);
        } catch (error) {
            return false;
        }
    })();

    if(!URLDataToObject) {

        const _configs_ = [];

        (URLData.split('\n').map(line => line.trim()).filter(line => line.length > 0 && line.includes('://'))).forEach(key => {

            const config = (() => {
                // 1. Парсим ссылку с помощью встроенного модуля URL
                // Ссылка вашего формата валидна для new URL()
                const url = new lib.url.URL(key);

                // 2. Извлекаем основные параметры
                const uuid = url.username;
                const address = url.hostname;
                const port = parseInt(url.port, 10);
                const params = url.searchParams;

                // 3. Собираем объект конфигурации
                const config = {
                    inbounds: [
                        {
                            port: 20808,
                            listen: "0.0.0.0",
                            protocol: "socks",
                            settings: {
                                udp: true
                            }
                        }
                    ],
                    outbounds: [
                        {
                            protocol: "vless",
                            settings: {
                                vnext: [
                                    {
                                        address: address,
                                        port: port,
                                        users: [
                                            {
                                                id: uuid,
                                                // encryption=none обязателен для VLESS
                                                encryption: params.get('encryption') || "none",
                                                flow: params.get('flow') || ""
                                            }
                                        ]
                                    }
                                ]
                            },
                            streamSettings: {
                                network: params.get('type') || "tcp",
                                security: params.get('security') || "none"
                            }
                        }
                    ]
                };

                const outbound = config.outbounds[0];
                const streamSettings = outbound.streamSettings;

                // 4. Настраиваем транспорт (gRPC, WebSocket, TCP)
                if (streamSettings.network === 'grpc') {
                    streamSettings.grpcSettings = {
                        serviceName: params.get('serviceName') || "grpc"
                    };
                    // Authority (опционально, но может быть нужен)
                    if (params.has('authority')) {
                        streamSettings.grpcSettings.authority = params.get('authority');
                    }
                } else if (streamSettings.network === 'ws') {
                    streamSettings.wsSettings = {
                        path: params.get('path') || "/"
                    };
                    if (params.has('host')) {
                        streamSettings.wsSettings.headers = {
                            Host: params.get('host')
                        };
                    }
                }

                // 5. Настраиваем безопасность (REALITY или TLS)
                if (streamSettings.security === 'reality') {
                    streamSettings.realitySettings = {
                        serverName: params.get('sni') || address,
                        fingerprint: params.get('fp') || "chrome",
                        publicKey: params.get('pbk'),
                        shortId: params.get('sid') || ""
                    };
                } else if (streamSettings.security === 'tls') {
                    streamSettings.tlsSettings = {
                        serverName: params.get('sni') || address,
                        fingerprint: params.get('fp') || "chrome"
                    };
                    if (params.has('alpn')) {
                        streamSettings.tlsSettings.alpn = params.get('alpn').split(',');
                    }
                }

                return config;
            })();

            config.remarks = decodeURIComponent(key.split('&sid=')[1].split('#')[1]);

            _configs_.push(config); 

        });

        return _configs_;

    } else return URLDataToObject;
}

module.exports = getConfigs;