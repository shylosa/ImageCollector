document.addEventListener('DOMContentLoaded', () => {
  // Динамічний lang для HTML
  document.documentElement.lang = chrome.i18n.getUILanguage();

  // Автоматичний переклад усіх елементів з атрибутом data-i18n
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const msgKey = el.getAttribute('data-i18n');
    el.innerHTML = chrome.i18n.getMessage(msgKey);
  });

  // Відновлення значень зі сховища
  chrome.storage.sync.get({
    minWidth: 230,
    minHeight: 150
  }, (items) => {
    document.getElementById('minWidth').value = items.minWidth;
    document.getElementById('minHeight').value = items.minHeight;
  });
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const minWidth = parseInt(document.getElementById('minWidth').value, 10) || 0;
  const minHeight = parseInt(document.getElementById('minHeight').value, 10) || 0;

  chrome.storage.sync.set({ minWidth, minHeight }, () => {
    const status = document.getElementById('status');
    status.textContent = chrome.i18n.getMessage('savedMsg');
    setTimeout(() => { status.textContent = ''; }, 2000);
  });
});