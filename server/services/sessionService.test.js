const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const Session = require('../models/Session');
const { rotateSession, revokeRefreshSession, clearSessionCookie } = require('./sessionService');

test('a refresh token is consumed atomically and cannot be reused', async t => {
 const originalUpdate = Session.findOneAndUpdate, oldSecret = process.env.JWT_SECRET;
 process.env.JWT_SECRET = 'test-session-secret'; let used = false;
 Session.findOneAndUpdate = async (query, update) => { assert.equal(query.refreshTokenHash, crypto.createHash('sha256').update('old-refresh').digest('hex')); if (used) return null; used = true; assert.notEqual(update.$set.refreshTokenHash, query.refreshTokenHash); return { user: '000000000000000000000001', _id: '000000000000000000000002' }; };
 t.after(() => { Session.findOneAndUpdate = originalUpdate; if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret; });
 let replacement; const response = { cookie: (name, value) => { replacement = value; } }, req = { cookies: { sox_refresh: 'old-refresh' } };
 const first = await rotateSession(req, response); assert.ok(first.token); assert.ok(replacement); assert.equal(first.session._id, '000000000000000000000002');
 assert.equal(await rotateSession(req, response), null);
});

test('logout revokes the refresh cookie and sends an expired cookie', async t => {
 const originalUpdate = Session.updateOne; let query;
 Session.updateOne = async value => { query = value; };
 const app = express(); app.use(cookieParser()); app.post('/logout', async (req, res) => { await revokeRefreshSession(req); clearSessionCookie(res); res.sendStatus(204); });
 const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
 t.after(async () => { Session.updateOne = originalUpdate; await new Promise(resolve => server.close(resolve)); });
 const response = await fetch(`http://127.0.0.1:${server.address().port}/logout`, { method: 'POST', headers: { Cookie: 'sox_refresh=old-refresh' } });
 assert.equal(response.status, 204);
 assert.equal(query.refreshTokenHash, crypto.createHash('sha256').update('old-refresh').digest('hex'));
 assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i);
 assert.doesNotMatch(response.headers.get('set-cookie'), /Max-Age=2592000/i);
});
