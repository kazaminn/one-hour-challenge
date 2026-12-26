import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('all 11 endings and 12 documents are reachable; each route renders a report and persists', () => {
const js=fs.readFileSync(new URL('../public/leave-office/index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const elem=new Map();const make=(id)=>({id,innerHTML:'',textContent:'',src:'',dataset:{},attrs:{},classList:{toggle(){},contains(){return false}},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},focus(){},click(){this.onclick?.()},scrollIntoView(){},querySelectorAll(){return[]},addEventListener(){},append(){},remove(){},select(){}});
const tab1=make('t-end'),tab2=make('t-doc');tab1.dataset.tab='end';tab2.dataset.tab='doc';
const document={documentElement:make('html'),body:make('body'),getElementById(id){if(!elem.has(id))elem.set(id,make(id));return elem.get(id)},querySelectorAll(s){return s==='[data-tab]'?[tab1,tab2]:[]},createElement:make};
const storage={};const localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v};
const context={document,localStorage,window:{print(){}},confirm:()=>true,console,setTimeout,URL,Blob,navigator:{clipboard:{writeText(){}}}};vm.createContext(context);vm.runInContext(js,context);
const dbg=context.window.__tibesunaDebug;let queue=[{scene:'start',path:[],time:992,approved:false,docs:new Set()}],routes=0,ends=new Map(),allDocs=new Set();
while(queue.length){
 const node=queue.shift(),sc=dbg.scenes[node.scene];
 assert(sc);if(node.scene==='certify')node.approved=true;
 for(const [i,c] of sc.choices.entries()){
  let dest=c[3],time=node.time+c[2],path=[...node.path,i],docs=new Set([...node.docs,...(c[4]?[c[4]]:[])]);
  if(dest==='time_end')dest=(time<=1035?'perfect':'train')+'_end';
  if(dest==='drink_end')dest=(node.approved?'perfect':'unofficial')+'_end';
  if(dest.endsWith('_end')){const k=dest.slice(0,-4);assert(dbg.endings[k]);routes++;if(!ends.has(k)||ends.get(k).length>path.length)ends.set(k,path);for(const d of docs)allDocs.add(d)}
  else {assert(path.length<20);queue.push({scene:dest,path,time,approved:node.approved,docs})}
 }
}
assert.equal(routes, 157); assert.equal(ends.size, 11); assert.equal(allDocs.size, 12); assert.equal(ends.size,Object.keys(dbg.endings).length);assert.equal(allDocs.size,Object.keys(dbg.docs).length);
for(const [k,path] of ends){
 dbg.start();for(const i of path)dbg.choose(i);assert.equal(dbg.getState().end,k);assert(document.getElementById('scene').innerHTML.includes(dbg.endings[k].name));assert(document.getElementById('scene').innerHTML.includes('実施報告書'));
}
const saved=JSON.parse(storage['tibesuna-year-end-v1']);assert.equal(saved.ends.length,ends.size);assert.equal(saved.runs,ends.size);
});
