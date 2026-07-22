import os
API = 'http://localhost:8000'
C = '#6c5ce7'

def w(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content.replace('API_URL', API).replace('BG1', C))

# ── 1. Dashboard ──
w('src/pages/index/index.tsx', '''import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';

export default function Dashboard() {
  const [d, setD] = useState<any>({});
  const [l, setL] = useState(true);
  useEffect(() => {
    const t = Taro.getStorageSync('token');
    if (!t) { Taro.switchTab({ url: '/pages/chat/chat' }); return; }
    Promise.all([
      Taro.request({ url: API+'/api/portrait/current', header: { Authorization: 'Bearer '+t } }),
      Taro.request({ url: API+'/api/path', header: { Authorization: 'Bearer '+t } }),
    ]).then(([pr, pa]) => {
      setD({ portrait: (pr.data as any).data, path: (pa.data as any).data });
    }).finally(() => setL(false));
  }, []);
  if (l) return <View style={{ textAlign:'center',padding:'100px 0' }}><Text>加载中...</Text></View>;
  const dims:any = d.portrait?.dimensions || {};
  const dk = Object.keys(dims);
  const avg = dk.length ? Math.round(dk.reduce((s:number,k:string)=>s+((dims[k] as any)?.score||25),0)/dk.length) : 0;
  const st = d.path?.path?.steps || [];
  const dn = st.filter((s:any)=>s.status==='completed').length;
  const DL:any={knowledge:'知识基础',cognitive:'认知风格',error:'易错偏好',engagement:'学习投入',focus:'专注度',goal:'目标对齐'};
  return (
    <View style={{ padding:'16px',minHeight:'100vh',background:'#f5f4f8' }}>
      <View style={{ background:'linear-gradient(135deg,BG1,#a78bfa)',borderRadius:'14px',padding:'20px',color:'#fff',marginBottom:'14px' }}>
        <Text style={{ fontSize:'18px',fontWeight:700 }}>学习仪表盘</Text>
        <View style={{ display:'flex',justifyContent:'space-around',marginTop:'14px' }}><S num={avg} label='综合评分' /><S num={dn+'/'+st.length} label='学习进度' /><S num={dk.length} label='画像维度' /></View>
      </View>
      <View style={{ background:'#fff',borderRadius:'12px',padding:'14px',marginBottom:'12px' }}>
        <Text style={{ fontSize:'15px',fontWeight:600,marginBottom:'8px',display:'block',color:'#1e1b2e' }}>六维画像</Text>
        {dk.map((k:string)=>{const v:any=dims[k]||{};const sc=v.score||25;const cl=sc>=70?'#52c41a':sc>=45?'#faad14':'#ff4d4f';return(<View key={k} style={{ display:'flex',alignItems:'center',padding:'8px 0',borderBottom:'1px solid #f0edf8' }}><Text style={{ fontSize:'12px',color:'#59557a',width:'60px' }}>{DL[k]||k}</Text><View style={{ flex:1,margin:'0 10px',height:'5px',borderRadius:'3px',background:'#eeebf5' }}><View style={{ height:'100%',width:sc+'%',borderRadius:'3px',background:cl }} /></View><Text style={{ fontSize:'12px',fontWeight:600,width:'28px',color:cl }}>{sc}</Text></View>);})}
      </View>
      <View style={{ display:'flex',flexWrap:'wrap',gap:'8px' }}>{[{l:'/pages/chat/chat',t:'画像构建',c:BG1},{l:'/pages/tutor/tutor',t:'智能辅导',c:'#1890ff'},{l:'/pages/res/res',t:'学习资源',c:'#722ed1'},{l:'/pages/path/path',t:'学习路径',c:'#f59e0b'},{l:'/pages/eval/eval',t:'学习评估',c:'#52c41a'},{l:'/pages/plan/plan',t:'学习规划',c:'#eb2f96'}].map(b=>(<View key={b.l} onClick={()=>Taro.navigateTo({url:b.l})} style={{ flex:'1 1 45%',background:b.c,borderRadius:'10px',padding:'14px',textAlign:'center',color:'#fff',fontSize:'14px',fontWeight:600 }}><Text>{b.t}</Text></View>))}</View>
    </View>
  );
}
function S({num,label}:{num:any,label:string}){return <View style={{textAlign:'center'}}><Text style={{fontSize:'22px',fontWeight:700}}>{num}</Text><Text style={{fontSize:'10px',opacity:.7,display:'block'}}>{label}</Text></View>;}
''')

