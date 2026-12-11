'use strict';

function assertSocket(sock) {
  if (!sock || typeof sock.sendMessage !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con sendMessage().');
  }
}

function assertJid(jid) {
  if (typeof jid !== 'string' || !jid.trim()) {
    throw new TypeError('jid debe ser un identificador de chat válido.');
  }
}

function sendText(sock, jid, text, options = {}) {
  assertSocket(sock);
  assertJid(jid);
  if (typeof text !== 'string' || !text.trim()) {
    throw new TypeError('text debe ser un texto no vacío.');
  }

  const content = { text };
  if (Array.isArray(options.mentions) && options.mentions.length) {
    if (options.mentions.some((mention) => typeof mention !== 'string' || !mention.includes('@'))) {
      throw new TypeError('mentions debe contener JID válidos.');
    }
    content.mentions = [...new Set(options.mentions)];
  }
  if (options.linkPreview !== undefined) content.linkPreview = Boolean(options.linkPreview);

  const sendOptions = {};
  if (options.quoted) sendOptions.quoted = options.quoted;
  if (options.messageId) sendOptions.messageId = options.messageId;
  return sock.sendMessage(jid, content, sendOptions);
}

function sendReaction(sock, jid, message, reaction) {
  assertSocket(sock);
  assertJid(jid);
  if (!message?.key?.id || !message?.key?.remoteJid) {
    throw new TypeError('message debe ser un mensaje recibido con key.id y key.remoteJid.');
  }
  if (typeof reaction !== 'string') {
    throw new TypeError('reaction debe ser texto; usa una cadena vacía para quitar la reacción.');
  }
  return sock.sendMessage(jid, {
    react: {
      text: reaction,
      key: message.key,
    },
  });
}

async function markMessageRead(sock, message) {
  if (!sock || typeof sock.readMessages !== 'function') {
    throw new TypeError('sock debe ofrecer readMessages().');
  }
  if (!message?.key?.id || !message?.key?.remoteJid) {
    throw new TypeError('message debe incluir key.id y key.remoteJid.');
  }
  await sock.readMessages([message.key]);
  return true;
}

async function sendPresence(sock, jid, state = 'composing') {
  if (!sock || typeof sock.sendPresenceUpdate !== 'function') {
    throw new TypeError('sock debe ofrecer sendPresenceUpdate().');
  }
  assertJid(jid);
  if (!['composing', 'recording', 'paused'].includes(state)) {
    throw new TypeError('state debe ser composing, recording o paused.');
  }
  await sock.sendPresenceUpdate(state, jid);
  return true;
}

module.exports = {
  sendText,
  sendReaction,
  markMessageRead,
  sendPresence,
};
