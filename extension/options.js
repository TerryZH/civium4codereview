'use strict';

const serviceUrlStorageKey = 'civium-service-url';
const reviewerSessionStorageKey = 'civium-reviewer-session';
const form = document.querySelector('form');
const input = document.querySelector('#service-url');
const output = document.querySelector('output');
const session = document.querySelector('#reviewer-session');

void chrome.storage.local.get([serviceUrlStorageKey, reviewerSessionStorageKey]).then((stored) => {
  input.value = stored[serviceUrlStorageKey] ?? '';
  session.textContent = stored[reviewerSessionStorageKey] ?? 'Open a supported GitHub page to assign one.';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  output.textContent = '';
  let url;
  try {
    url = new URL(input.value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    output.textContent = 'Enter a valid HTTP or HTTPS URL.';
    return;
  }

  const origin = `${url.origin}/*`;
  const allowed = await chrome.permissions.request({ origins: [origin] });
  if (!allowed) {
    output.textContent = 'Publishing permission was not granted.';
    return;
  }

  const serviceUrl = url.origin + url.pathname.replace(/\/$/, '');
  await chrome.storage.local.set({ [serviceUrlStorageKey]: serviceUrl });
  input.value = serviceUrl;
  output.textContent = 'Publishing service saved.';
});
