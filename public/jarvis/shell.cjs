// All that is inside the Jarvis app itself: it starts the files in ~/Jarvis/app. So an update changes those and not the app,
// and the laptop keeps the permissions it gave (microphone, screen).
const { homedir } = require('node:os');
const { join } = require('node:path');
require(join(homedir(), 'Jarvis', 'app', 'main.cjs'));