# ── 2. Chat ──
w('src/pages/chat/chat.tsx', '''import { View, Text, Input, Button, ScrollView } from '@tarojs/components';
import { useState } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
const S=['我是计算机专业大二学生','学过Python和C++','对深度学习感兴趣','数学基础薄弱需补习','三个月掌握ML基础','擅长概念但动手困难','有Java经验转AI','喜欢看视频学习'];
export default function Chat(){
  const [m,sm]=useState<{role:string;content:string}[]>([]);
  const [i,si]=useState('');
  const [s,ss]=useState(false);
  const send=async(t:string)=>{if(!t.trim()||s)return;si('');ss(true);sm(p=>[...p,{role:'user',content:t},{role:'assistant',content:''}]);try{let tk=Taro.getStorageSync('token');if(!tk){const r=await Taro.request({url:API+'/api/wx/login',method:'POST',header:{'Content-Type':'application/json'},data:{code:'dev'}});tk=(r.data as any).data.token;Taro.setStorageSync('token',tk)}await Taro.request({url:API+'/api/profile/chat',method:'POST',header:{'Content-Type':'application/json',Authorization:'Bearer '+tk},data:{message:t}})}catch(e){}finally{ss(false)}};
  return(<View style={{display:'flex',flexDirection:'column',height:'100vh',background:'#fdfcfa'}}><View style={{padding:'12px 16px',background:'#fff',borderBottom:'1px solid #f0edf8'}}><Text style={{fontSize:'16px',fontWeight:700,color:'#1e1b2e'}}>对话画像构建</Text><Text style={{fontSize:'11px',color:'#8a86a3'}}>通过自然对话让AI了解你</Text></View><ScrollView scrollY style={{flex:1,padding:'12px'}}>{m.length===0?<View style={{padding:'20px 0'}}><Text style={{fontSize:'13px',color:'#8a86a3',textAlign:'center',marginBottom:'12px'}}>试试下面的开场白</Text>{S.map((q,i)=><View key={i} onClick={()=>send(q)} style={{padding:'10px 14px',margin:'4px 0',borderRadius:'12px',background:'#f8f7ff',fontSize:'13px',color:BG1}}><Text>{q}</Text></View>)}</View>:m.map((msg,n)=><View key={n} style={{display:'flex',justifyContent:msg.role==='user'?'flex-end':'flex-start',marginBottom:'12px'}}><View style={{maxWidth:'80%',padding:'10px 14px',borderRadius:'12px',background:msg.role==='user'?'linear-gradient(135deg,BG1,#6366F1)':'#fff',color:msg.role==='user'?'#fff':'#1e1b2e',fontSize:'13px',lineHeight:1.6,wordBreak:'break-word'}}><Text>{msg.content||'思考中...'}</Text></View></View>)}</ScrollView><View style={{display:'flex',padding:'10px 12px',background:'#fff',borderTop:'1px solid #f0edf8',gap:'8px'}}><Input value={i} onInput={(e:any)=>si(e.detail.value)} onConfirm={()=>send(i)} placeholder='说说你的学习情况...' style={{flex:1,background:'#f5f5f5',borderRadius:'20px',padding:'8px 14px',fontSize:'13px'}} /><Button onClick={()=>send(i)} loading={s} size='mini' style={{background:BG1,color:'#fff',border:'none',borderRadius:'20px',padding:'0 16px'}}>发送</Button></View></View>);
}
''')

