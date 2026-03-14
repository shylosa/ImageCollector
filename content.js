(async function () {
  if (!window.icUrlObserverAdded) {
    let currentUrl = location.href;
    setInterval(() => {
      if (location.href !== currentUrl) {
        currentUrl = location.href;
        const existingGallery = document.getElementById('image-collector-root');
        if (existingGallery) existingGallery.remove();
      }
    }, 500);
    window.icUrlObserverAdded = true;
  }

  const existingGallery = document.getElementById('image-collector-root');
  if (existingGallery) {
    existingGallery.remove();
  }

  // АСИНХРОННО ТЯГНЕМО НАЛАШТУВАННЯ ЗІ СХОВИЩА (дефолти 230 і 150)
  const settings = await chrome.storage.sync.get({ minWidth: 230, minHeight: 150 });
  const TARGET_W = settings.minWidth;
  const TARGET_H = settings.minHeight;

  function collectImages() {
    const validImages = [];

    // 1. ЗБИРАЄМО <img>
    document.querySelectorAll('img').forEach(img => {
      if (!img.src || img.src.startsWith('data:') || img.src.startsWith('chrome-extension:')) return;

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const isDecorative = img.getAttribute('role') === 'presentation' || img.getAttribute('aria-hidden') === 'true';

      if (w > TARGET_W && h > TARGET_H && !isDecorative && img.src.startsWith('http')) {
        validImages.push({ src: img.src, w, h, type: 'IMG' });
      }
    });

    // 2. ЗБИРАЄМО ПОСТЕРИ З <video>
    document.querySelectorAll('video').forEach(video => {
      const src = video.poster; 
      if (!src || src.startsWith('data:') || src.startsWith('chrome-extension:')) return;

      const w = video.videoWidth || video.clientWidth || video.width || 0;
      const h = video.videoHeight || video.clientHeight || video.height || 0;

      if (w > TARGET_W && h > TARGET_H && src.startsWith('http')) {
        validImages.push({ src, w, h, type: 'POSTER' });
      }
    });

    // 3. ЗБИРАЄМО CSS ФОНИ
    const bgElements = document.querySelectorAll('div, section, article, header, a, span, figure');
    bgElements.forEach(el => {
      const bg = window.getComputedStyle(el).backgroundImage;
      if (bg && bg !== 'none' && bg.startsWith('url(')) {
        const src = bg.slice(4, -1).replace(/["']/g, "");
        if (!src.startsWith('data:') && !src.startsWith('chrome-extension:')) {
          const w = el.offsetWidth || 0;
          const h = el.offsetHeight || 0;
          if (w > TARGET_W && h > TARGET_H && src.startsWith('http')) {
            validImages.push({ src, w, h, type: 'BG' });
          }
        }
      }
    });

    // 4. ДЕДУБЛІКАЦІЯ
    const uniqueMap = new Map();
    validImages.forEach(item => {
      if (!uniqueMap.has(item.src) || (item.type !== 'BG' && uniqueMap.get(item.src).type === 'BG')) {
        uniqueMap.set(item.src, item);
      }
    });
    const uniqueImages = Array.from(uniqueMap.values());

    if (uniqueImages.length === 0) {
      console.log(`${chrome.i18n.getMessage('notFoundMsg')} ${TARGET_W}x${TARGET_H}px.`);
      return;
    }

    // Створюємо Shadow DOM
    const host = document.createElement('div');
    host.id = 'image-collector-root';
    host.style.cssText = `
      position: relative;
      z-index: 2147483647; 
      width: 100%;
      display: block;
    `;

    const shadow = host.attachShadow({ mode: 'open' });

    // CSS компонента
    const style = document.createElement('style');
    style.textContent = `
      .ic-wrapper { background-color: #1e1e1e; border-bottom: 3px solid #000; font-family: system-ui, -apple-system, sans-serif; }
      .ic-header { display: flex; justify-content: space-between; align-items: center; padding: 8px 15px; background-color: #141414; border-bottom: 1px solid #333; }
      .ic-hint { color: #aaa; font-size: 13px; margin: 0; display: flex; align-items: center; gap: 8px; }
      .ic-hint kbd { background-color: #333; color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 11px; border: 1px solid #444; font-family: monospace; }
      .ic-gallery { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px; box-sizing: border-box; justify-content: flex-start; }
      .ic-link { display: block; text-decoration: none; transition: transform 0.2s; margin: 0; padding: 0; line-height: 0; position: relative; cursor: pointer; }
      .ic-link:hover { transform: scale(1.03); z-index: 2; }
      .ic-img { width: 250px; height: auto; object-fit: contain; background-color: #ffffff; border: 1px solid #333; border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.5); display: block; }
      .ic-badge { position: absolute; bottom: 8px; right: 8px; background: rgba(0, 0, 0, 0.75); color: #fff; padding: 3px 6px; border-radius: 4px; font-family: monospace; font-size: 11px; pointer-events: none; backdrop-filter: blur(2px); transition: background 0.2s, color 0.2s; }
      .ic-close-btn { padding: 4px 10px; background: #dc3545; color: white; border: 1px solid #b02a37; border-radius: 4px; cursor: pointer; font-weight: normal; font-size: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.3); transition: background 0.2s; }
      .ic-close-btn:hover { background: #c82333; }
    `;
    shadow.appendChild(style);

    const wrapper = document.createElement('div');
    wrapper.className = 'ic-wrapper';

    const header = document.createElement('div');
    header.className = 'ic-header';

    const hint = document.createElement('div');
    hint.className = 'ic-hint';

    const icon = document.createTextNode('💡 ');
    const hintText = document.createElement('span');
    

    const rawMsg = chrome.i18n.getMessage('hintMsg');
    hintText.innerHTML = rawMsg; 

    hint.appendChild(icon);
    hint.appendChild(hintText);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'ic-close-btn';
    closeBtn.textContent = chrome.i18n.getMessage('closeBtn');
    closeBtn.onclick = () => host.remove();

    header.appendChild(hint);
    header.appendChild(closeBtn);
    wrapper.appendChild(header);

    const container = document.createElement('div');
    container.className = 'ic-gallery';

    uniqueImages.forEach(item => {
      const a = document.createElement('a');
      a.href = item.src;
      a.className = 'ic-link';

      const img = document.createElement('img');
      img.src = item.src;
      img.className = 'ic-img';

      const badge = document.createElement('div');
      badge.className = 'ic-badge';
      badge.textContent = `${item.w}x${item.h}`;

      a.appendChild(img);
      a.appendChild(badge);

      a.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault(); 
          chrome.runtime.sendMessage({ action: 'ic_download', url: item.src });
          
          badge.style.backgroundColor = '#198754';
          badge.textContent = chrome.i18n.getMessage('savedMsg');
          
          setTimeout(() => {
            badge.style.backgroundColor = 'rgba(0, 0, 0, 0.75)';
            badge.textContent = `${item.w}x${item.h}`;
          }, 1500);
        } else {
          e.preventDefault();
          window.open(item.src, '_blank');
        }
      });

      container.appendChild(a);
    });

    wrapper.appendChild(container);
    shadow.appendChild(wrapper);
    document.body.insertBefore(host, document.body.firstChild);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  collectImages();
})();