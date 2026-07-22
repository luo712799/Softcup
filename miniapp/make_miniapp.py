import os, json, shutil

# Clean
for item in os.listdir('.'):
    fp = os.path.join('.', item)
    if os.path.isdir(fp) and item != 'node_modules':
        shutil.rmtree(fp, ignore_errors=True)
    elif os.path.isfile(fp) and item not in ['make_miniapp.py', 'node_modules']:
        os.remove(fp)

for d in ['src/pages/index','src/pages/chat','src/pages/tutor','config']:
    os.makedirs(d, exist_ok=True)

API = 'http://localhost:8000'

# package.json
pkg = {
    'name':'zhicheng-miniapp','version':'1.0.0','private':True,
    'scripts':{'dev':'taro build --type weapp --watch','build':'taro build --type weapp'},
    'dependencies':{'@tarojs/components':'^3.6.0','@tarojs/runtime':'^3.6.0','@tarojs/taro':'^3.6.0','@tarojs/react':'^3.6.0','react':'^18.0.0','react-dom':'^18.0.0'},
    'devDependencies':{'@tarojs/cli':'^3.6.0','@tarojs/webpack5-runner':'^3.6.0','@babel/core':'^7.0.0','babel-preset-taro':'^3.6.0','@types/react':'^18.0.0','typescript':'^5.0.0','sass':'^1.50.0'}
}
with open('package.json','w') as f: json.dump(pkg,f,indent=2)

with open('config/index.ts','w',encoding='utf-8') as f:
    f.write("""export default {projectName:'zhicheng-miniapp',date:'2026-7-19',designWidth:750,deviceRatio:{640:2.34/2,750:1,828:1.81/2},sourceRoot:'src',outputRoot:'dist',framework:'react',compiler:'webpack5',mini:{postcss:{pxtransform:{enable:!0},url:{enable:!0,config:{limit:1024}}}},defineConstants:{}};""")

with open('tsconfig.json','w') as f:
    json.dump({'compilerOptions':{'target':'es2017','module':'commonjs','jsx':'react-jsx','strict':True,'esModuleInterop':True,'skipLibCheck':True,'baseUrl':'.','paths':{'@/*':['src/*']}},'include':['src/**/*']},f,indent=2)

with open('babel.config.js','w') as f:
    f.write('module.exports={presets:[["babel-preset-taro",{framework:"react",ts:!0}]]};')

with open('src/app.config.ts','w',encoding='utf-8') as f:
    f.write('export default{pages:["pages/index/index","pages/chat/chat","pages/tutor/tutor"],window:{backgroundTextStyle:"light",navigationBarBackgroundColor:"#6c5ce7",navigationBarTitleText:"智程",navigationBarTextStyle:"white"}};')

with open('src/app.tsx','w',encoding='utf-8') as f:
    f.write('import{PropsWithChildren}from"react";export default function App({children}:PropsWithChildren){return children;}')

with open('src/app.scss','w') as f:
    f.write('page{background:#f5f4f8;font-family:-apple-system,sans-serif}')

