const fs = require('fs');
const read = path => fs.readFileSync(path,'utf8');
const html = read('ui/index.html').replace(/<link[^>]+>/g,'').replace('<head>','<head><style>'+read('ui/css/styles.css')+'</style>')
  .replace('<script src="js/data.js"></script><placeholder>', '')
  .replace(/<script src="js\/data.js"><\/script>\s*<script src="js\/app.js"><\/script>/,()=>'<script>const pilot=__PILOT__;\n'+read('ui/js/data.js')+'\n'+read('ui/js/app.js')+'</script>');
fs.writeFileSync("../WatchTower-SPFx/pilot/index.html", html.replace("__PILOT__","null"));
fs.writeFileSync('watch-tower/src/webparts/watchTower/layout.ts','export const layout = '+JSON.stringify(html)+';\n');

