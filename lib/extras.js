'use strict';

function sendPoll(sock, jid, name, values, selectableCount = 1, options = {}) {
  if (!sock || typeof sock.sendMessage !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con sendMessage().');
  }
  if (typeof jid !== 'string' || !jid) throw new TypeError('jid debe ser válido.');
  if (typeof name !== 'string' || !name.trim()) throw new TypeError('name no puede estar vacío.');
  if (!Array.isArray(values) || values.length < 2 || values.some((value) => typeof value !== 'string' || !value.trim())) {
    throw new TypeError('values debe contener al menos dos opciones de texto.');
  }
  if (!Number.isInteger(selectableCount) || selectableCount < 1 || selectableCount > values.length) {
    throw new RangeError('selectableCount debe estar entre 1 y la cantidad de opciones.');
  }
  return sock.sendMessage(jid, {
    poll: { name: name.trim(), values, selectableCount },
    ...(options.messageSecret ? { messageSecret: options.messageSecret } : {}),
  });
}

function sendLocation(sock, jid, latitude, longitude, options = {}) {
  if (!sock || typeof sock.sendMessage !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con sendMessage().');
  }
  if (typeof jid !== 'string' || !jid) throw new TypeError('jid debe ser válido.');
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError('latitude debe estar entre -90 y 90.');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new RangeError('longitude debe estar entre -180 y 180.');
  return sock.sendMessage(jid, {
    location: {
      degreesLatitude: latitude,
      degreesLongitude: longitude,
      ...(options.name ? { name: options.name } : {}),
      ...(options.address ? { address: options.address } : {}),
    },
  }, options.quoted ? { quoted: options.quoted } : {});
}

function escapeVCard(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function sendContact(sock, jid, contact, options = {}) {
  if (!sock || typeof sock.sendMessage !== 'function') {
    throw new TypeError('sock debe ser un socket Baileys con sendMessage().');
  }
  if (typeof jid !== 'string' || !jid) throw new TypeError('jid debe ser válido.');
  if (!contact || typeof contact.name !== 'string' || !contact.name.trim() || typeof contact.number !== 'string' || !contact.number.trim()) {
    throw new TypeError('contact debe incluir name y number como texto.');
  }
  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCard(contact.name)}`,
    `TEL;type=CELL;type=VOICE;waid=${contact.number.replace(/\\D/g, '')}:${escapeVCard(contact.number)}`,
    'END:VCARD',
  ].join('\\n');
  return sock.sendMessage(jid, {
    contacts: { displayName: contact.name, contacts: [{ displayName: contact.name, vcard }] },
  }, options.quoted ? { quoted: options.quoted } : {});
}

module.exports = { sendPoll, sendLocation, sendContact };