# ── 3. Tutor ──
w('src/pages/tutor/tutor.tsx', '''import { View, Text, Input, Button, ScrollView } from '@tarojs/components';
import { useState } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
const Q=['什么是CNN?','梯度下降原理','Python列表和元组区别','过拟合如何防止','Transformer注意力','ReLU和Sigmoid对比'];
export default function Tutor(){
  const [m,sm]=useState<{role:string;content:string}[]>([]);
  const [i,si]=useState('');
  const [s,ss]=useState(false);
  const send=async(t:string)=>{if(!t.trim()||s)return;ss(true);sm(p=>[...p,{role:'user',content:t},{role:'assistant',content:''}]);try{let tk=Taro.getStorageSync('token');if(!tk){const r=await Taro.request({url:API+'/api/wx/login',method:'POST',header:{'Content-Type':'application/json'},data:{code:'dev'}});tk=(r.data as any).data.token;Taro.setStorageSync('token',tk)}await Taro.request({url:API+'/api/tutoring/ask',method:'POST',header:{'Content-Type':'application/json',Authorization:'Bearer '+tk},data:{question:t}})}catch(e){}finally{ss(false)}};
  return(<View style={{display:'flex',flexDirection:'column',height:'100vh',background:'#faf9f7'}}><View style={{padding:'12px 16px',background:'#fff',borderBottom:'1px solid #f0edf8'}}><Text style={{fontSize:'16px',fontWeight:700,color:'#1e1b2e'}}>智能辅导</Text></View><ScrollView scrollY style={{flex:1,padding:'12px'}}>{m.length===0&&<View style={{padding:'16px 0'}}><Text style={{fontSize:'13px',color:'#8a86a3',marginBottom:'10px',textAlign:'center'}}>选一个快速提问</Text><View style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>{Q.map((q,i)=><View key={i} onClick={()=>send(q)} style={{padding:'8px 16px',borderRadius:'16px',background:'#f0edf8',fontSize:'12px',color:BG1}}><Text>{q}</Text></View>)}</View></View>}{m.map((msg,n)=><View key={n} style={{display:'flex',justifyContent:msg.role==='user'?'flex-end':'flex-start',marginBottom:'12px'}}><View style={{maxWidth:'80%',padding:'10px 14px',borderRadius:'12px',background:msg.role==='user'?BG1:'#fff',color:msg.role==='user'?'#fff':'#1e1b2e',fontSize:'13px',lineHeight:1.6,wordBreak:'break-word'}}><Text>{msg.content||'思考中...'}</Text></View></View>)}</ScrollView><View style={{display:'flex',padding:'10px 12px',background:'#fff',borderTop:'1px solid #f0edf8',gap:'8px'}}><Input value={i} onInput={(e:any)=>si(e.detail.value)} onConfirm={()=>{send(i);si('')}} placeholder='输入问题...' style={{flex:1,background:'#f5f5f5',borderRadius:'20px',padding:'8px 14px',fontSize:'13px'}} /><Button onClick={()=>{send(i);si('')}} loading={s} size='mini' style={{background:BG1,color:'#fff',border:'none',borderRadius:'20px'}}>发送</Button></View></View>);
}
''')

# ── 4. Resources ──
os.makedirs('src/pages/res', exist_ok=True)
w('src/pages/res/res.tsx', '''import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
export default function Res(){
  const [items,setItems]=useState<any[]>([]);
  const [l,setL]=useState(true);
  useEffect(()=>{const t=Taro.getStorageSync('token');if(!t){Taro.switchTab({url:'/pages/chat/chat'});return}Taro.request({url:API+'/api/resources?page_size=50',header:{Authorization:'Bearer '+t}}).then(r=>{const raw=(r.data as any).data?.items||[];const gm:any={};raw.forEach((item:any)=>{const gid=item.group_id||'orphan_'+item.id;if(!gm[gid])gm[gid]={group_id:gid,title:(item.title||'').replace(/\\s*-\\s*(学习文档|练习题|思维导图|代码案例|教学视频)/g,'').trim(),date:item.created_at,types:[],resources:[]};gm[gid].types.push(item.resource_type);gm[gid].resources.push(item)});setItems(Object.values(gm))}).finally(()=>setL(false))},[]);
  const TL:any={doc:'学习文档',quiz:'练习题',mindmap:'思维导图',code:'代码案例',video:'教学视频'};
  const TC:any={doc:BG1,quiz:'#ea580c',mindmap:'#7c3aed',code:'#0891b2',video:'#dc2626'};
  if(l)return<View style={{textAlign:'center',padding:'100px 0'}}><Text>加载中...</Text></View>;
  return(<View style={{padding:'16px',minHeight:'100vh',background:'#f5f4f8'}}><View style={{padding:'12px 0'}}><Text style={{fontSize:'18px',fontWeight:700,color:'#1e1b2e'}}>学习资源</Text><Text style={{fontSize:'12px',color:'#8a86a3'}}>{items.length} 个资源包</Text></View>{items.length===0?<View style={{textAlign:'center',padding:'60px 0'}}><Text style={{color:'#8a86a3'}}>暂无学习资源</Text></View>:items.map((pack:any,i:number)=>(<View key={i} style={{background:'#fff',borderRadius:'12px',padding:'14px',marginBottom:'10px'}}><Text style={{fontSize:'14px',fontWeight:600,color:'#1e1b2e'}}>{pack.title}</Text><Text style={{fontSize:'11px',color:'#8a86a3',marginBottom:'8px',display:'block'}}>{pack.date?.slice(0,10)} · {pack.types.length} 类资源</Text><View style={{display:'flex',flexWrap:'wrap',gap:'6px'}}>{[...new Set(pack.types)].map((t:string)=>(<View key={t} style={{padding:'2px 8px',borderRadius:'4px',fontSize:'10px',background:(TC[t]||'#999')+'15',color:TC[t]||'#999'}}><Text>{TL[t]||t}</Text></View>))}</View></View>))}</View>);
}
''')

