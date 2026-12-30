const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('lpDesktopStorage',Object.freeze({
  read:()=>ipcRenderer.invoke('lp:storage:read'),
  init:(snapshot)=>ipcRenderer.invoke('lp:storage:init',snapshot),
  commit:(expected,parts,sale)=>ipcRenderer.invoke('lp:storage:commit',expected,parts,sale??null),
  sessionLoad:()=>ipcRenderer.invoke('lp:session:load'),
  sessionSave:(token)=>ipcRenderer.invoke('lp:session:save',token??null),
  testMode:process.argv.includes('--lp-storage-smoke')
}));
