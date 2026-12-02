'use strict';

const MEDIA_TYPES = new Set(['image', 'video', 'audio', 'sticker', 'document']);

function findMediaMessage(message) {
  const { unwrapMessage } = require('./messages');
  const content = unwrapMessage(message);
  const type = Object.keys(content).find((key) => MEDIA_TYPES.has(key.replace(/Message$/, '')) && content[key]);
  return type ? { type: type.replace(/Message$/, ''), content: content[type] } : null;
}

async function downloadMediaBuffer(message, options = {}) {
  const baileys = options.baileys || require('@whiskeysockets/baileys');
  if (typeof baileys.downloadContentFromMessage !== 'function') {
    throw new TypeError('Baileys debe ofrecer downloadContentFromMessage().');
  }
  const media = findMediaMessage(message);
  if (!media) throw new TypeError('El mensaje no contiene multimedia compatible.');

  const stream = await baileys.downloadContentFromMessage(media.content, media.type);
  const chunks = [];
  let total = 0;
  const maxBytes = Number.isSafeInteger(options.maxBytes) && options.maxBytes > 0
    ? options.maxBytes
    : 50 * 1024 * 1024;

  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) throw new RangeError(`El archivo supera el límite de ${maxBytes} bytes.`);
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, total);
}

async function sendMediaBuffer(sock, jid, buffer, options = {}) {
  if (!sock || typeof sock.sendMessage !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con sendMessage().');
  }
  if (typeof jid !== 'string' || !jid) throw new TypeError('jid debe ser válido.');
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new TypeError('buffer debe ser un Buffer no vacío.');

  const type = options.type || 'document';
  if (!MEDIA_TYPES.has(type)) throw new TypeError('type debe ser image, video, audio, sticker o document.');
  const content = { mimetype: options.mimetype };
  if (type === 'image' || type === 'video') content.caption = options.caption || '';
  if (type === 'audio') content.ptt = Boolean(options.ptt);
  if (type === 'document') content.fileName = options.fileName || 'archivo';
  content[type] = buffer;
  if (!content.mimetype) delete content.mimetype;

  return sock.sendMessage(jid, content, options.quoted ? { quoted: options.quoted } : {});
}

module.exports = { findMediaMessage, downloadMediaBuffer, sendMediaBuffer };
