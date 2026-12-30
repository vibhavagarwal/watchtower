const ts = require('typescript');
const fs = require('node:fs');
const base = 'src/webparts/watchTower/';
function compile(name) {
  return ts.transpile(fs.readFileSync(base+name+'.ts','utf8'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS});
}
const page = `<!doctype html><meta charset="utf-8"><title>Watch Tower | Local pilot</title>
<style>body{font:15px "Segoe UI",sans-serif;margin:3% auto;width:94%;max-width:1160px;color:#202124}aside{background:#eef5ff;padding:12px}button,input,select{font:inherit}button{padding:6px 12px;cursor:pointer}</style>
<aside>Local preview · Sample data · <select><option>PM</option><option>PMO</option><option>Admin</option><option>Stakeholder</option></select> <button>Reset samples</button></aside><main></main>
<script>
const lists = {WTDirectory:[{Id:3,Title:"shop",Kind:"Brand",Label:"Pilot brand"},{Id:1,Title:"pilot@example.test",Kind:"Owner"},{Id:2,Title:"ws_dig",Kind:"Stream",Label:"Digital Ordering"}],WTInitiatives:[],WTApprovals:[],WTUnlocks:[]};
function seed(){
  lists.WTInitiatives=['Mobile checkout','Tiered rewards','Kitchen displays'].map((Title,i)=>({RoadmapDetails:JSON.stringify({ws:"ws_dig",owner:"pilot@example.test",brands:[]}),Title,Id:i+1,Scope:['Guest checkout','Member benefits','Order routing'][i],Progress:['In Progress','Discovery','Not Started'][i],StartDay:'2027-0'+(i+1)+'-05',EndDay:'2027-0'+(i+3)+'-25',TentativeMonth:'2027-0'+(i+1),'@odata.etag':'1'}));
  lists.WTApprovals=[{Id:1,Title:'1-initial',DecisionMonth:'2027-01'}];
  lists.WTUnlocks=[];
}
seed();
const role=document.querySelector('select');
const modules={'@microsoft/sp-webpart-base':{BaseClientSideWebPart:class {}},'@microsoft/sp-http':{SPHttpClient:{configurations:{v1:{}}}},'./decision':{}};
const mockRequire=name=>modules[name];
modules["./layout"]={layout:${fs.readFileSync(base+"layout.ts","utf8").split("export const layout = ")[1].trim().slice(0,-1).replaceAll("<","\\u003c")}};
const output={}; (function(require,exports){
(function(exports){${compile('decision')}})(modules['./decision']);
${compile('WatchTowerWebPart')}
})(mockRequire,output); const part=new output.default();
part.domElement=document.querySelector('main');
const list=url=>url.split("'")[1];
const allowed=name=>({WTInitiatives:['PM','PMO','Admin'],WTApprovals:['PMO'],WTUnlocks:['Admin']})[name].includes(role.value);
part.context={pageContext:{user:{email:'pilot@example.test'},web:{absoluteUrl:''}},spHttpClient:{
 get:async url=>({ok:true,json:async()=>url.endsWith('Permissions')?{Low:allowed(list(url))?6:0}:{value:structuredClone(lists[list(url)])}}),
 post:async(url,config,options)=>{
 const name=list(url), rows=lists[name], data=JSON.parse(options.body);
 if(!allowed(name))return {ok:false,status:403};
 if(options.headers['IF-MATCH']){
 const row=rows.find(r=>url.endsWith('('+r.Id+')'));
 if(row['@odata.etag']!==options.headers['IF-MATCH'])return {ok:false,status:412};
 Object.assign(row,data,{'@odata.etag':String(Number(row['@odata.etag'])+1)});
 }else rows.push({...data,Id:rows.length+1,'@odata.etag':'1'});
 return {ok:true};
 }}};
role.onchange=()=>part.render();
document.querySelector('aside button').onclick=()=>{seed();part.render()};
part.render();
</script>`;
fs.writeFileSync('../pilot/bridge.html',page);

