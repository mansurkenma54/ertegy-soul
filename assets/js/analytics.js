'use strict';

// Shared links can contain a story payload. Do not start analytics on those visits.
if (location.hostname === 'ertegy-soul.vercel.app' && !location.search && !/^#(?:story|read)=/.test(location.hash)) {
  window.va ||= (...argumentsList) => (window.vaq ||= []).push(argumentsList);
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.append(script);
}
