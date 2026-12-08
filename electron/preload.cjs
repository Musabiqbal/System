const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('systemDesktop', {
  isDesktopApp: true,
  platform: process.platform,
});
