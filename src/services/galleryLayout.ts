export interface GalleryPhoto {id:string;url:string;caption:string}
export interface GalleryTile {photo:GalleryPhoto;width:number;original:boolean}
export interface GalleryRow {tiles:GalleryTile[];height:number;duration:number;delay:number;sequenceLength:number}
// A visit seed makes resizing deterministic without reshuffling during polling.
export function createGalleryLayout(photos:GalleryPhoto[],rowCount:number,width:number,height:number,seed:number):GalleryRow[]{
 if(!photos.length)return [];
 let state=seed>>>0;
 const random=()=>{state+=0x6D2B79F5;let n=state;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
 const shuffle=<T,>(items:T[])=>{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};
 const rows=Math.min(10,Math.max(1,Math.round(rowCount)||5));
 const weights=Array.from({length:rows},()=>0.8+random()*0.4),sum=weights.reduce((a,b)=>a+b,0);
 let bag:GalleryPhoto[]=[],last='';
 const next=()=>{if(!bag.length)bag=shuffle(photos);let index=bag.length-1;if(bag[index].id===last&&bag.length>1)index--;const [photo]=bag.splice(index,1);last=photo.id;return photo;};
 return weights.map(weight=>{
  const rowHeight=Math.max(120,Math.min(300,(height-(rows-1)*12)*weight/sum));
  let count=2+Math.floor(random()*7);if(photos.length===2&&count%2)count++;const sequence:GalleryTile[]=[];
  for(let i=0;i<count;i++)sequence.push({photo:next(),width:Math.round(Math.max(100,Math.min(width*0.85,rowHeight*(0.7+random()*2.1)))),original:true});
  // Prevent an identical pair at the looping seam when the pool permits it.
  if(photos.length>1&&sequence[0].photo.id===sequence[count-1].photo.id){const alternative=photos.find(p=>p.id!==sequence[0].photo.id&&p.id!==sequence[count-2].photo.id)||photos.find(p=>p.id!==sequence[0].photo.id)!;sequence[count-1]={...sequence[count-1],photo:alternative};}
  const cycleWidth=sequence.reduce((n,tile)=>n+tile.width+12,0),repeats=Math.max(1,Math.ceil((width+500)/cycleWidth));
  const tiles=Array.from({length:repeats},(_,i)=>sequence.map(tile=>({...tile,original:i===0}))).flat();
  const duration=cycleWidth*repeats/(22+random()*12);
  return {tiles,height:Math.round(rowHeight),duration,delay:-random()*duration,sequenceLength:count};
 });
}
