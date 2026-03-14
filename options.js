document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.lang = chrome.i18n.getUILanguage();

  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = chrome.i18n.getMessage(el.getAttribute('data-i18n'));
  });

  chrome.storage.sync.get({ minWidth: 230, minHeight: 150 }, (items) => {
    document.getElementById('minWidth').value = items.minWidth;
    document.getElementById('minHeight').value = items.minHeight;
  });
});

const saveOptions = () => {
  let minWidth = parseInt(document.getElementById('minWidth').value, 10);
  let minHeight = parseInt(document.getElementById('minHeight').value, 10);

  // Примітивна валідація
  if (isNaN(minWidth) || minWidth < 0) minWidth = 0;
  if (isNaN(minHeight) || minHeight < 0) minHeight = 0;

  chrome.storage.sync.set({ minWidth, minHeight }, () => {
    const status = document.getElementById('status');
    status.textContent = chrome.i18n.getMessage('savedMsg');
    setTimeout(() => { status.textContent = ''; }, 2000);
  });
};

document.getElementById('saveBtn').addEventListener('click', saveOptions);

// Обробка Enter на інпутах
document.querySelectorAll('input').forEach(input => {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveOptions();
  });
});