const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('lpTrial',Object.freeze({
 status:()=>ipcRenderer.invoke('lp:trial:status'),
 activate:(token)=>ipcRenderer.invoke('lp:trial:activate',token),
 read:()=>ipcRenderer.invoke('lp:trial:read'),
 commit:(expected,parts,sale)=>ipcRenderer.invoke('lp:trial:commit',expected,parts,sale??null),
 quotesRead:()=>ipcRenderer.sendSync('lp:trial:quotes:read'),
 quotesWrite:quotes=>ipcRenderer.sendSync('lp:trial:quotes:write',quotes)
}));