# Dashboard
with open('src/pages/index/index.tsx','w',encoding='utf-8') as f:
    f.write(f"""import{{View,Text}}from"@tarojs/components";import{{useState,useEffect}}from"react";import Taro from"@tarojs/taro";const API="{API}";export default function(){{const[d,setD]=useState<any>({{}});const[l,setL]=useState(!0);useEffect(()=>{{const t=Taro.getStorageSync("token");if(!t){{Taro.switchTab({{url:"/pages/chat/chat"}});return}}Promise.all([Taro.request({{url:`${{API}}/api/portrait/current`,header:{{Authorization:`Bearer ${{t}}`}}}}),Taro.request({{url:`${{API}}/api/path`,header:{{Authorization:`Bearer ${{t}}`}}}})]).then(([p1,p2])=>{{setD({{portrait:(p1.data as any).data,path:(p2.data as any).data}})}}).finally(()=>setL(!1))}},[]);if(l)return<View style={{{{textAlign:"center",padding:"80px 0"}}}}><Text>加载中...</Text></View>;const dims:any=d.portrait?.dimensions||{{}};const dk=Object.keys(dims);const avg=dk.length?Math.round(dk.reduce((s,k)=>s+(dims[k]?.score||25),0)/dk.length):0;const st=d.path?.path?.steps||[];const dn=st.filter((s:any)=>s.status==="completed").length;return(<View style={{{{padding:"16px"}}}}><View style={{{{background:"linear-gradient(135deg,#6c5ce7,#a78bfa)",borderRadius:"14px",padding:"20px",color:"#fff",marginBottom:"14px"}}}}><Text style={{{{fontSize:"18px",fontWeight:700}}}}>智程-仪表盘</Text><View style={{{{display:"flex",justifyContent:"space-around",marginTop:"14px"}}}}><View style={{{{textAlign:"center"}}}}><Text style={{{{fontSize:"22px",fontWeight:700}}}}>{avg}</Text><Text style={{{{fontSize:"10px",opacity:.7,display:"block"}}}}>综合评分</Text></View><View style={{{{textAlign:"center"}}}}><Text style={{{{fontSize:"22px",fontWeight:700}}}}>{dn}/{st.length}</Text><Text style={{{{fontSize:"10px",opacity:.7,display:"block"}}}}>学习进度</Text></View></View></View><View style={{{{background:"#fff",borderRadius:"12px",padding:"14px",marginBottom:"12px"}}}}><Text style={{{{fontSize:"15px",fontWeight:600,marginBottom:"8px",display:"block"}}}}>六维画像</Text>{{dk.map(k=><View key={{k}} style={{{{display:"flex",alignItems:"center",padding:"6px 0",borderBottom:"1px solid #f0edf8"}}}}><Text style={{{{fontSize:"12px",color:"#59557a",width:"60px"}}}}>{{dims[k]?.label||k}}</Text><View style={{{{flex:1,margin:"0 10px",height:"5px",borderRadius:"3px",background:"#eeebf5"}}}}><View style={{{{height:"100%",width:`${{dims[k]?.score||25}}%`,borderRadius:"3px",background:"#6c5ce7"}}}}/></View><Text style={{{{fontSize:"11px",fontWeight:600,width:"24px"}}}}>{{dims[k]?.score||25}}</Text></View>)}}</View><View style={{{{display:"flex",gap:"10px"}}}}><View onClick={{()=>Taro.navigateTo({{url:"/pages/chat/chat"}})}} style={{{{flex:1,background:"#6c5ce7",borderRadius:"10px",padding:"12px",textAlign:"center",color:"#fff",fontSize:"13px"}}}}><Text>画像构建</Text></View><View onClick={{()=>Taro.navigateTo({{url:"/pages/tutor/tutor"}})}} style={{{{flex:1,background:"#1890ff",borderRadius:"10px",padding:"12px",textAlign:"center",color:"#fff",fontSize:"13px"}}}}><Text>智能辅导</Text></View></View></View>)}}""")

# Chat
with open('src/pages/chat/chat.tsx','w',encoding='utf-8') as f:
    f.write(f"""import{{View,Text,Input,Button,ScrollView}}from"@tarojs/components";import{{useState}}from"react";import Taro from"@tarojs/taro";const API="{API}";const QT=["学计算机大二","学过Python想学ML","对DL感兴趣","数学基础弱需补习","三个月掌握ML基础","擅长概念动手困难","有Java经验转AI","喜欢看视频学习"];export default function(){{const[m,sm]=useState<{{role:string;content:string}}[]>([]);const[i,si]=useState("");const[s,ss]=useState(!1);const send=async(t:string)=>{{if(!t.trim()||s)return;si("");ss(!0);sm(p=>[...p,{{role:"user",content:t}},{{role:"assistant",content:""}}]);try{{let tk=Taro.getStorageSync("token");if(!tk){{const r=await Taro.request({{url:`${{API}}/api/wx/login`,method:"POST",header:{{"Content-Type":"application/json"}},data:{{code:"dev"}}}});tk=(r.data as any).data.token;Taro.setStorageSync("token",tk)}}await Taro.request({{url:`${{API}}/api/profile/chat`,method:"POST",header:{{"Content-Type":"application/json",Authorization:`Bearer ${{tk}}`}},data:{{message:t}}}});Taro.showToast({{title:"已发送",icon:"none"}})}}catch{{}}finally{{ss(!1)}}}};return(<View style={{{{display:"flex",flexDirection:"column",height:"100vh"}}}}><ScrollView scrollY style={{{{flex:1,padding:"10px"}}}}>{{m.length===0?<View style={{{{padding:"20px 0"}}}}>{{QT.map((q,i)=><View key={{i}} onClick={{()=>send(q)}} style={{{{padding:"8px 14px",margin:"4px 0",borderRadius:"16px",background:"#f0edf8",fontSize:"12px",color:"#59557a"}}}}><Text>{{q}}</Text></View>)}}</View>:m.map((msg,n)=><View key={{n}} style={{{{display:"flex",justifyContent:msg.role==="user"?"flex-end":"flex-start",marginBottom:"10px"}}}}><View style={{{{maxWidth:"80%",padding:"10px 14px",borderRadius:"10px",background:msg.role==="user"?"#6c5ce7":"#fff",color:msg.role==="user"?"#fff":"#333",fontSize:"13px"}}}}><Text>{{msg.content||"思考中..."}}</Text></View></View>)}}</ScrollView><View style={{{{display:"flex",padding:"10px",background:"#fff",borderTop:"1px solid #eee"}}}}><Input value={{i}} onInput={{e=>si(e.detail.value)}} onConfirm={{()=>send(i)}} placeholder="说说学习情况..." style={{{{flex:1,background:"#f5f5f5",borderRadius:"20px",padding:"8px 14px",fontSize:"13px"}}}}/><Button onClick={{()=>send(i)}} loading={{s}} size="mini" style={{{{marginLeft:"6px",background:"#6c5ce7",color:"#fff",border:"none",borderRadius:"20px"}}}}>发送</Button></View></View>)}}""")

