import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGalleryLayout} from '../src/services/galleryLayout';
const photos=Array.from({length:12},(_,i)=>({id:String(i),url:'/image-'+i,caption:''}));
test('gallery supports configured rows even with fewer photos and empty galleries',()=>{
 assert.deepEqual(createGalleryLayout([],5,390,844,1),[]);
 for(const rows of [1,3,5,10])for(const pool of [photos.slice(0,1),photos.slice(0,2),photos])assert.equal(createGalleryLayout(pool,rows,390,844,1).length,rows);
});
test('gallery randomizes each visit while retaining a stable layout for the same visit',()=>{
 const first=createGalleryLayout(photos,5,1440,900,12);
 assert.deepEqual(createGalleryLayout(photos,5,1440,900,12),first);
 assert.notDeepEqual(createGalleryLayout(photos,5,1440,900,13),first);
 assert.ok(new Set(first.map(row=>row.sequenceLength)).size>1);
 assert.ok(new Set(first.flatMap(row=>row.tiles.map(tile=>tile.width))).size>3);
 const smallPool=createGalleryLayout(photos.slice(0,3),5,1440,900,12);assert.ok(smallPool[0].tiles.some(tile=>smallPool[1].tiles.some(other=>other.photo.id===tile.photo.id)));
});
test('responsive lanes fill wide viewports, have seamless repeatable cycles and avoid consecutive duplicates',()=>{
 for(const width of [320,390,1440,3840])for(const pool of [photos.slice(0,2),photos.slice(0,3),photos])for(const seed of [1,12,500]){
  const rows=createGalleryLayout(pool,5,width,844,seed);
  for(const row of rows){
   assert.ok(row.tiles.reduce((sum,tile)=>sum+tile.width+12,0)>=width+500);
   assert.ok(row.duration>0&&row.delay<=0&&row.height>=120);
   for(let i=0;i<row.tiles.length;i++)assert.notEqual(row.tiles[i].photo.id,row.tiles[(i+1)%row.tiles.length].photo.id);
   assert.ok(row.tiles.every(tile=>tile.width>=100&&tile.width<=width));
  }
 }
});
