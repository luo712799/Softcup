"""Generate Taro mini program source files"""
import os

API = 'http://localhost:8000'

# Dashboard page
DASH = """import { View, Text } from '@tarojs/components';
import { useState, useEffect } from 'react';
import Taro from '@tarojs/taro';
const API = '__API__';

export default function Dashboard() {
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = Taro.getStorageSync('token');
    if (!token) { Taro.navigateTo({ url: '/pages/chat/chat' }); return; }
    Promise.all([
      Taro.request({ url: API + '/api/portrait/current', header: { Authorization: 'Bearer ' + token } }),
      Taro.request({ url: API + '/api/path', header: { Authorization: 'Bearer ' + token } }),
    ]).then(([pr, pa]) => {
      setData({ portrait: (pr.data as any).data, path: (pa.data as any).data });
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <View style={{ textAlign: 'center', padding: '80px 0' }}><Text>Loading...</Text></View>;

  const dims: any = (data as any).portrait?.dimensions || {};
  const dk = Object.keys(dims);
  const avg = dk.length ? Math.round(dk.reduce((s:number,k:string) => s + ((dims[k] as any)?.score || 25), 0) / dk.length) : 0;
  const st = (data as any).path?.path?.steps || [];
  const dn = st.filter((s:any) => s.status === 'completed').length;

  return (
    <View style={{ padding: '16px' }}>
      <View style={{ background: 'linear-gradient(135deg,#6c5ce7,#a78bfa)', borderRadius: '14px', padding: '20px', color: '#fff', marginBottom: '14px' }}>
        <Text style={{ fontSize: '18px', fontWeight: 700 }}>Dashboard</Text>
        <View style={{ display: 'flex', justifyContent: 'space-around', marginTop: '14px' }}>
          <View style={{ textAlign: 'center' }}><Text style={{ fontSize: '22px', fontWeight: 700 }}>{avg}</Text><Text style={{ fontSize: '10px', opacity: .7, display: 'block' }}>Score</Text></View>
          <View style={{ textAlign: 'center' }}><Text style={{ fontSize: '22px', fontWeight: 700 }}>{dn}/{st.length}</Text><Text style={{ fontSize: '10px', opacity: .7, display: 'block' }}>Progress</Text></View>
        </View>
      </View>
      <View style={{ background: '#fff', borderRadius: '12px', padding: '14px', marginBottom: '12px' }}>
        <Text style={{ fontSize: '15px', fontWeight: 600, marginBottom: '8px', display: 'block' }}>Portrait</Text>
        {dk.map((k:string) => {
          const v: any = (dims as any)[k] || {};
          return (
            <View key={k} style={{ display: 'flex', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f0edf8' }}>
              <Text style={{ fontSize: '12px', color: '#59557a', width: '60px' }}>{v.label || k}</Text>
              <View style={{ flex: 1, margin: '0 10px', height: '5px', borderRadius: '3px', background: '#eeebf5' }}>
                <View style={{ height: '100%', width: (v.score || 25) + '%', borderRadius: '3px', background: '#6c5ce7' }} />
              </View>
              <Text style={{ fontSize: '11px', fontWeight: 600, width: '24px' }}>{v.score || 25}</Text>
            </View>
          );
        })}
      </View>
      <View style={{ display: 'flex', gap: '10px' }}>
        <View onClick={() => Taro.navigateTo({ url: '/pages/chat/chat' })} style={{ flex: 1, background: '#6c5ce7', borderRadius: '10px', padding: '12px', textAlign: 'center', color: '#fff', fontSize: '13px' }}><Text>Chat</Text></View>
        <View onClick={() => Taro.navigateTo({ url: '/pages/tutor/tutor' })} style={{ flex: 1, background: '#1890ff', borderRadius: '10px', padding: '12px', textAlign: 'center', color: '#fff', fontSize: '13px' }}><Text>Tutor</Text></View>
      </View>
    </View>
  );
}""".replace('__API__', API)

