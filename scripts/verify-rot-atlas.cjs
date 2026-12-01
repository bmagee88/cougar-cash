const sharp=require('sharp'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
async function main(){
  const root=path.resolve(__dirname,'../public/assets/typing-boss/rot');
  const atlas=JSON.parse(await fs.readFile(path.join(root,'atlas.json'),'utf8'));
  const {cell,padding,columns,rows,registration}=atlas;
  assert.equal(cell,432);assert.equal(padding,24);assert.equal(columns,6);assert.equal(rows,12);
  const {data,info}=await sharp(path.join(root,'combat.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,columns*cell);assert.equal(info.height,rows*cell);
  assert.equal(registration.length,rows);
  const scales=new Set();
  for(const sequence of registration){
    assert.ok(sequence.nativeCell>=350,`Row ${sequence.row} has a low-resolution source`);
    scales.add(sequence.scale);
    const [left,top,right,bottom]=sequence.nativeBounds[0].bounds;
    assert.ok(bottom-top>=300&&right-left>=200,`Row ${sequence.row} has insufficient native character detail`);
    for(const frame of sequence.nativeBounds)assert.equal(frame.edgePixels,0,`Source ${sequence.row}:${frame.frame} touches its cell edge`);
  }
  assert.equal(scales.size,1,'Sequence-specific enlargement changes detail density');
  assert.equal([...scales][0],1,'Native character pixels must not be resized');
  const frames=[];
  for(let row=0;row<rows;row++)for(let frame=0;frame<columns;frame++){
    let left=cell,top=cell,right=0,bottom=0,pixels=0;
    for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
      const alpha=data[((row*cell+y)*info.width+frame*cell+x)*4+3];
      if(x<padding||x>=cell-padding||y<padding||y>=cell-padding)assert.equal(alpha,0,`Cell ${row}:${frame} leaks into its margin`);
      if(alpha>128){pixels++;left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
    }
    assert.ok(pixels>100,`Cell ${row}:${frame} is empty`);
    frames.push({row,frame,bounds:[left,top,right,bottom],pixels});
  }
  assert.ok(frames[71].bounds[3]-frames[71].bounds[1]<frames[0].bounds[3]-frames[0].bounds[1],'Final defeat frame should be collapsed');
  const webp=await sharp(path.join(root,'combat.webp')).metadata();
  assert.equal(webp.width,info.width);assert.equal(webp.height,info.height);
  const report={frames:72,cell,nativeCell:atlas.nativeCell,transparentMargin:padding,sharedScale:[...scales][0],allCellsPresent:true,sourceEdgesClear:true,collapsedDefeat:true,bounds:frames};
  const out=path.resolve(__dirname,'../output/rot-validation');await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out,'atlas-verification.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Passed: 72 high-resolution frames, shared native scale, clear source edges, transparent 24px margins, and held collapsed defeat.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
