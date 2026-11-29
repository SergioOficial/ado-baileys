'use strict';

const { randomBytes } = require('node:crypto');

function readVarintAt(buf, pos) {
  let result = 0;
  let shift = 0;
  while (pos < buf.length) {
    const byte = buf[pos++];
    result += (byte & 0x7f) * 2 ** shift;
    if (!(byte & 0x80)) return [result, pos];
    shift += 7;
    if (shift > 63) break;
  }
  return [null, pos];
}

function findLengthFields(buf, start, end, field) {
  const found = [];
  let pos = start;
  while (pos < end) {
    const [tag, afterTag] = readVarintAt(buf, pos);
    if (tag === null) break;
    pos = afterTag;
    const wire = tag % 8;
    const number = Math.floor(tag / 8);
    if (wire === 0) {
      const [, next] = readVarintAt(buf, pos);
      if (next <= pos) break;
      pos = next;
    } else if (wire === 1) {
      pos += 8;
    } else if (wire === 5) {
      pos += 4;
    } else if (wire === 2) {
      const [length, next] = readVarintAt(buf, pos);
      if (length === null || next <= pos) break;
      pos = next;
      if (number === field && pos + length <= end) found.push([pos, pos + length]);
      pos += length;
    } else {
      break;
    }
  }
  return found;
}

function getReaderSpan(reader, length) {
  if (reader && typeof reader === 'object' && reader.buf && typeof reader.pos === 'number') {
    return {
      buf: reader.buf,
      start: reader.pos,
      end: length === undefined ? reader.len : reader.pos + length,
    };
  }
  if (reader instanceof Uint8Array) {
    return { buf: reader, start: 0, end: length === undefined ? reader.length : length };
  }
  return null;
}

function unwrapMessageContainer(raw) {
  let current = raw;
  for (let i = 0; i < 6 && current; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.viewOnceMessage?.message ||
      current.documentWithCaptionMessage?.message;
    if (!next) break;
    current = next;
  }
  return current || {};
}

/**
 * Adds WhatsApp's Audio Sticker protobuf fields to the Baileys proto instance.
 * It is idempotent and must be called before decoding or relaying audio stickers.
 */