# ── 5. Path ──
os.makedirs('src/pages/path', exist_ok=True)
w('src/pages/path/path.tsx', '''import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
export default function Path(){
  const [d,setD]=useState<any>(null);
  const [l,setL]=useState(true);
  useEffect(()=>{const t=Taro.getStorageSync('token');if(!t){Taro.switchTab({url:'/pages/chat/chat'});return}Taro.request({url:API+'/api/path',header:{Authorization:'Bearer '+t}}).then(r=>setD((r.data as any).data)).finally(()=>setL(false))},[]);
  if(l)return<View style={{textAlign:'center',padding:'100px 0'}}><Text>加载中...</Text></View>;
  const st=d?.path?.steps||[];
  const dn=st.filter((s:any)=>s.status==='completed').length;
  const prog=d?.progress||0;
  const gen=async()=>{const t=Taro.getStorageSync('token');await Taro.request({url:API+'/api/path/generate',method:'POST',header:{Authorization:'Bearer '+t}});const r=await Taro.request({url:API+'/api/path',header:{Authorization:'Bearer '+t}});setD((r.data as any).data);Taro.showToast({title:'生成成功',icon:'none'})};
  return(<View style={{padding:'16px',minHeight:'100vh',background:'#f5f4f8'}}><View style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'16px'}}><View><Text style={{fontSize:'18px',fontWeight:700,color:'#1e1b2e'}}>学习路径</Text><Text style={{fontSize:'12px',color:'#8a86a3',display:'block'}}>正确率70%过关</Text></View>{!d&&<View onClick={gen} style={{background:BG1,color:'#fff',padding:'8px 16px',borderRadius:'8px',fontSize:'13px'}}><Text>生成路径</Text></View>}{d&&<View onClick={gen} style={{background:'#fff',color:BG1,padding:'8px 16px',borderRadius:'8px',border:'1px solid '+BG1,fontSize:'13px'}}><Text>重新生成</Text></View>}</View>{!d?<View style={{textAlign:'center',padding:'60px 0'}}><Text style={{color:'#8a86a3'}}>暂无学习路径</Text></View>:<View><View style={{background:'#fff',borderRadius:'12px',padding:'14px',marginBottom:'12px'}}><View style={{display:'flex',justifyContent:'space-between',marginBottom:'6px'}}><Text style={{fontSize:'12px',color:'#59557a'}}>学习进度</Text><Text style={{fontSize:'12px',fontWeight:600,color:BG1}}>{prog}%</Text></View><View style={{height:'6px',borderRadius:'3px',background:'#eeebf5'}}><View style={{height:'100%',width:prog+'%',borderRadius:'3px',background:BG1}}/></View><View style={{display:'flex',gap:'10px',marginTop:'8px'}}><B color='#52c41a' t={'已完成 '+dn}/><B color='#1890ff' t={'进行中 '+(st.filter((s:any)=>s.status==='in_progress'||s.status==='reinforcement').length)}/><B color='#d9d9d9' t={'待学习 '+(st.filter((s:any)=>s.status==='pending').length)}/></View></View>{st.map((s:any,i:number)=>(<View key={i} style={{background:'#fff',borderRadius:'10px',padding:'12px 14px',marginBottom:'8px',borderLeft:'3px solid '+(s.status==='completed'?'#52c41a':s.status==='in_progress'||s.status==='reinforcement'?BG1:'#e0e0e0')}}><View style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontSize:'14px',fontWeight:600,color:s.status==='completed'?'#52c41a':'#1e1b2e'}}>{s.title||('第'+(i+1)+'关')}</Text><Text style={{fontSize:'11px',color:s.status==='completed'?'#52c41a':s.status==='in_progress'?BG1:'#c0c0c0'}}>{s.status==='completed'?'已完成':s.status==='in_progress'||s.status==='reinforcement'?'进行中':'待学习'}</Text></View>{s.keywords&&<View style={{display:'flex',gap:'4px',marginTop:'4px'}}>{s.keywords.slice(0,3).map((kw:string)=><View key={kw} style={{padding:'1px 6px',borderRadius:'4px',background:'#f9f7ff',fontSize:'10px',color:BG1}}><Text>{kw}</Text></View>)}</View>}{s.is_patch&&<Text style={{fontSize:'10px',color:'#d46b08'}}>🔥 补习</Text>}</View>))}</View>}</View>);
}
function B({color,t}:{color:string,t:string}){return<View style={{padding:'2px 8px',borderRadius:'10px',fontSize:'10px',background:color+'20',color}}><Text>{t}</Text></View>}
''')

