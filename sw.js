/*
 * V3KTOR — v3ktor.app has moved to v3ktor.org.
 * Copyright (C) 2026 Tobie David. SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This worker replaces the one that kept the app offline on v3ktor.app. It removes that offline copy and itself, then reloads
 * any open page, so the next thing a visitor (or an installed copy) gets is the page that sends them to v3ktor.org.
 * v3ktor.org has its own offline copy of the instrument; it does not use this file.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch (err) {}
    try { await self.registration.unregister(); } catch (err) {}
    try { const cs = await self.clients.matchAll({ type: 'window' }); cs.forEach((c) => { try { c.navigate(c.url); } catch (err) {} }); } catch (err) {}
  })());
});
