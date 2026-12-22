// 本机调试时从源码实时构建两个入口。只对外返回单文件网页。
import {createServer} from 'node:http';
import {pages} from './tools/pages.mjs';

const port=Number(process.env.PORT??4176);
const routes=new Map([
  ['/','tour'],['/tour.html','tour'],['/index.html','tour'],
  ['/wallpaper','fixed'],['/wallpaper/','fixed'],['/Kurekawa.html','fixed']
]);
const app=createServer(async(req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){
    res.writeHead(405,{'Allow':'GET, HEAD'}).end();
    return;
  }
  const key=routes.get(req.url.split('?')[0]);
  if(!key){res.writeHead(404).end();return;}
  try {
    const html=(await pages())[key];
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(html);
  } catch(error){
    console.error(error);
    res.writeHead(500).end('Build failed. See terminal.');
  }
});
app.listen(port,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+app.address().port;
  console.log('导览    '+url+'/\n榉树下  '+url+'/wallpaper/');
});
