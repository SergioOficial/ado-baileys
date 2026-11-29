'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { patchAudioStickerProto, sendAudioStickerMessage } = require('../lib/audio-sticker');

function makeProto() {
  const calls = [];
  const writer = {
    uint32(value) {
      calls.push(['uint32', value]);
      return this;
    },
    fork() {
      calls.push(['fork']);
      return this;
    },
    ldelim() {
      calls.push(['ldelim']);
      return this;
    },
  };
  const Message = {
    encode(message, output = writer) {
      calls.push(['message-encode', { ...message }]);
      return output;
    },
    fromObject(object) { return { ...object }; },
    StickerMessage: {
      encode(message, output = writer) {
        calls.push(['sticker-encode', { ...message }]);
        return output;
      },
      fromObject(object) { return { ...object }; },
    },
    AudioMessage: {
      encode(message, output) { calls.push(['audio-encode', message]); return output; },
      fromObject(object) { return { ...object }; },
    },
    FutureProofMessage: {
      encode(message, output) { calls.push(['future-encode', message]); return output; },
    },
  };
  return { proto: { Message }, calls, writer };
}

test('patchAudioStickerProto is idempotent and serializes sticker audio fields', () => {
  const { proto, calls, writer } = makeProto();
  assert.equal(patchAudioStickerProto(proto), true);
  assert.equal(patchAudioStickerProto(proto), false);

  const audioMessage = { seconds: 8, ptt: true };
  const sticker = { isAnimated: true, audioMessage };
  const stickerResult = proto.Message.StickerMessage.encode(sticker, writer);
  assert.equal(stickerResult, writer);
  assert.equal(sticker.audioMessage, audioMessage);
  assert.deepEqual(calls.find((call) => call[0] === 'sticker-encode')[1], { isAnimated: true });
  assert.ok(calls.some((call) => call[0] === 'audio-encode'));

  const wrapped = { stickerMessage: { sticker: true }, audioStickerMessage: { message: { stickerMessage: {} } } };
  proto.Message.encode(wrapped, writer);
  assert.deepEqual(wrapped.stickerMessage, { sticker: true });
  assert.ok(wrapped.audioStickerMessage);
  assert.ok(calls.some((call) => call[0] === 'future-encode'));
});

test('sendAudioStickerMessage prepares and relays the Audio Sticker wrapper', async () => {
  const { proto } = makeProto();
  let sent;
  const sock = {
    waUploadToServer() {},
    async relayMessage(jid, payload, options) { sent = { jid, payload, options }; return 'sent'; },
  };
  const baileys = {
    proto,
    async prepareWAMessageMedia(content, upload) {
      assert.equal(content.isAnimated, true);
      assert.equal(upload.jid, '123@s.whatsapp.net');
      return { stickerMessage: { mimetype: 'image/webp' } };
    },
    jidNormalizedUser(value) { return value; },
  };
  const result = await sendAudioStickerMessage(
    sock,
    '123@s.whatsapp.net',
    Buffer.from('webp'),
    { seconds: 4, ptt: true },
    { isAnimated: true, baileys },
  );
  assert.equal(result, 'sent');
  assert.equal(sent.jid, '123@s.whatsapp.net');
  assert.equal(sent.payload.audioStickerMessage.message.stickerMessage.audioMessage.seconds, 4);
  assert.equal(sent.payload.audioStickerMessage.message.stickerMessage.isAnimated, true);
  assert.equal(sent.options && Object.keys(sent.options).length, 0);
});

test('sendAudioStickerMessage validates socket and payload', async () => {
  await assert.rejects(() => sendAudioStickerMessage({}, 'x', Buffer.from('x'), {}), TypeError);
  await assert.rejects(() => sendAudioStickerMessage({
    waUploadToServer() {}, relayMessage() {},
  }, '', Buffer.from('x'), {}), TypeError);
  await assert.rejects(() => sendAudioStickerMessage({
    waUploadToServer() {}, relayMessage() {},
  }, 'x', Buffer.alloc(0), {}), TypeError);
});
