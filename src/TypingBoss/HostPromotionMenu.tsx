import React,{useState} from 'react';
import {Alert,Box,Button,Dialog,DialogActions,DialogContent,DialogTitle,Stack,TextField,Typography} from '@mui/material';
import {renameTypingBossPlayer,setTypingBossPlayerPromotion} from './api';
import {JOIN_NAME_MAX_LENGTH} from './joinNames';
import {TypingBossSessionSnapshot,TypingBossPromotionLevel} from './types';
import {promotionLevel} from './promotion';

export default function HostPromotionMenu({session,hostToken,onUpdate}:{session:TypingBossSessionSnapshot;hostToken:string;onUpdate:(session:TypingBossSessionSnapshot)=>void}) {
  const [open,setOpen]=useState(false);
  const [password,setPassword]=useState('');
  const [pending,setPending]=useState<string|null>(null);
  const [names,setNames]=useState<Record<string,string>>({});
  const [error,setError]=useState('');
  async function updatePlayer(code:string,update:()=>Promise<{session:TypingBossSessionSnapshot}>,fallback:string) {
    setPending(code);setError('');
    try {
      const result=await update();
      onUpdate(result.session);
    } catch(caught) {
      setError(caught instanceof Error?caught.message:fallback);
    } finally {setPending(null);}
  }

  function saveName(code:string,name:string) {
    return updatePlayer(code,async()=>{
      const result=await renameTypingBossPlayer(session.id,hostToken,code,name);
      setNames(previous=>{
        const next={...previous};
        delete next[code];
        return next;
      });
      return result;
    },'Could not save the player name. Try again.');
  }
  const renameDisabled=pending!==null || ['closed','expired'].includes(session.status);
  return <>
    <Box sx={{position:'fixed',top:12,right:12,zIndex:1200}}>
      <Button variant="contained" onClick={()=>setOpen(true)} aria-haspopup="dialog">Player promotions</Button>
    </Box>
    <Dialog open={open} onClose={()=>setOpen(false)} fullWidth maxWidth="sm" aria-labelledby="player-promotions-title">
      <DialogTitle id="player-promotions-title">Player promotions</DialogTitle>
      <DialogContent dividers>
        <TextField fullWidth type="password" label="Promotion password" value={password} onChange={e=>setPassword(e.target.value)} sx={{mb:2}} autoComplete="off"/>
        <Typography variant="body2" sx={{mb:2}}>Promoted gives 2× damage. Double Promoted gives an upgraded appearance with normal damage.</Typography>
        {error && <Alert severity="error" sx={{mb:2}}>{error}</Alert>}
        {!session.players.length && <Typography>No players have joined yet.</Typography>}
        <Stack spacing={1}>
          {session.players.map(player=>{
            const name=names[player.code] ?? player.name;
            const trimmed=name.trim().replace(/\s+/g,' ');
            const canSave=!renameDisabled && Boolean(trimmed) && trimmed!==player.name;
            return <Stack key={player.code} direction={{xs:'column',sm:'row'}} alignItems={{xs:'stretch',sm:'center'}} spacing={2}>
              <Box component="form" onSubmit={event=>{event.preventDefault();if(canSave)void saveName(player.code,trimmed);}}
                sx={{display:'flex',alignItems:'center',gap:1,flex:1,minWidth:0}}>
                <TextField fullWidth size="small" label="Player name" value={name} disabled={renameDisabled}
                  inputProps={{maxLength:JOIN_NAME_MAX_LENGTH,'aria-label':`Player name for ${player.name}`}}
                  onChange={event=>{
                    const value=event.target.value;
                    setNames(previous=>({...previous,[player.code]:value}));
                  }}/>
                <Button type="submit" variant="outlined" disabled={!canSave} sx={{flexShrink:0}}>Save name</Button>
              </Box>
              <TextField select size="small" label="Promotion" value={promotionLevel(player)} disabled={pending!==null || !['setup','active'].includes(session.status)}
                SelectProps={{native:true}} InputLabelProps={{shrink:true}} inputProps={{'aria-label':`Promotion for ${player.name}`}} sx={{minWidth:155}}
                onChange={event=>{
                  const level=Number(event.target.value) as TypingBossPromotionLevel;
                  void updatePlayer(player.code,()=>setTypingBossPlayerPromotion(session.id,hostToken,player.code,level,password),'Could not update promotion. Try again.');
                }}>
                <option value={0}>Normal</option><option value={1}>Promoted</option><option value={2}>Double Promoted</option>
              </TextField>
            </Stack>;
          })}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={()=>setOpen(false)}>Close</Button></DialogActions>
    </Dialog>
  </>;
}
