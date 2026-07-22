import { View, Text, Input, Button, ScrollView } from '@tarojs/components'
import { useState } from 'react'
import Taro from '@tarojs/taro'
import './chat.scss'

const API = 'http://localhost:8000'
const TIPS = [
  '我是计算机专业大二学生',
  '学过Python和C++，想学机器学习',
  '我对深度学习和神经网络感兴趣',
  '数学基础薄弱，需要系统补习',
  '希望三个月内掌握ML基础',
  '擅长理解概念但动手写代码困难',
  '有Java项目经验，准备转行AI',
  '喜欢看视频学习，不喜欢看书',
]

export default function Chat() {
  const [list, setList] = useState<{role:string,text:string}[]>([])
  const [val, setVal] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const send = async (t: string) => {
    if (!t.trim() || busy) return
    setVal(''); setBusy(true); setErr('')
    setList(p => [...p, {role:'user',text:t}, {role:'ai',text:''}])
    try {
      let tk = Taro.getStorageSync('token')
      if (!tk) {
        const r = await Taro.request({url:API+'/api/wx/login',method:'POST',header:{'Content-Type':'application/json'},data:{code:'dev'}})
        const d = r.data as any
        if (d.code!==200) { setErr('登录失败: '+d.message); setBusy(false); return }
        tk = d.data.token; Taro.setStorageSync('token', tk)
      }
      const r2 = await Taro.request({url:API+'/api/profile/chat',method:'POST',header:{'Content-Type':'application/json',Authorization:'Bearer '+tk},data:{message:t}})
      const d2 = r2.data as any
      if (d2.code===200) { Taro.showToast({title:'已发送',icon:'none'}) }
      else { setErr('请求失败: '+d2.message) }
    } catch(e:any) { setErr('网络错误: '+(e.errMsg||'')) }
    setBusy(false)
  }

  return (
    <View className='page'>
      <View className='top'>
        <View className='rounded p-3 mx-3' style={{background:'#6c5ce715'}}>
          <Text className='title'>对话画像构建</Text>
          <Text className='sub'>通过自然对话让AI了解你，自动构建6维学习画像</Text>
        </View>
      </View>
      {err ? <View className='err'><Text>{err}</Text></View> : null}
      <ScrollView scrollY className='body' scrollTop={99999}>
        {list.length===0 ? <View className='tips'>
          <Text className='hint'>试试下面的开场白</Text>
          {TIPS.map((q,i)=>(
            <View key={i} className='chip' onClick={()=>send(q)}>
              <Text>{q}</Text>
            </View>
          ))}
        </View> : list.map((m,i)=>(
          <View key={i} className={m.role==='user'?'row-r':'row-l'}>
            <View className={m.role==='user'?'b-r':'b-l'}>
              <Text>{m.text||'思考中...'}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View className='bar'>
        <Input className='inp' value={val} onInput={(e:any)=>setVal(e.detail.value)} onConfirm={()=>send(val)} placeholder='说说你的学习情况...' disabled={busy} />
        <Button className='btn' onClick={()=>send(val)} loading={busy} size='mini'>发送</Button>
      </View>
    </View>
  )
}
