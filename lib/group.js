'use strict';

function assertGroupJid(jid) {
  if (typeof jid !== 'string' || !jid.endsWith('@g.us')) {
    throw new TypeError('jid debe ser el identificador de un grupo (@g.us).');
  }
}

async function getGroupMetadata(sock, jid) {
  assertGroupJid(jid);
  if (!sock || typeof sock.groupMetadata !== 'function') {
    throw new TypeError('sock debe ofrecer groupMetadata().');
  }
  return sock.groupMetadata(jid);
}

async function getGroupAdmins(sock, jid) {
  const metadata = await getGroupMetadata(sock, jid);
  return (metadata.participants || [])
    .filter((participant) => participant.admin === 'admin' || participant.admin === 'superadmin')
    .map((participant) => participant.id);
}

async function isGroupAdmin(sock, jid, participantJid) {
  if (typeof participantJid !== 'string' || !participantJid) {
    throw new TypeError('participantJid debe ser válido.');
  }
  const admins = await getGroupAdmins(sock, jid);
  return admins.includes(participantJid);
}

module.exports = { getGroupMetadata, getGroupAdmins, isGroupAdmin };
