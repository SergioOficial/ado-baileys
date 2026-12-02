'use strict';

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'editedMessage',
];

function unwrapMessage(message, maxDepth = 10) {
  let current = message;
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

  const poll = content.pollUpdateMessage?.vote?.selectedOptions;
  if (Array.isArray(poll) && poll.length) return poll.map((value) => Buffer.from(value).toString('hex')).join(',');
  return '';
}

module.exports = { unwrapMessage, getMessageType, getMessageText };
