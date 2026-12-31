import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, configured } from './supabase'
import { Send, MessageCircle, Users, LogOut, ShieldAlert, Hash, Menu, X, Radio } from 'lucide-react'

type Room = { id: string; name: string; description: string }
type ChatMessage = { id: string; room_id: string; user_id: string; username: string; body: string; created_at: string }
const fallbackRooms: Room[] = [
  {id:'general',name:'Genel Sohbet',description:'Herkes burada buluşuyor'},
  {id:'friendship',name:'Arkadaşlık',description:'Yeni insanlarla tanış'},
  {id:'music',name:'Müzik',description:'Müzik üzerine konuş'},
  {id:'games',name:'Oyun',description:'Oyun dünyası'},
  {id:'technology',name:'Teknoloji',description:'Teknoloji ve yenilikler'}
]
const time = (value: string) => new Date(value).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})
const safeName = (value: string) => value.trim().replace(/[<>]/g,'').slice(0,24)

export default function App() {
  const [session,setSession] = useState<any>(null)
  const [rooms,setRooms] = useState<Room[]>(fallbackRooms)
  const [roomId,setRoomId] = useState('general')
  const [messages,setMessages] = useState<ChatMessage[]>([])
  const [username,setUsername] = useState('')
  const [draft,setDraft] = useState('')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [authMode,setAuthMode] = useState<'login'|'signup'>('signup')
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const [onlineCount,setOnlineCount] = useState(1)
  const [menuOpen,setMenuOpen] = useState(false)
  const [reporting,setReporting] = useState<string|null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const currentRoom = rooms.find(r=>r.id===roomId) || rooms[0]

  useEffect(()=>{
    if (!supabase) return
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s)=>setSession(s))
    return ()=>subscription.unsubscribe()
  },[])

  useEffect(()=>{
    if (!session || !supabase) return
    const loadProfile = async () => {
      const {data} = await supabase!.from('profiles').select('username').eq('id',session.user.id).maybeSingle()
      if (data?.username) setUsername(data.username)
    }
    const loadRooms = async () => {
      const {data,error} = await supabase!.from('rooms').select('id,name,description').order('sort_order')
      if (!error && data?.length) { setRooms(data); if (!data.some(r=>r.id===roomId)) setRoomId(data[0].id) }
    }
    loadProfile(); loadRooms()
  },[session])

  useEffect(()=>{
    if (!session || !supabase || !roomId) { setMessages([]); return }
    let alive = true
    const load = async () => {
      const {data,error} = await supabase!.from('messages')
        .select('id,room_id,user_id,body,created_at,profiles(username)')
        .eq('room_id',roomId).order('created_at',{ascending:true}).limit(100)
      if (!alive) return
      if (error) { setNotice(error.message); return }
      setMessages((data||[]).map((m:any)=>({...m,username:m.profiles?.username||'Kullanıcı'})))
    }
    load()
    const channel = supabase.channel('room:'+roomId)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`room_id=eq.${roomId}`},async payload=>{
        const m:any = payload.new
        const {data} = await supabase!.from('profiles').select('username').eq('id',m.user_id).maybeSingle()
        if (alive) setMessages(old=>old.some(x=>x.id===m.id)?old:[...old,{...m,username:data?.username||'Kullanıcı'}])
      }).subscribe()
    const presence = supabase.channel('presence:'+roomId,{config:{presence:{key:session.user.id}}})
    presence.on('presence',{event:'sync'},()=>setOnlineCount(Object.keys(presence.presenceState()).length))
      .subscribe(async status=>{if(status==='SUBSCRIBED') await presence.track({online_at:new Date().toISOString()})})
    return ()=>{alive=false;supabase!.removeChannel(channel);supabase!.removeChannel(presence)}
  },[session,roomId])

  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'})},[messages])

  const submitAuth = async (e:FormEvent) => {
    e.preventDefault(); if(!supabase) return
    setBusy(true); setNotice('')
    try {
      if(authMode==='signup'){
        const clean=safeName(username)
        if(clean.length<3) throw new Error('Kullanıcı adı en az 3 karakter olmalı.')
        const {data,error}=await supabase.auth.signUp({email,password,options:{data:{username:clean}}})
        if(error) throw error
        if(data.session) setNotice('Hesabın oluşturuldu. Hoş geldin!')
        else setNotice('Kayıt bağlantısı e-posta adresine gönderildi. E-postanı doğrula, sonra giriş yap.')
      } else {
        const {error}=await supabase.auth.signInWithPassword({email,password}); if(error) throw error
      }
    } catch(err:any){setNotice(err.message||'İşlem tamamlanamadı.')}
    finally{setBusy(false)}
  }

  const sendMessage = async (e:FormEvent) => {
    e.preventDefault()
    const body=draft.trim()
    if(!body || !supabase || !session) return
    if(body.length>500){setNotice('Mesaj en fazla 500 karakter olabilir.');return}
    setBusy(true);setNotice('')
    const {error}=await supabase.rpc('send_chat_message',{p_room_id:roomId,p_body:body})
    if(error) setNotice(error.message)
    else setDraft('')
    setBusy(false)
  }

  const reportMessage = async (messageId:string) => {
    if(!supabase) return
    const reason=window.prompt('Şikâyet nedenini kısaca yaz (ör. hakaret, spam, kişisel bilgi):')
    if(!reason?.trim()) return
    const {error}=await supabase.from('reports').insert({message_id:messageId,reason:reason.trim().slice(0,300)})
    setNotice(error?'Şikâyet gönderilemedi.':'Şikâyetin moderasyon ekibine iletildi.')
    setReporting(null)
  }

  const logout=async()=>{await supabase?.auth.signOut();setMessages([]);setNotice('Oturum kapatıldı.')}
  const activeMessages=useMemo(()=>messages,[messages])

  if(!configured) return <main className="setup"><div className="brand"><div className="logo"><MessageCircle/></div><div><h1>Sohbet Dünyası</h1><p>Bir araya gel, sohbet et.</p></div></div><section className="setup-card"><h2>Kurulum için bir adım kaldı</h2><p>Gerçek hesaplar ve canlı mesajlaşma için Supabase projesinin bağlantı bilgileri gerekiyor. Proje dosyalarındaki <code>.env.example</code> dosyasını <code>.env</code> olarak kopyalayıp Supabase URL ve anon key değerlerini ekle. Ayrıntılı kurulum <code>README.md</code> dosyasında.</p><div className="steps"><span>1</span> Supabase projesi oluştur <span>2</span> <code>supabase/schema.sql</code> dosyasını SQL Editor'de çalıştır <span>3</span> .env değerlerini gir <span>4</span> npm install ve npm run dev</div><p className="muted">Gizli service_role anahtarını asla tarayıcıya veya .env dosyasındaki VITE_ değişkenlerine koyma.</p></section></main>

  if(!session) return <main className="auth-shell"><div className="auth-card"><div className="brand"><div className="logo"><MessageCircle/></div><div><h1>Sohbet Dünyası</h1><p>Güvenli ve keyifli sohbet alanı</p></div></div><div className="auth-tabs"><button className={authMode==='signup'?'selected':''} onClick={()=>setAuthMode('signup')}>Kayıt ol</button><button className={authMode==='login'?'selected':''} onClick={()=>setAuthMode('login')}>Giriş yap</button></div><form onSubmit={submitAuth} className="auth-form">{authMode==='signup'&&<label>Kullanıcı adı<input value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={24} required placeholder="Örn. MaviKedi"/></label>}<label>E-posta<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="ornek@eposta.com"/></label><label>Şifre<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required placeholder="En az 8 karakter"/></label><button className="primary full" disabled={busy}>{busy?'Bekle...':authMode==='signup'?'Hesap oluştur':'Giriş yap'}</button></form>{notice&&<p className="notice">{notice}</p>}<p className="muted small">Kayıt olarak topluluk kurallarını kabul edersin. Kişisel bilgilerini herkese açık mesajlarda paylaşma.</p></div></main>

  return <main className="app-shell"><aside className={`sidebar ${menuOpen?'open':''}`}><div className="brand"><div className="logo"><MessageCircle/></div><div><h1>Sohbet Dünyası</h1><p>Topluluğa hoş geldin</p></div><button className="icon-btn close-menu" onClick={()=>setMenuOpen(false)}><X/></button></div><div className="section-label">SOHBET ODALARI</div><nav>{rooms.map(r=><button key={r.id} className={`room ${roomId===r.id?'active':''}`} onClick={()=>{setRoomId(r.id);setMenuOpen(false)}}><Hash size={17}/><span>{r.name}</span></button>)}</nav><div className="sidebar-bottom"><div className="online-pill"><span className="dot"/>{onlineCount} çevrimiçi (bu oda)</div><div className="profile"><div className="avatar">{(username||'K').slice(0,1).toUpperCase()}</div><div className="profile-info"><b>{username||'Kullanıcı'}</b><small>Üye</small></div><button className="icon-btn" title="Çıkış yap" onClick={logout}><LogOut size={18}/></button></div></div></aside><section className="chat-area"><header className="chat-header"><button className="icon-btn mobile-menu" onClick={()=>setMenuOpen(true)}><Menu/></button><div><h2>{currentRoom?.name}</h2><p>{currentRoom?.description||'Herkese açık sohbet odası'}</p></div><div className="live"><Radio size={15}/> CANLI</div></header><div className="safety-note"><ShieldAlert size={16}/> Şifre, telefon, adres gibi özel bilgileri paylaşma. Saygılı ol; uygunsuz mesajları şikâyet et.</div><div className="messages">{activeMessages.length===0?<div className="empty"><MessageCircle size={35}/><h3>İlk mesajı sen gönder</h3><p>Bu odada sohbet henüz başlamadı.</p></div>:activeMessages.map(m=><article className="message" key={m.id}><div className="avatar">{(m.username||'K').slice(0,1).toUpperCase()}</div><div className="message-content"><div className="message-meta"><b>{m.username}</b><time>{time(m.created_at)}</time></div><p>{m.body}</p></div><button className="report-btn" title="Mesajı şikâyet et" onClick={()=>reportMessage(m.id)}><ShieldAlert size={16}/></button></article>)}<div ref={bottomRef}/></div><form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={500} placeholder={`${currentRoom?.name||'Sohbet'} odasına mesaj yaz...`} aria-label="Mesaj" /><span className="char-count">{draft.length}/500</span><button className="send-btn" disabled={!draft.trim()||busy} aria-label="Gönder"><Send size={19}/></button></form><footer>Topluluk kurallarına uy · Mesajlar herkese açıktır</footer></section></main>
}