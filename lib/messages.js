'use strict';

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'editedMessage',
];

const MEDIA_TYPES = new Set([
  'imageMessage',
  'videoMessage',
  'audioMessage',
  'documentMessage',
  'stickerMessage',
]);

function unwrapMessage(message, maxDepth = 10) {
  let current = message?.message && typeof message.message === 'object'
    ? message.message
    : message;
  for (let i = 0; i < maxDepth && current; i++) {
    const wrapper = WRAPPERS.find((key) => current[key]?.message);
    if (!wrapper) break;
    current = current[wrapper].message;
  }
  return current || {};
}

function getMessageType(message) {
  const content = unwrapMessage(message);
  return Object.keys(content).find((key) =>
    key !== 'messageContextInfo' && content[key] !== undefined && content[key] !== null
  ) || null;
}

function getMessageText(message) {
  const content = unwrapMessage(message);
  const text =
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.buttonsResponseMessage?.selectedDisplayText ||
    content.buttonsResponseMessage?.selectedButtonId ||
    content.templateButtonReplyMessage?.selectedDisplayText ||
    content.templateButtonReplyMessage?.selectedId ||
    content.listResponseMessage?.title ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId;

  if (typeof text === 'string' && text.trim()) return text;

  const paramsJson = content.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (typeof paramsJson === 'string') {
    try {
      const parsed = JSON.parse(paramsJson);
      const selected = parsed.id || parsed.row_id || parsed.selected_id || parsed.display_text;
      if (typeof selected === 'string') return selected;
    } catch {}
  }

  return '';
}

function getChatJid(message) {
  return typeof message?.key?.remoteJid === 'string' ? message.key.remoteJid : null;
}

function getSenderJid(message) {
  if (typeof message?.key?.participant === 'string') return message.key.participant;
  if (typeof message?.participant === 'string') return message.participant;
  const chat = getChatJid(message);
  if (chat?.endsWith('@s.whatsapp.net') || chat?.endsWith('@lid')) return chat;
  return null;
}

function isGroupMessage(message) {
  return Boolean(getChatJid(message)?.endsWith('@g.us'));
}

function isFromMe(message) {
  return message?.key?.fromMe === true;
}

function isMediaMessage(message) {
  return MEDIA_TYPES.has(getMessageType(message));
}

function getQuotedMessage(message) {
  const content = unwrapMessage(message);
  for (const value of Object.values(content)) {
    const context = value?.contextInfo;
    if (context?.quotedMessage) {
      return {
        key: {
          remoteJid: getChatJid(message),
          participant: context.participant || null,
          fromMe: false,
          id: context.stanzaId || null,
        },
        message: context.quotedMessage,
      };
    }
  }
  return null;
}

module.exports = {
  unwrapMessage,
  getMessageType,
  getMessageText,
  getChatJid,
  getSenderJid,
  isGroupMessage,
  isFromMe,
  isMediaMessage,
  getQuotedMessage,
};
