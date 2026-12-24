(function(){
'use strict';
const $=id=>document.getElementById(id);
const URL='https://efsdyljjwwlergoipzsw.supabase.co';
const KEY='sb_publishable_X7KmEOP_83AEgBsQdLb7lQ_NTvkxzBI';
const LOCAL='resultora_v2_records';
let client=null,user=null,busy=false;

const msg=s=>$('cloudStatus').textContent=s;

function ui(u){
  user=u;
  $('authForm').hidden=!!u;
  $('cloudActions').hidden=!u;
  $('accountName').textContent=u?'Signed in: '+u.email:'';
}

function valid(records){
  return Array.isArray(records)&&records.every(r=>
    r&&typeof r.student==='string'&&
    typeof r.roll==='string'&&
    Array.isArray(r.subjects)&&r.subjects.length>0&&
    r.subjects.every(s=>s&&typeof s.name==='string'&&
      Number.isFinite(Number(s.marks))&&
      Number.isFinite(Number(s.max))&&
      Number(s.max)>0&&Number(s.marks)>=0&&
      Number(s.marks)<=Number(s.max)));
}

async function run(fn){
  if(busy)return;
  busy=true;
  try{
    if(!client)throw Error('Check internet and reload.');
    await fn();
  }catch(e){
    msg(e.message||'Cloud request failed.');
  }finally{busy=false;}
}

function credentials(){
  const email=$('authEmail').value.trim();
  const password=$('authPass').value;
  if(!email||!password||!$('authForm').reportValidity())
    throw Error('Enter a valid email and password.');
  return {email,password};
}

$('authForm').onsubmit=e=>{
  e.preventDefault();
  run(async()=>{
    const {data,error}=await client.auth.signInWithPassword(credentials());
    if(error)throw error;
    ui(data.user);
    $('authPass').value='';
    msg('Signed in.');
  });
};

$('signup').onclick=()=>run(async()=>{
  const {data,error}=await client.auth.signUp(credentials());
  if(error)throw error;
  $('authPass').value='';
  if(data.session){
    ui(data.user);
    msg('Account created.');
  }else{
    msg('Check your email to confirm your account.');
  }
});

$('signout').onclick=()=>run(async()=>{
  const {error}=await client.auth.signOut();
  if(error)throw error;
  ui(null);
  msg('Signed out. Local records remain.');
});

$('cloudSave').onclick=()=>run(async()=>{
  if(!user)throw Error('Sign in first.');
  const records=JSON.parse(localStorage.getItem(LOCAL)||'[]');
  if(!valid(records))throw Error('Invalid local records.');
  if(!confirm('Replace cloud backup with local records?'))return;

  const {error}=await client.from('resultora_backups')
    .upsert({
      user_id:user.id,
      records,
      updated_at:new Date().toISOString()
    },{onConflict:'user_id'});

  if(error)throw error;
  msg('Cloud backup saved.');
});

$('cloudLoad').onclick=()=>run(async()=>{
  if(!user)throw Error('Sign in first.');

  const {data,error}=await client.from('resultora_backups')
    .select('records,updated_at')
    .eq('user_id',user.id).maybeSingle();

  if(error)throw error;
  if(!data)throw Error('No cloud backup found.');
  if(!valid(data.records))throw Error('Invalid backup.');

  if(!confirm('Replace ALL local records with cloud backup?'))return;
  localStorage.setItem(LOCAL,JSON.stringify(data.records));
  location.reload();
});

async function init(){
  try{
    if(!window.supabase){
      await new Promise((resolve,reject)=>{
        const s=document.createElement('script');
        s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload=resolve;
        s.onerror=reject;
        document.head.appendChild(s);
      });
    }
    client=window.supabase.createClient(URL,KEY);
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    ui(data.session?.user||null);
    client.auth.onAuthStateChange((_event,session)=>{
      ui(session?.user||null);
    });
  }catch(e){
    msg('Cloud unavailable. Check internet.');
  }
}

init();
})();
