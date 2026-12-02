# Utilidades de Ado-Baileys

Estas funciones se exportan desde la raíz del paquete y no sustituyen las exportaciones originales de Baileys.

## Mensajes

```js
const { unwrapMessage, getMessageText, getMessageType } = require('@ado/baileys');

const text = getMessageText(message);
const type = getMessageType(message);
const content = unwrapMessage(message);
```

- `unwrapMessage(message)`: desenvuelve mensajes ephemeral, view-once, edited y document-with-caption.
- `getMessageText(message)`: obtiene texto, captions, selección de botones, listas y respuestas native-flow.
- `getMessageType(message)`: devuelve el tipo de contenido, por ejemplo `imageMessage`.

## Multimedia

```js
const { downloadMediaBuffer, sendMediaBuffer } = require('@ado/baileys');

const buffer = await downloadMediaBuffer(message, { maxBytes: 25 * 1024 * 1024 });
await sendMediaBuffer(sock, jid, buffer, {
  type: 'image', // image | video | audio | sticker | document
  caption: 'Foto',
  mimetype: 'image/jpeg'
});
```

La descarga tiene un límite predeterminado de 50 MiB. Puedes cambiarlo con `maxBytes`. El helper devuelve un `Buffer`, útil para procesar el archivo o pasarlo a otra API.

## Grupos

```js
const { getGroupMetadata, getGroupAdmins, isGroupAdmin } = require('@ado/baileys');

const metadata = await getGroupMetadata(sock, jid);
const admins = await getGroupAdmins(sock, jid);
const allowed = await isGroupAdmin(sock, jid, participantJid);
```

Las funciones validan que el JID termine en `@g.us`.

## Mensajes extra

```js
const { sendPoll, sendLocation, sendContact } = require('@ado/baileys');

await sendPoll(sock, jid, '¿Qué prefieres?', ['A', 'B'], 1);
await sendLocation(sock, jid, 23.1136, -82.3666, {
  name: 'La Habana',
  address: 'Cuba'
});
await sendContact(sock, jid, {
  name: 'Ado Soporte',
  number: '+5355512345'
});
```

- `sendPoll(sock, jid, name, values, selectableCount, options)`
- `sendLocation(sock, jid, latitude, longitude, options)`
- `sendContact(sock, jid, { name, number }, options)`

Puedes pasar `{ quoted: message }` en las opciones de envío compatibles.

## Compatibilidad

- Node.js 20 o superior.
- CommonJS (`require`).
- Se mantienen las exportaciones originales de `@whiskeysockets/baileys`.
- Las funciones nuevas usan el socket existente; no crean conexiones ni guardan sesiones.
