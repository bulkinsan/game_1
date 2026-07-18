var h=require('http'),f=require('fs'),p=require('path');
var d=__dirname;
h.createServer(function(r,s){
    var fp=p.join(d,r.url.split('?')[0]);
    if(!f.existsSync(fp)||f.statSync(fp).isDirectory())fp=p.join(d,'index.html');
    var e=p.extname(fp);
    var c={'.html':'text/html','.js':'application/javascript','.png':'image/png','.css':'text/css'}[e]||'application/octet-stream';
    s.writeHead(200,{'Content-Type':c});
    f.createReadStream(fp).pipe(s);
}).listen(8081,function(){console.log('http://localhost:8081');});
