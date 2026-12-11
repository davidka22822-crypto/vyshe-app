import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const token = process.env.BOT_TOKEN;
if (!token) throw new Error('BOT_TOKEN is required');
const admins = (process.env.ADMIN_IDS || '').split(',').map(Number).filter(Boolean);
const support = (process.env.SUPPORT_USERNAME || '').replace(/^@/, '');
const app = process.env.APP_URL || 'https://vyshe-app.ddavidkaa22822.workers.dev/';
const dbPath = process.env.DB_PATH || '/data/bot.sqlite';
mkdirSync(dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec("CREATE TABLE IF NOT EXISTS keys(code TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'free',uid INTEGER,ref TEXT UNIQUE); CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT)");
const add = db.prepare("INSERT OR IGNORE INTO keys(code) VALUES(?)");
const stock = () => db.prepare("SELECT COUNT(*) n FROM keys WHERE status='free'").get().n;
const api = async (method, body={}) => {
 const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json(); if(!j.ok) throw new Error(j.description); return j.result;
};
const send=(id,text,reply_markup)=>api('sendMessage',{chat_id:id,text,parse_mode:'HTML',disable_web_page_preview:true,reply_markup});
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
async function issue(uid,ref) {
 db.exec('BEGIN IMMEDIATE');
 try {
  let old=db.prepare('SELECT code FROM keys WHERE ref=?').get(ref);
  if(old){db.exec('COMMIT');return old.code;}
  let row=db.prepare("SELECT code FROM keys WHERE status='free' LIMIT 1").get();
  if(!row){db.exec('COMMIT');return null;}
  db.prepare("UPDATE keys SET status='issued',uid=?,ref=? WHERE code=? AND status='free'").run(uid,ref,row.code);
  db.exec('COMMIT');return row.code;
 } catch(e){db.exec('ROLLBACK');throw e;}
}
const menu={inline_keyboard:[[{text:'Открыть приложение',url:app}],[{text:'Купить ВЫШЕ — 30 ДНЕЙ · 190 ₽',callback_data:'buy'}],[{text:'О программе',callback_data:'about'}],[{text:'Поддержка',...(support?{url:'https://t.me/'+support}:{callback_data:'support'})}]]};
async function handle(u){
 if(u.callback_query){
  const q=u.callback_query; await api('answerCallbackQuery',{callback_query_id:q.id});
  const id=q.message.chat.id;
  if(q.data==='about') return send(id,'ВЫШЕ — программа на 30 дней: мышление, дисциплина, финансовая грамотность и самообразование. Стоимость: 190 ₽.',menu);
  if(q.data==='buy') return send(id,'Оплата пока не подключена. Для ручной покупки напиши в поддержку.',menu);
  if(q.data==='support') return send(id,support?'Поддержка: @'+support:'Поддержка скоро появится.');
 }
 const m=u.message;if(!m)return;
 const id=m.chat.id,uid=m.from?.id,text=(m.text||'').trim(),[cmd,...parts]=text.split(/\s+/),arg=parts.join(' ');
 if(uid) db.prepare('INSERT OR IGNORE INTO users(id,username) VALUES(?,?)').run(uid,m.from.username||null);
 if(cmd==='/start')return send(id,'Добро пожаловать в ВЫШЕ! Программа саморазвития на 30 дней.',menu);
 if(cmd==='/app'||cmd==='/progress')return send(id,'Открой приложение ВЫШЕ:',{inline_keyboard:[[{text:'Открыть приложение',url:app}]]});
 if(cmd==='/help')return send(id,'/start — меню\n/app — приложение\n/progress — прогресс\n/mykey — мои ключи\n/stock — остаток (админ)\n/addkeys — добавить ключи (админ)\n/give ID REF — выдать ключ (админ)');
 if(cmd==='/support')return send(id,support?'Поддержка: @'+support:'Поддержка скоро появится.');
 if(cmd==='/mykey'){const rows=db.prepare('SELECT code FROM keys WHERE uid=?').all(uid);return send(id,rows.length?'Твои ключи:\n'+rows.map(x=>'<code>'+esc(x.code)+'</code>').join('\n'):'У тебя пока нет ключей.');}
 if(['/stock','/addkeys','/give'].includes(cmd)){
  if(!admins.includes(uid)||m.chat.type!=='private')return;
  if(cmd==='/stock')return send(id,'Свободно ключей: '+stock());
  if(cmd==='/addkeys'){const vals=arg.split(/[\\s,;]+/).filter(Boolean);let n=0;for(const v of vals)if(/^[A-Za-z0-9-]{6,40}$/.test(v))n+=add.run(v.toUpperCase()).changes;return send(id,'Добавлено: '+n+'\nСвободно: '+stock());}
  if(cmd==='/give'){const [target,ref]=arg.split(/\s+/);if(!/^\\d+$/.test(target||''))return send(id,'Формат: /give TELEGRAM_ID REF');const code=await issue(Number(target),'manual:'+(ref||Date.now()));if(!code)return send(id,'Ключи закончились.');await send(Number(target),'Твой ключ активации: <code>'+esc(code)+'</code>');return send(id,'Ключ выдан. Осталось: '+stock());}
 }
}
let offset=0;
console.log('Starting Telegram bot polling...');
await api('deleteWebhook',{drop_pending_updates:false});
console.log('Bot connected:',(await api('getMe')).username);
while(true){
 try{const updates=await api('getUpdates',{offset,timeout:30,allowed_updates:['message','callback_query']});for(const u of updates){offset=u.update_id+1;try{await handle(u)}catch(e){console.error('Update failed:',String(e).slice(0,300));}}}
 catch(e){console.error('Polling error:',String(e).slice(0,300));await new Promise(r=>setTimeout(r,3000));}
}