# Chat page
CHAT = """import { View, Text, Input, Button, ScrollView } from '@tarojs/components';
import { useState } from 'react';
import Taro from '@tarojs/taro';
const API = '__API__';

const QT = ['CS student', 'Python+ML', 'Deep Learning', 'Weak math', '3mo ML', 'Theory>Code', 'Java->AI', 'Video learner'];

export default function Chat() {
  const [m, sm] = useState<{role:string;content:string}[]>([]);
  const [i, si] = useState('');
  const [s, ss] = useState(false);

  const send = async (text: string) => {
    if (!text.trim() || s) return;
    si(''); ss(true);
    sm([...m, {role:'user',content:text}, {role:'assistant',content:''}]);
    try {
      let tk = Taro.getStorageSync('token');
      if (!tk) {
        const r = await Taro.request({ url: API+'/api/wx/login', method:'POST', header:{'Content-Type':'application/json'}, data:{code:'dev'} });
        tk = (r.data as any).data.token;
        Taro.setStorageSync('token', tk);
      }
      await Taro.request({ url: API+'/api/profile/chat', method:'POST', header:{'Content-Type':'application/json',Authorization:'Bearer '+tk}, data:{message:text} });
      Taro.showToast({ title:'Sent', icon:'none' });
    } catch(e) {}
    finally { ss(false); }
  };

  return (
    <View style={{ display:'flex',flexDirection:'column',height:'100vh' }}>
      <ScrollView scrollY style={{ flex:1,padding:'10px' }}>
        {m.length===0 ? <View style={{ padding:'20px 0' }}>{QT.map((q,i)=><View key={i} onClick={()=>send(q)} style={{ padding:'8px 14px',margin:'4px 0',borderRadius:'16px',background:'#f0edf8',fontSize:'12px',color:'#59557a' }}><Text>{q}</Text></View>)}</View> : m.map((msg,n)=><View key={n} style={{ display:'flex',justifyContent:msg.role==='user'?'flex-end':'flex-start',marginBottom:'10px' }}><View style={{ maxWidth:'80%',padding:'10px 14px',borderRadius:'10px',background:msg.role==='user'?'#6c5ce7':'#fff',color:msg.role==='user'?'#fff':'#333',fontSize:'13px' }}><Text>{msg.content||'Thinking...'}</Text></View></View>)}
      </ScrollView>
      <View style={{ display:'flex',padding:'10px',background:'#fff',borderTop:'1px solid #eee' }}>
        <Input value={i} onInput={(e:any) => si(e.detail.value)} onConfirm={() => send(i)} placeholder='Say something...' style={{ flex:1,background:'#f5f5f5',borderRadius:'20px',padding:'8px 14px',fontSize:'13px' }} />
        <Button onClick={() => send(i)} loading={s} size='mini' style={{ marginLeft:'6px',background:'#6c5ce7',color:'#fff',border:'none',borderRadius:'20px' }}>Send</Button>
      </View>
    </View>
  );
}""".replace('__API__', API)

# Tutor page
TUTOR = """import { View, Text, Input, Button, ScrollView } from '@tarojs/components';
import { useState } from 'react';
import Taro from '@tarojs/taro';
const API = '__API__';

const Q = ['What is CNN','Gradient Descent','List vs Tuple','Overfitting','Transformer','ReLU vs Sigmoid'];

export default function Tutor() {
  const [m, sm] = useState<{role:string;content:string}[]>([]);
  const [i, si] = useState('');
  const [s, ss] = useState(false);

  const send = async (text: string) => {
    if (!text.trim() || s) return;
    ss(true);
    sm([...m, {role:'user',content:text}, {role:'assistant',content:''}]);
    try {
      let tk = Taro.getStorageSync('token');
      if (!tk) {
        const r = await Taro.request({ url: API+'/api/wx/login', method:'POST', header:{'Content-Type':'application/json'}, data:{code:'dev'} });
        tk = (r.data as any).data.token;
        Taro.setStorageSync('token', tk);
      }
      await Taro.request({ url: API+'/api/tutoring/ask', method:'POST', header:{'Content-Type':'application/json',Authorization:'Bearer '+tk}, data:{question:text} });
    } catch(e) {}
    finally { ss(false); }
  };

  return (
    <View style={{ display:'flex',flexDirection:'column',height:'100vh' }}>
      <ScrollView scrollY style={{ flex:1,padding:'10px' }}>
        {m.length===0 && <View style={{ padding:'16px 0' }}><Text style={{ fontSize:'14px',color:'#8a86a3',marginBottom:'10px',display:'block',textAlign:'center' }}>Quick Questions</Text><View style={{ display:'flex',flexWrap:'wrap',gap:'6px' }}>{Q.map((q,i)=><View key={i} onClick={()=>send(q)} style={{ padding:'6px 12px',borderRadius:'14px',background:'#e6f7ff',fontSize:'11px',color:'#1890ff' }}><Text>{q}</Text></View>)}</View>}
        {m.map((msg,n)=><View key={n} style={{ display:'flex',justifyContent:msg.role==='user'?'flex-end':'flex-start',marginBottom:'10px' }}><View style={{ maxWidth:'80%',padding:'10px 14px',borderRadius:'10px',background:msg.role==='user'?'#1890ff':'#fff',color:msg.role==='user'?'#fff':'#333',fontSize:'13px' }}><Text>{msg.content||'Thinking...'}</Text></View></View>)}
      </ScrollView>
      <View style={{ display:'flex',padding:'10px',background:'#fff',borderTop:'1px solid #eee' }}>
        <Input value={i} onInput={(e:any) => si(e.detail.value)} onConfirm={() => { send(i); si(''); }} placeholder='Ask something...' style={{ flex:1,background:'#f5f5f5',borderRadius:'20px',padding:'8px 14px',fontSize:'13px' }} />
        <Button onClick={() => { send(i); si(''); }} loading={s} size='mini' style={{ marginLeft:'6px',background:'#1890ff',color:'#fff',border:'none',borderRadius:'20px' }}>Send</Button>
      </View>
    </View>
  );
}""".replace('__API__', API)

# Write all files
for path, content in [
    ('src/pages/index/index.tsx', DASH),
    ('src/pages/chat/chat.tsx', CHAT),
    ('src/pages/tutor/tutor.tsx', TUTOR),
]:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

print('Mini program pages written!')
print('Next: cd miniapp && npm install && npm run dev')
