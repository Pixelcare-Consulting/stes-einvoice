'use strict';

/**
 * Token-based SSE hub for inbound LHDN refresh. Buffered so POST can emit
 * before the client EventSource connects; clients receive replay on connect.
 */

const MAX_BUFFER = 400;

/** @type {Map<string, { lines: Array<{ message: string, level: string, t: number }>, subscribers: Set<import('http').ServerResponse>, done: boolean }>} */
const stores = new Map();

function ensureStore(token) {
    if (!stores.has(token)) {
        stores.set(token, { lines: [], subscribers: new Set(), done: false });
    }
    return stores.get(token);
}

/**
 * @param {string} token
 * @param {string} message
 * @param {'info'|'warn'|'error'} [level]
 */
function push(token, message, level = 'info') {
    if (!token || typeof message !== 'string') {
        return;
    }
    const store = ensureStore(token);
    if (store.done) {
        return;
    }
    const entry = { message, level, t: Date.now() };
    store.lines.push(entry);
    if (store.lines.length > MAX_BUFFER) {
        store.lines.shift();
    }
    const payload = JSON.stringify({ type: 'line', message, level, t: entry.t });
    for (const res of store.subscribers) {
        try {
            res.write(`data: ${payload}\n\n`);
        } catch {
            store.subscribers.delete(res);
        }
    }
}

/**
 * @param {string} token
 * @param {object} [extra]
 */
function complete(token, extra = {}) {
    const store = stores.get(token);
    if (!store) {
        return;
    }
    store.done = true;
    const payload = JSON.stringify({ type: 'done', success: true, ...extra });
    for (const res of store.subscribers) {
        try {
            res.write(`data: ${payload}\n\n`);
            res.end();
        } catch {
            /* ignore */
        }
    }
    store.subscribers.clear();
    setTimeout(() => stores.delete(token), 120000);
}

/**
 * @param {string} token
 * @param {string} message
 */
function fail(token, message) {
    push(token, message, 'error');
    const store = stores.get(token);
    if (!store) {
        return;
    }
    store.done = true;
    const payload = JSON.stringify({ type: 'done', success: false, error: message });
    for (const res of store.subscribers) {
        try {
            res.write(`data: ${payload}\n\n`);
            res.end();
        } catch {
            /* ignore */
        }
    }
    store.subscribers.clear();
    setTimeout(() => stores.delete(token), 120000);
}

/**
 * Attach SSE client; replays buffer. Call on GET /documents/refresh-progress?token=
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} token
 */
function attachSse(req, res, token) {
    const store = ensureStore(token);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
    }

    for (const entry of store.lines) {
        const payload = JSON.stringify({
            type: 'line',
            message: entry.message,
            level: entry.level,
            t: entry.t
        });
        res.write(`data: ${payload}\n\n`);
    }

    if (store.done) {
        res.write(`data: ${JSON.stringify({ type: 'done', success: true })}\n\n`);
        res.end();
        return;
    }

    store.subscribers.add(res);

    const heartbeat = setInterval(() => {
        try {
            res.write(': ping\n\n');
        } catch {
            clearInterval(heartbeat);
        }
    }, 20000);

    const cleanup = () => {
        clearInterval(heartbeat);
        store.subscribers.delete(res);
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
}

module.exports = {
    push,
    complete,
    fail,
    attachSse
};