# ── 6. Eval ──
os.makedirs('src/pages/eval', exist_ok=True)
w('src/pages/eval/eval.tsx', '''import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
export default function Eval(){
  const [d,setD]=useState<any>({});
  const [l,setL]=useState(true);
  useEffect(()=>{const t=Taro.getStorageSync('token');if(!t){Taro.switchTab({url:'/pages/chat/chat'});return}Promise.all([Taro.request({url:API+'/api/evaluation/report',header:{Authorization:'Bearer '+t}}),Taro.request({url:API+'/api/evaluation/radar',header:{Authorization:'Bearer '+t}}),Taro.request({url:API+'/api/evaluation/achievement',header:{Authorization:'Bearer '+t}})]).then(([r1,r2,r3])=>{setD({report:(r1.data as any).data,radar:(r2.data as any).data,achieve:(r3.data as any).data})}).finally(()=>setL(false))},[]);
  if(l)return<View style={{textAlign:'center',padding:'100px 0'}}><Text>加载中...</Text></View>;
  const rpt=d.report||{};const radar=d.radar||{};const ach=d.achieve||{};
  const dims=radar.dimensions||[];
  const ft=(s:number)=>{const h=Math.floor(s/3600);const m=Math.round((s%3600)/60);return h>0?h+'h '+m+'m':m+'m'};
  return(<View style={{padding:'16px',minHeight:'100vh',background:'#f5f4f8'}}><Text style={{fontSize:'18px',fontWeight:700,color:'#1e1b2e',marginBottom:'12px',display:'block'}}>学习评估</Text><View style={{display:'flex',flexWrap:'wrap',gap:'8px',marginBottom:'12px'}}><SC label='学习时长' value={ft(rpt.total_study_time_seconds||0)} color={BG1}/><SC label='练习次数' value={(rpt.quiz_count||0)+'次'} color='#faad14'/><SC label='平均得分' value={(rpt.average_quiz_score||0)+'分'} color='#52c41a'/><SC label='资源包数' value={(rpt.total_resources||0)+'个'} color='#722ed1'/></View><View style={{background:'#fff',borderRadius:'12px',padding:'14px',marginBottom:'12px'}}><Text style={{fontSize:'14px',fontWeight:600,color:'#1e1b2e',marginBottom:'8px',display:'block'}}>六维掌握率</Text>{dims.map((d:any)=>(<View key={d.key} style={{display:'flex',alignItems:'center',padding:'6px 0',borderBottom:'1px solid #f0edf8'}}><Text style={{fontSize:'12px',color:'#59557a',width:'60px'}}>{d.label}</Text><View style={{flex:1,margin:'0 8px',height:'5px',borderRadius:'3px',background:'#eeebf5'}}><View style={{height:'100%',width:d.score+'%',borderRadius:'3px',background:d.score>=70?'#52c41a':d.score>=45?'#faad14':'#ff4d4f'}}/></View><Text style={{fontSize:'11px',fontWeight:600,width:'24px'}}>{d.score}</Text></View>))}</View><View style={{background:'#fff',borderRadius:'12px',padding:'14px'}}><Text style={{fontSize:'14px',fontWeight:600,color:'#1e1b2e',marginBottom:'8px',display:'block'}}>达成率: {ach.overall||0}%</Text>{ach.dimensions&&Object.entries(ach.dimensions).map(([k,v]:[string,any])=>(<View key={k} style={{display:'flex',alignItems:'center',padding:'4px 0'}}><Text style={{fontSize:'11px',color:'#59557a',width:'60px'}}>{v.label||k}</Text><View style={{flex:1,margin:'0 8px',height:'4px',borderRadius:'2px',background:'#eeebf5'}}><View style={{height:'100%',width:v.rate+'%',borderRadius:'2px',background:BG1}}/></View><Text style={{fontSize:'10px',width:'28px'}}>{v.rate}%</Text></View>))}</View></View>);
}
function SC({label,value,color}:{label:string,value:any,color:string}){return<View style={{flex:'1 1 45%',background:'#fff',borderRadius:'10px',padding:'12px',textAlign:'center'}}><Text style={{fontSize:'20px',fontWeight:700,color}}>{value}</Text><Text style={{fontSize:'11px',color:'#8a86a3',display:'block',marginTop:'2px'}}>{label}</Text></View>}
''')

