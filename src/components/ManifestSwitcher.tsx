import React, { useEffect } from 'react';
import { APP_MODE, APP_MODE_META } from '../lib/appMode';

export const ManifestSwitcher: React.FC = () => {
  useEffect(() => {
    const meta = APP_MODE_META[APP_MODE];

    document.title = meta.pageTitle;

    // Ensure a single canonical <link rel="manifest"> matching the deployed app mode
    const existingLinks =
      document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]');
    existingLinks.forEach((el, idx) => {
      if (idx > 0) el.remove();
    });

    let manifestLink =
      document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    if (manifestLink.getAttribute('href') !== meta.manifest) {
      manifestLink.setAttribute('href', meta.manifest);
    }

    const appleTitle = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-title"]'
    );
    if (appleTitle) {
      appleTitle.content = meta.appleTitle;
    }

    const themeColor = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (themeColor) {
      themeColor.content = meta.themeColor;
    }
  }, []);

  return null;
};
