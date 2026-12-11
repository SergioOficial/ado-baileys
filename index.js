
const baileys = require('@whiskeysockets/baileys');

const stickerUtils = require('./lib/sticker');
const audioStickerUtils = require('./lib/audio-sticker');
const buttonsUtils = require('./lib/buttons.js');
const messageUtils = require('./lib/messages');
const mediaUtils = require('./lib/media');
const groupUtils = require('./lib/group');
const extrasUtils = require('./lib/extras');
const chatUtils = require('./lib/chat');

module.exports = {
    ...baileys,
    default: baileys.default,
    ...stickerUtils,
    ...audioStickerUtils,
    ...buttonsUtils,
    ...messageUtils,
    ...mediaUtils,
    ...groupUtils,
    ...extrasUtils,
    ...chatUtils
};