# Tutor
with open('src/pages/tutor/tutor.tsx','w',encoding='utf-8') as f:
    f.write(f"""import{{View,Text,Input,Button,ScrollView}}from"@tarojs/components";import{{useState}}from"react";import Taro from"@tarojs/taro";const API="{API}";const Q=["什么是CNN","梯度下降原理","列表和元组区别","过拟合如何防止","Transformer注意力","ReLU和Sigmoid对比"];export default function(){{const[m,sm]=useState<{{role:string;content:string}}[]>([]);const[i,si]=useState("");const[s,ss]=useState(!1);const send=async(t:string)=>{{if(!t.trim()||s)return;ss(!0);sm(p=>[...p,{{role:"user",content:t}},{{role:"assistant",content:""}}]);try{{let tk=Taro.getStorageSync("token");if(!tk){{const r=await Taro.request({{url:`${{API}}/api/wx/login`,method:"POST",header:{{"Content-Type":"application/json"}},data:{{code:"dev"}}}});tk=(r.data as any).data.token;Taro.setStorageSync("token",tk)}}await Taro.request({{url:`${{API}}/api/tutoring/ask`,method:"POST",header:{{"Content-Type":"application/json",Authorization:`Bearer ${{tk}}`}},data:{{question:t}}}})}}catch{{}}finally{{ss(!1)}}}};return(<View style={{{{display:"flex",flexDirection:"column",height:"100vh"}}}}><ScrollView scrollY style={{{{flex:1,padding:"10px"}}}}>{{m.length===0&&<View style={{{{padding:"16px 0"}}}}><Text style={{{{fontSize:"14px",color:"#8a86a3",marginBottom:"10px",display:"block",textAlign:"center"}}}}>快速提问</Text><View style={{{{display:"flex",flexWrap:"wrap",gap:"6px"}}}}>{{Q.map((q,i)=><View key={{i}} onClick={{()=>send(q)}} style={{{{padding:"6px 12px",borderRadius:"14px",background:"#e6f7ff",fontSize:"11px",color:"#1890ff"}}}}><Text>{{q}}</Text></View>)}}</View></View>}}{{m.map((msg,n)=><View key={{n}} style={{{{display:"flex",justifyContent:msg.role==="user"?"flex-end":"flex-start",marginBottom:"10px"}}}}><View style={{{{maxWidth:"80%",padding:"10px 14px",borderRadius:"10px",background:msg.role==="user"?"#1890ff":"#fff",color:msg.role==="user"?"#fff":"#333",fontSize:"13px"}}}}><Text>{{msg.content||"思考中..."}}</Text></View></View>)}}</ScrollView><View style={{{{display:"flex",padding:"10px",background:"#fff",borderTop:"1px solid #eee"}}}}><Input value={{i}} onInput={{e=>si(e.detail.value)}} onConfirm={{()=>{{send(i);si("")}}}} placeholder="输入问题..." style={{{{flex:1,background:"#f5f5f5",borderRadius:"20px",padding:"8px 14px",fontSize:"13px"}}}}/><Button onClick={{()=>{{send(i);si("")}}}} loading={{s}} size="mini" style={{{{marginLeft:"6px",background:"#1890ff",color:"#fff",border:"none",borderRadius:"20px"}}}}>发送</Button></View></View>)}}""")

print(f"Done! Files: {sum(1 for _ in os.walk('.') for f in _[2])}")
print("Run: cd miniapp && npm install && npm run dev")
