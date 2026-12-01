import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,Dialog,DialogActions,DialogContent,DialogTitle,TextField} from '@mui/material';

export function askPromotionPassword():Promise<string|null>{
  return new Promise(resolve=>{
    const node=document.createElement('div');document.body.appendChild(node);const root=createRoot(node);
    const finish=(value:string|null)=>{resolve(value);setTimeout(()=>{root.unmount();node.remove();},0);};
    function Prompt(){const [password,setPassword]=useState('');return <Dialog open onClose={()=>finish(null)} fullWidth maxWidth="xs"><form onSubmit={e=>{e.preventDefault();finish(password);}}><DialogTitle>Promotion password</DialogTitle><DialogContent><TextField autoFocus fullWidth margin="dense" type="password" label="Promotion password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="off"/></DialogContent><DialogActions><Button onClick={()=>finish(null)}>Cancel</Button><Button type="submit" disabled={!password}>Continue</Button></DialogActions></form></Dialog>;}
    root.render(<Prompt/>);
  });
}