# ── 7. Plan ──
os.makedirs('src/pages/plan', exist_ok=True)
w('src/pages/plan/plan.tsx', '''import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = 'API_URL';
export default function Plan(){
  const [d,setD]=useState<any>(null);
  const [l,setL]=useState(true);
  useEffect(()=>{const t=Taro.getStorageSync('token');if(!t){Taro.switchTab({url:'/pages/chat/chat'});return}Taro.request({url:API+'/api/plan/analyze',method:'POST',header:{Authorization:'Bearer '+t}}).then(r=>setD((r.data as any).data)).finally(()=>setL(false))},[]);
  if(l)return<View style={{textAlign:'center',padding:'100px 0'}}><Text>加载中...</Text></View>;
  const caps=d?.capabilities||[];const colors=[BG1,'#f59e0b','#52c41a','#1890ff','#eb2f96'];
  return(<View style={{padding:'16px',minHeight:'100vh',background:'#f5f4f8'}}><Text style={{fontSize:'18px',fontWeight:700,color:'#1e1b2e',marginBottom:'4px',display:'block'}}>学习规划</Text><Text style={{fontSize:'12px',color:'#8a86a3',marginBottom:'12px',display:'block'}}>综合评分: {d?.overall_score||0}</Text><View style={{background:'#fff',borderRadius:'12px',padding:'14px',marginBottom:'12px'}}><Text style={{fontSize:'14px',fontWeight:600,color:'#1e1b2e',marginBottom:'8px',display:'block'}}>5维能力</Text>{caps.map((c:any,i:number)=>(<View key={c.name} style={{marginBottom:'10px'}}><View style={{display:'flex',justifyContent:'space-between',marginBottom:'4px'}}><Text style={{fontSize:'12px',color:'#59557a'}}>{c.name}</Text><Text style={{fontSize:'11px',fontWeight:600,color:colors[i]}}>{c.current}</Text></View><View style={{height:'5px',borderRadius:'3px',background:'#eeebf5'}}><View style={{height:'100%',width:c.current+'%',borderRadius:'3px',background:colors[i]}}/></View></View>))}</View>{d?.advice&&<View style={{background:'#fff',borderRadius:'12px',padding:'14px'}}><Text style={{fontSize:'14px',fontWeight:600,color:'#1e1b2e',marginBottom:'8px',display:'block'}}>AI 建议</Text>{d.advice.map((a:string,i:number)=><View key={i} style={{padding:'6px 0',borderBottom:'1px solid #f0edf8'}}><Text style={{fontSize:'12px',color:'#333',lineHeight:1.6}}>{'· '+a}</Text></View>)}</View>}</View>);
}
''')

# Update app.config
with open('src/app.config.ts', 'w', encoding='utf-8') as f:
    f.write('''export default {
  pages: ["pages/index/index","pages/chat/chat","pages/tutor/tutor","pages/res/res","pages/path/path","pages/eval/eval","pages/plan/plan"],
  window: { backgroundTextStyle:"light", navigationBarBackgroundColor:"#6c5ce7", navigationBarTitleText:"智程", navigationBarTextStyle:"white" }
};
''')

print('All 7 pages written + app.config updated')
'''Count files'''
import os
count = sum(1 for _ in os.walk('src') for f in _[2] if f.endswith('.tsx'))
print(f'Total page files: {count}')