function patchAudioStickerProto(proto) {
  const Message = proto?.Message;
  if (!Message) throw new TypeError('Se requiere una instancia proto.Message válida.');
  if (Message.__adoAudioStickerPatchedV1) return false;

  const StickerMessage = Message.StickerMessage;
  if (StickerMessage && typeof StickerMessage.encode === 'function') {
    const originalEncode = StickerMessage.encode;
    StickerMessage.encode = function (message, writer) {
      const audioMessage = message?.audioMessage;
      if (audioMessage) delete message.audioMessage;
      let output;
      try {
        output = originalEncode.call(this, message, writer);
      } finally {
        if (audioMessage) message.audioMessage = audioMessage;
      }
      if (audioMessage && Message.AudioMessage) {
        Message.AudioMessage.encode(audioMessage, output.uint32(210).fork()).ldelim();
      }
      return output;
    };

    if (typeof StickerMessage.fromObject === 'function') {
      const originalFromObject = StickerMessage.fromObject;
      StickerMessage.fromObject = function (object) {
        const result = originalFromObject.call(this, object);
        if (object?.audioMessage) {
          result.audioMessage = Message.AudioMessage?.fromObject
            ? Message.AudioMessage.fromObject(object.audioMessage)
            : object.audioMessage;
        }
        return result;
      };
    }

    if (typeof StickerMessage.decode === 'function' && Message.AudioMessage) {
      const originalDecode = StickerMessage.decode;
      StickerMessage.decode = function (reader, length, error) {
        const span = getReaderSpan(reader, length);
        const result = originalDecode.call(this, reader, length, error);
        try {
          if (span && result && !result.audioMessage) {
            const hits = findLengthFields(span.buf, span.start, span.end, 26);
            if (hits.length) {
              const [start, end] = hits[hits.length - 1];
              result.audioMessage = Message.AudioMessage.decode(span.buf.subarray(start, end));
            }
          }
          if (result?.audioMessage && typeof globalThis.__audioStickerRemember === 'function') {
            globalThis.__audioStickerRemember(result);
          }
        } catch {}
        return result;
      };
    }
  }

  if (typeof Message.encode === 'function') {
    const originalMessageEncode = Message.encode;
    Message.encode = function (message, writer) {
      const audioStickerMessage = message?.audioStickerMessage;
      if (!audioStickerMessage) return originalMessageEncode.call(this, message, writer);

      const hadSticker = Object.prototype.hasOwnProperty.call(message, 'stickerMessage');
      const hadAudioSticker = Object.prototype.hasOwnProperty.call(message, 'audioStickerMessage');
      const stickerMessage = message.stickerMessage;
      delete message.stickerMessage;
      delete message.audioStickerMessage;
      let output;
      try {
        output = originalMessageEncode.call(this, message, writer);
      } finally {
        if (hadSticker) message.stickerMessage = stickerMessage;
        if (hadAudioSticker) message.audioStickerMessage = audioStickerMessage;
      }
      if (Message.FutureProofMessage) {
        Message.FutureProofMessage.encode(audioStickerMessage, output.uint32(1074).fork()).ldelim();
      }
      return output;
    };
  }

  if (typeof Message.decode === 'function') {
    const originalMessageDecode = Message.decode;
    Message.decode = function (reader, length, error) {
      const span = getReaderSpan(reader, length);
      const result = originalMessageDecode.call(this, reader, length, error);
      try {
        const hasContent =
          result &&
          Object.keys(result).some(
            (key) => (key === 'conversation' || /Message$/.test(key)) && key !== 'senderKeyDistributionMessage',
          );
        if (span && result && !hasContent) {
          const hits = findLengthFields(span.buf, span.start, span.end, 134);
          if (hits.length) {
            const [start, end] = hits[hits.length - 1];
            const inner = findLengthFields(span.buf, start, end, 1);
            if (inner.length) {
              const [innerStart, innerEnd] = inner[inner.length - 1];
              result.audioStickerMessage = { message: Message.decode(span.buf.subarray(innerStart, innerEnd)) };
            }
          }
        }
      } catch {}
      return result;
    };
  }

  if (typeof Message.fromObject === 'function') {
    const originalFromObject = Message.fromObject;
    Message.fromObject = function (object) {
      const result = originalFromObject.call(this, object);
      if (object?.audioStickerMessage) {
        const inner = object.audioStickerMessage.message || object.audioStickerMessage;
        if (inner?.stickerMessage?.audioMessage) {
          inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        result.audioStickerMessage = { message: inner };
        delete result.stickerMessage;
        if (inner) Object.setPrototypeOf(result, inner);
      }
      return result;
    };
  }

  Message.__adoAudioStickerPatchedV1 = true;
  return true;
}

function getBaileys(injected) {
  if (injected) return injected;
  // Lazy load to keep the protobuf helper independently testable.
  return require('@whiskeysockets/baileys');
}

function buildQuotedContext(quotedMessage, jidNormalizedUser) {
  try {
    const key = quotedMessage?.key;
    if (!key?.id) return null;
    const content = unwrapMessageContainer(quotedMessage.message || {});
    const type = Object.keys(content).find((name) => name !== 'messageContextInfo' && content[name]);
    const participant = key.participant || quotedMessage.sender || key.remoteJid;
    const context = {
      stanzaId: key.id,
      participant: typeof jidNormalizedUser === 'function' ? jidNormalizedUser(participant) : participant,
    };
    if (type) {
      const inner = content[type];
      const copy = inner && typeof inner === 'object' ? { ...inner } : inner;
      if (copy && typeof copy === 'object') delete copy.contextInfo;
      context.quotedMessage = { [type]: copy };
    }
    if (key.remoteJid && quotedMessage.chat && key.remoteJid !== quotedMessage.chat) {
      context.remoteJid = key.remoteJid;
    }
    return context;
  } catch {
    return null;
  }
}

/**
 * Uploads and relays a sticker carrying an audioMessage using the patched
 * WhatsApp protobuf schema. options: { isAnimated, quotedMessage, messageSecret, baileys }.
 */
async function sendAudioStickerMessage(sock, jid, stickerBuffer, audioMessage, options = {}) {
  if (!sock || typeof sock.relayMessage !== 'function' || typeof sock.waUploadToServer !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con relayMessage() y waUploadToServer().');
  }
  if (typeof jid !== 'string' || !jid) throw new TypeError('jid debe ser un identificador válido.');
  if (!Buffer.isBuffer(stickerBuffer) || !stickerBuffer.length) {
    throw new TypeError('stickerBuffer debe ser un Buffer no vacío.');
  }
  if (!audioMessage || typeof audioMessage !== 'object') {
    throw new TypeError('audioMessage debe contener el audio preparado por Baileys.');
  }

  const baileys = getBaileys(options.baileys);
  patchAudioStickerProto(baileys.proto);
  if (typeof baileys.prepareWAMessageMedia !== 'function') {
    throw new TypeError('La versión de Baileys no ofrece prepareWAMessageMedia().');
  }

  const prepared = await baileys.prepareWAMessageMedia(
    { sticker: stickerBuffer, isAnimated: Boolean(options.isAnimated) },
    { upload: sock.waUploadToServer, jid },
  );
  if (!prepared?.stickerMessage) throw new Error('Baileys no pudo preparar el sticker.');
  prepared.stickerMessage.isAnimated = Boolean(options.isAnimated);
  prepared.stickerMessage.audioMessage = audioMessage;

  const quotedContext = options.quotedMessage
    ? buildQuotedContext(options.quotedMessage, baileys.jidNormalizedUser)
    : null;
  if (quotedContext) prepared.stickerMessage.contextInfo = quotedContext;

  const payload = {
    __proto__: prepared,
    audioStickerMessage: { message: prepared },
    ...(options.messageSecret === false ? {} : { messageContextInfo: { messageSecret: randomBytes(32) } }),
  };

  return sock.relayMessage(jid, payload, {});
}

module.exports = {
  patchAudioStickerProto,
  sendAudioStickerMessage,
};
