const encoder = {
    /** Функция кодирования текста по ключу и перевода в base64
        * @param text - Текст который нужно кодировать
        * @param key - Ключ по которому нужно кодировать текст
    */
    encode: (text, key) => {
        if (!text || !key) {
            throw new Error('Текст и ключ должны быть не пустыми');
        }
        
        // Преобразуем текст и ключ в массивы байтов
        const textBytes = new TextEncoder().encode(text);
        const keyBytes = new TextEncoder().encode(key);
        
        // XOR шифрование
        const encryptedBytes = new Uint8Array(textBytes.length);
        for (let i = 0; i < textBytes.length; i++) {
            encryptedBytes[i] = textBytes[i] ^ keyBytes[i % keyBytes.length];
        }
        
        // Преобразуем в base64
        let binary = '';
        for (let i = 0; i < encryptedBytes.length; i++) {
            binary += String.fromCharCode(encryptedBytes[i]);
        }
        
        return btoa(binary);
    },
    /** Функция декодирования текста по ключу и перевода в base64
        * @param encodedText - Текст который нужно декодировать в base64 
        * @param key - Ключ по которому нужно декодировать текст
    */
    decode: (encodedText, key) => {

        if (!encodedText || !key) {
            throw new Error('Закодированный текст и ключ должны быть не пустыми');
        }
        
        try {
            // Декодируем из base64
            const binary = atob(encodedText);
            const encryptedBytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                encryptedBytes[i] = binary.charCodeAt(i);
            }
            
            // Преобразуем ключ в байты
            const keyBytes = new TextEncoder().encode(key);
            
            // XOR дешифрование
            const decryptedBytes = new Uint8Array(encryptedBytes.length);
            for (let i = 0; i < encryptedBytes.length; i++) {
                decryptedBytes[i] = encryptedBytes[i] ^ keyBytes[i % keyBytes.length];
            }
            
            // Преобразуем обратно в текст
            return new TextDecoder().decode(decryptedBytes);
        } catch (error) {
            throw new Error('Ошибка декодирования: ' + error.message);
        }
    }
}

export default encoder;
