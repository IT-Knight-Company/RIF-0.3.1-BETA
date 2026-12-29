((screenMax) => { // v0.1

    // Создаем meta которая будет менять экран
    const meta = document.createElement('meta'); meta.name = 'viewport';
    document.head.appendChild(meta);
    
    window.addEventListener('resize', (function() {

        // Ширина экрана
        const screenWidth = window.screen.width;

        // Меняем просто meta в отличие от ширины экрана
        if(screenWidth <= screenMax) {
            meta.content = `width=${screenMax}`;
        } else {
            meta.content = 'width=device-width, initial-scale=1';
        }

        return arguments.callee;

    })());

})(890);