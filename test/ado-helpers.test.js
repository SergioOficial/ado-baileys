'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const messages = require('../lib/messages');
const media = require('../lib/media');
const groups = require('../lib/group');
const extras = require('../lib/extras');

test('message helpers unwrap wrappers and read text and button replies', () => {
  const wrapped = { ephemeralMessage: { message: { extendedTextMessage: { text: 'hola' } } } };
  assert.equal(messages.getMessageText(wrapped), 'hola');
  assert.equal(messages.getMessageText({ key: { id: '1' }, message: wrapped }), 'hola');
  assert.equal(messages.getMessageType(wrapped), 'extendedTextMessage');
  assert.deepEqual(messages.unwrapMessage({ viewOnceMessageV2: { message: { conversation: 'ok' } } }), { conversation: 'ok' });
  assert.equal(messages.getMessageText({ interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'seleccionado' }) } } }), 'seleccionado');
});

test('message helpers identify chat, sender, group, own and media messages', () => {
  const groupMessage = {
    key: { remoteJid: '123@g.us', participant: '456@s.whatsapp.net', fromMe: false },
    message: { imageMessage: { caption: 'foto' } },
  };
  assert.equal(messages.getChatJid(groupMessage), '123@g.us');
  assert.equal(messages.getSenderJid(groupMessage), '456@s.whatsapp.net');
  assert.equal(messages.isGroupMessage(groupMessage), true);
  assert.equal(messages.isFromMe(groupMessage), false);
  assert.equal(messages.isMediaMessage(groupMessage), true);
  assert.equal(messages.getMessageText(groupMessage), 'foto');
  assert.equal(messages.isFromMe({ key: { fromMe: true } }), true);
  assert.equal(messages.isGroupMessage({ key: { remoteJid: '123@s.whatsapp.net' } }), false);
  assert.equal(messages.isMediaMessage({ message: { conversation: 'hola' } }), false);
});

test('getQuotedMessage extracts quoted message and its sender metadata', () => {
  const message = {
    key: { remoteJid: '123@g.us', participant: '456@s.whatsapp.net' },
    message: {
      extendedTextMessage: {
        text: 'respuesta',
        contextInfo: {
          stanzaId: 'quoted-id',
          participant: '789@s.whatsapp.net',
          quotedMessage: { conversation: 'mensaje citado' },
        },
      },
    },
  };
  const quoted = messages.getQuotedMessage(message);
  assert.equal(quoted.message.conversation, 'mensaje citado');
  assert.equal(quoted.key.id, 'quoted-id');
  assert.equal(quoted.key.participant, '789@s.whatsapp.net');
  assert.equal(messages.getQuotedMessage({ message: { conversation: 'sin cita' } }), null);
});

test('media helpers identify and download a bounded media stream', async () => {
  const message = { message: { imageMessage: { mimetype: 'image/jpeg' } } };
  assert.equal(media.findMediaMessage(message).type, 'image');
  const buffer = await media.downloadMediaBuffer(message, {
    maxBytes: 10,
    baileys: { async downloadContentFromMessage() { return (async function* () { yield Buffer.from('ima'); yield Buffer.from('gen'); })(); } },
  });
  assert.equal(buffer.toString(), 'imagen');
  await assert.rejects(() => media.downloadMediaBuffer(message, {
    maxBytes: 2,
    baileys: { async downloadContentFromMessage() { return (async function* () { yield Buffer.from('large'); })(); } },
  }), RangeError);
});

test('sendMediaBuffer validates and sends the requested media type', async () => {
  let sent;
  const result = await media.sendMediaBuffer({ async sendMessage(...args) { sent = args; return 'ok'; } }, '123@s.whatsapp.net', Buffer.from('x'), { type: 'audio', ptt: true });
  assert.equal(result, 'ok');
  assert.equal(sent[1].audio.toString(), 'x');
  assert.equal(sent[1].ptt, true);
  await assert.rejects(() => media.sendMediaBuffer({}, 'x', Buffer.from('x')), TypeError);
});

test('group helpers return admins and validate group JIDs', async () => {
  const sock = { async groupMetadata() { return { participants: [
    { id: 'a', admin: 'admin' }, { id: 'b', admin: null }, { id: 'c', admin: 'superadmin' },
  ] }; } };
  assert.deepEqual(await groups.getGroupAdmins(sock, '123@g.us'), ['a', 'c']);
  assert.equal(await groups.isGroupAdmin(sock, '123@g.us', 'c'), true);
  await assert.rejects(() => groups.getGroupMetadata(sock, '123@s.whatsapp.net'), TypeError);
});

test('extras send polls, locations and contacts with validation', async () => {
  const sent = [];
  const sock = { async sendMessage(...args) { sent.push(args); return args; } };
  await extras.sendPoll(sock, '123@g.us', 'Encuesta', ['Sí', 'No'], 1);
  await extras.sendLocation(sock, '123@s.whatsapp.net', 23.1, -82.3);
  await extras.sendContact(sock, '123@s.whatsapp.net', { name: 'Ado', number: '+5355512345' });
  assert.ok(sent[0][1].poll);
  assert.equal(sent[1][1].location.degreesLatitude, 23.1);
  assert.match(sent[2][1].contacts.contacts[0].vcard, /FN:Ado/);
  assert.throws(() => extras.sendPoll(sock, 'x', 'Pregunta', ['Solo una']), TypeError);
  assert.throws(() => extras.sendLocation(sock, 'x', 100, 0), RangeError);
});
