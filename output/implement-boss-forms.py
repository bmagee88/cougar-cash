from pathlib import Path
def edit(file,old,new):
 p=Path(file);s=p.read_text(encoding='utf-8')
 if old not in s: raise Exception('missing anchor '+file+' '+old[:60])
 p.write_text(s.replace(old,new,1),encoding='utf-8')
edit('src/TypingBoss/types.ts','export interface TypingBossBoss {','export interface TypingBossBoss {\n  formStage?:number;')
edit('server/appServer.js','function requireTypingBossCreationPassword(res,value) {',"""function requirePromotionPassword(res,value) {
  if(require('./bossForms').passwordMatches(value))return true;
  sendError(res,403,'Incorrect promotion password.');return false;
}
function requireTypingBossCreationPassword(res,value) {""")
edit('server/appServer.js',"if(!requireTypingBossCreationPassword(res,body.password))return;","if(!requirePromotionPassword(res,body.password))return;")
anchor="async function handleHostPlayerPromotion(req,res,session,url) {"
p=Path('server/appServer.js');s=p.read_text(encoding='utf-8');idx=s.index(anchor);end=s.index('async function handleChangeTypingBoss',idx);chunk=s[idx:end];chunk=chunk.replace("if(!requireTypingBossHost(res,session,auth))return;","if(!requireTypingBossHost(res,session,auth))return;\n  if(!requirePromotionPassword(res,body.password))return;",1);s=s[:idx]+chunk+s[end:];p.write_text(s,encoding='utf-8')
edit('server/appServer.js','  const now = Date.now();\n  const timeLimitSeconds = body.timeLimitSeconds',"""  const forms=require('./bossForms');
  const formStage=forms.level(session.boss,body.formStage);
  if(![0,1,2].includes(formStage)){sendError(res,400,'Choose Child, Juvenile or Adult.');return;}
  if(session.mode==='proportional' && formStage>0 && !requirePromotionPassword(res,body.promotionPassword))return;
  session.boss.formStage=formStage;
  if(forms.names[session.boss.id])session.boss.name=forms.names[session.boss.id][formStage];
  const now = Date.now();
  const timeLimitSeconds = body.timeLimitSeconds""")
edit('server/proportionalBoss.js','const damageScale=ramp*windScale;',"const damageScale=ramp*windScale*(host?require('./bossForms').multiplier(session.boss):1);")
edit('src/TypingBoss/api.ts',"import {readDevicePromotion","import {askPromotionPassword} from './promotionPassword';\nimport {readDevicePromotion")
edit('src/TypingBoss/api.ts',"networkMode: BattleNetworkMode = 'lan') {","networkMode: BattleNetworkMode = 'lan', formStage?:number) {\n  const stage=formStage ?? 2;\n  const promotionPassword=stage>0?await askPromotionPassword():undefined;\n  if(stage>0 && promotionPassword===null)throw new Error('Start cancelled.');")
edit('src/TypingBoss/api.ts','timeLimitSeconds, networkMode },','timeLimitSeconds, networkMode, formStage, promotionPassword },')
edit('src/TypingBoss/api.ts','promotion:TypingBossPromotionLevel|boolean) {','promotion:TypingBossPromotionLevel|boolean,password?:string) {')
edit('src/TypingBoss/api.ts','json:{hostToken,playerCode,promotionLevel,promoted:promotionLevel===1}','json:{hostToken,playerCode,promotionLevel,password,promoted:promotionLevel===1}')
edit('src/TypingBoss/HostPromotionMenu.tsx',"const [open,setOpen]=useState(false);","const [open,setOpen]=useState(false);\n  const [password,setPassword]=useState('');")
edit('src/TypingBoss/HostPromotionMenu.tsx','session.id,hostToken,code,level);','session.id,hostToken,code,level,password);')
edit('src/TypingBoss/HostPromotionMenu.tsx','<DialogContent dividers>','<DialogContent dividers>\n        <TextField fullWidth type="password" label="Promotion password" value={password} onChange={e=>setPassword(e.target.value)} sx={{mb:2}} autoComplete="off"/>')
edit('src/TypingBoss/PromotionButton.tsx','label="Host password"','label="Promotion password"')
edit('src/TypingBoss/TypingBossApp.tsx',"const [networkMode, setNetworkMode] = useState<'lan'|'wan'>('lan');","const [networkMode, setNetworkMode] = useState<'lan'|'wan'>('lan');\n  const [bossFormStage,setBossFormStage]=useState(0);")
edit('src/TypingBoss/TypingBossApp.tsx','teamMode, selectedTimeLimit, networkMode)','teamMode, selectedTimeLimit, networkMode, [\'kraken\',\'giantSandWyrm\'].includes(session.boss.id)?bossFormStage:session.boss.id===\'emberWhelp\'?0:session.boss.id===\'cindermaw\'?1:2)')
edit('src/TypingBoss/TypingBossApp.tsx','      <Button component={RouterLink} to="/typing-boss" startIcon={<HomeIcon />} sx={{ mb: 2, alignSelf: "flex-start" }}>Main menu</Button>',"""      {session.mode==='proportional' && ['kraken','giantSandWyrm'].includes(session.boss.id) && <TextField select label="Boss form" value={bossFormStage} disabled={session.status!=='setup'||busy} onChange={e=>setBossFormStage(Number(e.target.value))} SelectProps={{native:true}} sx={{minWidth:240,mb:2}}>
        {(session.boss.id==='kraken'?['Tidelet · Child · Normal damage','Stormcoil · Juvenile · ×2 damage','Abyssal Kraken · Adult · Normal damage']:['Duneling · Child · Normal damage','Dunereaver · Juvenile · ×2 damage','Giant Sand Wyrm · Adult · Normal damage']).map((name,index)=><option key={index} value={index}>{name}</option>)}
      </TextField>}
      <Button component={RouterLink} to="/typing-boss" startIcon={<HomeIcon />} sx={{ mb: 2, alignSelf: "flex-start" }}>Main menu</Button>""")
edit('src/TypingBoss/DragonCombatSprite.tsx',"import visualRegistration","import BossFormSprite from './BossFormSprite';\nimport visualRegistration")
edit('src/TypingBoss/DragonCombatSprite.tsx',"  return props.bossId==='giantSandWyrm'?","  if(props.bossState && (props.bossState.formStage===0 || props.bossState.formStage===1) && ['kraken','giantSandWyrm'].includes(props.bossId))return <BossFormSprite boss={props.bossState} pose={props.pose} width={props.width} clock={props.clock} cast={props.krakenCast} inspectFrame={props.inspectFrame}/>;\n  return props.bossId==='giantSandWyrm'?")
