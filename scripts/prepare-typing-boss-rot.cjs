// Mechanically pack generated frames, preserving their shared scale and full cells.
const sharp=require('sharp');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../public/assets/typing-boss/rot');
async function main(){
  const sources=path.resolve(__dirname,'../output/rot-hires-sources');
  const generation=JSON.parse(await fs.readFile(path.join(sources,'generation.json'),'utf8'));
  const layers=[],registration=[],cell=432,padding=24,content=cell-2*padding;
  const batches=await Promise.all(generation.batches.map(async batch=>({ ...batch, file:path.join(sources,batch.file), meta:await sharp(path.join(sources,batch.file)).metadata() })));
  let nativeCell;
  for(let row=0;row<12;row++){
    const batch=batches.find(batch=>batch.atlasRows.includes(row));
    assert.ok(batch,`Missing source row ${row}`);
    const {file,meta:m}=batch,sourceRow=batch.atlasRows.indexOf(row),size=m.width/6;
    assert.ok(Number.isInteger(size)&&size>=350,`${batch.id}: source resolution too low`);
    assert.equal(size,m.height/2,'Source cells must be square');
    nativeCell??=size;
    assert.equal(size,nativeCell,'All batches must share one native pixel scale');
    const rowPixels=await sharp(file).extract({left:0,top:sourceRow*size,width:m.width,height:size}).ensureAlpha().raw().toBuffer();
    const counts=Array(m.width).fill(0);
    for(let y=0;y<size;y++)for(let x=0;x<m.width;x++)if(rowPixels[(y*m.width+x)*4+3]>128)counts[x]++;
    // A few wide sleeves cross the nominal grid into an otherwise empty gutter.
    // Split at the clear gutter instead so neither neighboring pose is sliced.
    const separators=[0];
    for(let col=1;col<6;col++){
      const nominal=col*size;
      let split=nominal;
      if(counts[split]){
        let left=split,right=split;
        while(counts[left])left--;
        while(counts[right])right++;
        const nearest=nominal-left<right-nominal?left:right;
        assert.ok(Math.abs(nearest-nominal)<40,'No clear source gutter near frame boundary');
        left=nearest;right=nearest;
        while(left>0&&!counts[left-1])left--;
        while(right<m.width&&!counts[right])right++;
        split=Math.floor((left+right)/2);
      }
      separators.push(split);
    }
    separators.push(m.width);
    const nativeBounds=[];
    for(let col=0;col<6;col++){
      const nominal=col*size,leftEdge=Math.max(separators[col],nominal),rightEdge=Math.min(separators[col+1],nominal+content);
      const fragment=await sharp(file).extract({left:leftEdge,top:sourceRow*size,width:rightEdge-leftEdge,height:size}).ensureAlpha().png().toBuffer();
      const image=await sharp({create:{width:content,height:content,channels:4,background:'#00000000'}}).composite([{input:fragment,left:leftEdge-nominal,top:0}]).png().toBuffer();
      const {data,info}=await sharp(image).raw().toBuffer({resolveWithObject:true});
      let left=content,top=content,right=0,bottom=0,edgePixels=0;
      for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>128){
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
        if(!x||!y||x===content-1||y===content-1)edgePixels++;
      }
      nativeBounds.push({frame:col,bounds:[left,top,right,bottom],edgePixels});
      // Keep native pixels untouched: no resizing or sequence-specific enlargement.
      layers.push({input:image,left:col*cell+padding,top:row*cell+padding});
    }
    registration.push({row,source:path.basename(file),sourceRow,sourceSize:[m.width,m.height],nativeCell:size,nativeViewport:content,scale:1,separators,nativeBounds});
  }
  const sheet=await sharp({create:{width:6*cell,height:12*cell,channels:4,background:'#00000000'}}).composite(layers).png().toBuffer();
  await fs.writeFile(path.join(root,'combat.png'),sheet);
  await sharp(sheet).webp({lossless:true}).toFile(path.join(root,'combat.webp'));
  await sharp(sheet).extract({left:0,top:0,width:cell,height:cell}).webp({lossless:true}).toFile(path.join(root,'portrait.webp'));
  const rows=['idle','claw','sporeBomb','sporeWave','sleepSpore','block','dodge','victory','hurt','heavyHurt','criticalHurt','defeat'];
  await fs.writeFile(path.join(root,'atlas.json'),JSON.stringify({columns:6,rows:12,cell,padding,nativeCell,sequences:rows.map((name,row)=>({name,row,frames:6})),registration},null,2)+'\n');
  await fs.writeFile(path.join(root,'generation.json'),JSON.stringify({...generation,sourceDirectory:'output/rot-hires-sources',processing:'All six native-resolution batches retain native pixels at 1:1 scale, with 432px atlas cells, 24px transparent margins, and lossless PNG/WebP output. Wide sleeves are separated at transparent source gutters. No resizing or sequence-specific enlargement.'},null,2)+'\n');
  console.log(`Registered 72 matching ${nativeCell}px native frames in ${cell}px cells with ${padding}px padding.`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
