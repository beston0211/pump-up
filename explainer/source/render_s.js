const {chromium}=require('playwright');const fs=require('fs');
const [a,b,fps]=[+process.argv[2],+process.argv[3],30];
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://localhost:8123/short.html');await p.waitForFunction(()=>window.ready,null,{timeout:60000});
for(let f=a;f<b;f++){await p.evaluate(t=>window.seek(t),f/fps);await p.screenshot({path:`sframes/${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:92});if(f%300==0)console.log('frame',f)}
await br.close();})();
