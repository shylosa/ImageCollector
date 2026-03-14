chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.url || !tab.url.startsWith('http')) {
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
  } catch (err) {
    console.error('ImageCollector: Failed to inject script', err);
  }
});

// Слухаємо команди від content.js для завантаження файлів (Alt + Click)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'ic_download') {
    chrome.downloads.download({
      url: request.url,
      saveAs: false // false означає "тихо зберегти в папку завантажень без вікна 'Зберегти як...'"
    });
  }
});
