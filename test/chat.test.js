'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const chat = require('../lib/chat');

test('sendText sends text with quoted message and unique mentions', async () => {
  let call;
  const sock = { async sendMessage(...args) { call = args; return 'sent'; } };
  const quoted = { key: { id: 'quoted' } };
  const result = await chat.sendText(sock, '123@s.whatsapp.net', 'Hola', {
    quoted,
    mentions: ['456@s.whatsapp.net', '456@s.whatsapp.net'],
    linkPreview: false,
  });
  assert.equal(result, 'sent');
  assert.equal(call[1].text, 'Hola');
  assert.deepEqual(call[1].mentions, ['456@s.whatsapp.net']);
  assert.equal(call[2].quoted, quoted);
  assert.equal(call[1].linkPreview, false);
  assert.throws(() => chat.sendText(sock, '123@s.whatsapp.net', ' '), TypeError);
  assert.throws(() => chat.sendText(sock, '123@s.whatsapp.net', 'Hola', { mentions: ['invalid'] }), TypeError);
});

test('sendReaction reacts to a message and supports removing the reaction', async () => {
  let call;
  const sock = { async sendMessage(...args) { call = args; } };
  const message = { key: { id: 'abc', remoteJid: '123@s.whatsapp.net' } };
  await chat.sendReaction(sock, '123@s.whatsapp.net', message, '🔥');
  assert.equal(call[1].react.text, '🔥');
  assert.equal(call[1].react.key, message.key);
  await chat.sendReaction(sock, '123@s.whatsapp.net', message, '');
  assert.equal(call[1].react.text, '');
  assert.throws(() => chat.sendReaction(sock, '123@s.whatsapp.net', {}, '🔥'), TypeError);
});

test('markMessageRead and sendPresence call the socket APIs', async () => {
  const calls = [];
  const sock = {
    async readMessages(keys) { calls.push(['read', keys]); },
    async sendPresenceUpdate(state, jid) { calls.push(['presence', state, jid]); },
  };
  const message = { key: { id: 'abc', remoteJid: '123@s.whatsapp.net' } };
  assert.equal(await chat.markMessageRead(sock, message), true);
  assert.deepEqual(calls[0], ['read', [message.key]]);
  assert.equal(await chat.sendPresence(sock, '123@s.whatsapp.net', 'recording'), true);
  assert.deepEqual(calls[1], ['presence', 'recording', '123@s.whatsapp.net']);
  await assert.rejects(() => chat.sendPresence(sock, '123@s.whatsapp.net', 'typing'), TypeError);
});
