const API = "https://discord.com/api/v10";
const SNOWFLAKE = /^\d{17,21}$/;

const defaults = () => ({
  modules:{antiswear:true,antiraid:false,automod:true,games:true,levels:true,welcome:true,logs:false,autorole:false},
  protection:{bannedWords:["scamlink","badword","سبام"],antiLinkEnabled:true,antiSpamLimit:5,raidJoinThreshold:6,slowmodeSeconds:0,syncDiscordAutoMod:true},
  entertainment:{gameChannelId:"",unoEnabled:true,unoStartingCards:7,unoTurnSeconds:30,unoStickerPack:"application-emojis",unoCustomAssets:{redEmojiOrUrl:"🟥",blueEmojiOrUrl:"🟦",greenEmojiOrUrl:"🟩",yellowEmojiOrUrl:"🟨",wildEmojiOrUrl:"🃏",drawTwoStickerId:""},xpPerMessage:15},
  welcome:{channelId:"",messageTemplate:"أهلاً {user} في {server}! عددنا الآن {count} عضو.",useEmbed:true,dmWelcome:false},
  roles:{autoRoleId:"",mutedRoleId:"",adminOnlyDashboard:true},
  logs:{logChannelId:"",logDeletedMessages:true,logMemberJoins:true,logModActions:true}
});
const json = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...headers}});
const random = (n=32) => Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
const roleLabel = (g) => g.owner ? "Owner" : ((BigInt(g.permissions||"0") & 0x20n) ? "Administrator" : "Manager");
const frontendOrigin = (env) => { try { return new URL(env.FRONTEND_URL).origin; } catch { return ""; } };
const NONCE = /^[a-zA-Z0-9]{16,64}$/;
const cors = (req,env) => {
  const origin=req.headers.get("Origin")||"";
  const allowed=frontendOrigin(env);
  if(origin && origin!==allowed) return null;
  return {"Access-Control-Allow-Origin":allowed,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization","Vary":"Origin"};
};
async function discord(path, token, init={}) {
  return fetch(API+path,{...init,headers:{Authorization:token.startsWith("Bot ")||token.startsWith("Bearer ")?token:"Bot "+token,...(init.headers||{})}});
}
async function session(req,env) {
  const h=req.headers.get("Authorization")||"";
  const token=h.startsWith("Bearer ")?h.slice(7):"";
  if(!token) return null;
  const raw=await env.VALK_KV.get("session:"+token);
  if(!raw) return null;
  const s=JSON.parse(raw);
  if(s.expiresAt<Date.now()){await env.VALK_KV.delete("session:"+token);return null;}
  return {...s,token};
}
async function settings(env,gid) {
  const raw=await env.VALK_KV.get("guild:"+gid);
  return raw?JSON.parse(raw):defaults();
}
function merge(base,part) {
  const out=structuredClone(base);
  for(const section of ["modules","protection","entertainment","welcome","roles","logs"]) {
    if(part?.[section] && typeof part[section]==="object") out[section]={...out[section],...part[section]};
  }
  if(part?.entertainment?.unoCustomAssets) out.entertainment.unoCustomAssets={...base.entertainment.unoCustomAssets,...part.entertainment.unoCustomAssets};
  if(Array.isArray(out.protection.bannedWords)) out.protection.bannedWords=out.protection.bannedWords.filter(x=>typeof x==="string").slice(0,60);
  return out;
}
async function save(env,gid,part) {
  const next=merge(await settings(env,gid),part);
  await env.VALK_KV.put("guild:"+gid,JSON.stringify(next));
  return next;
}
async function authorizedGuild(s,gid){return !!s && s.guilds.some(g=>g.id===gid);}
async function route(req,env) {
  const url=new URL(req.url), path=url.pathname, method=req.method;
  const headers=cors(req,env);
  if(!headers) return json({error:"Origin not allowed"},403);
  if(method==="OPTIONS") return new Response(null,{status:204,headers});
  const reply=(data,status=200)=>json(data,status,headers);
  if(path==="/api/auth/url" && method==="GET") {
    const missing=["DISCORD_CLIENT_ID","DISCORD_CLIENT_SECRET","FRONTEND_URL","WORKER_URL"].filter(k=>!env[k]);
    if(missing.length) return reply({configured:false,missing});
    const nonce=url.searchParams.get("nonce")||"";
    const state=random(24); await env.VALK_KV.put("oauth:"+state,NONCE.test(nonce)?nonce:"1",{expirationTtl:600});
    const redirectUri=env.WORKER_URL.replace(/\/+$/,"")+"/auth/callback";
    const q=new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,response_type:"code",redirect_uri:redirectUri,scope:"identify guilds",state});
    return reply({configured:true,url:"https://discord.com/oauth2/authorize?"+q.toString(),redirectUri});
  }
  if(path==="/auth/callback" && method==="GET") {
    const code=url.searchParams.get("code"),state=url.searchParams.get("state"),err=url.searchParams.get("error");
    const fail=(msg)=>new Response(`<html><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;background:#080817;color:white;text-align:center;padding:40px"><h2>Valk</h2><p>${String(msg).replace(/[<>&"]/g,"")}</p><script>if(window.opener)window.opener.postMessage({type:"OAUTH_AUTH_ERROR",error:${JSON.stringify(String(msg))}},${JSON.stringify(frontendOrigin(env))});setTimeout(()=>window.close(),1200)</script></body></html>`,{headers:{"content-type":"text/html; charset=utf-8"}});
    if(err) return fail(err);
    const stateVal=state?await env.VALK_KV.get("oauth:"+state):null;
    if(!code||!state||!stateVal) return fail("Invalid or expired OAuth state");
    await env.VALK_KV.delete("oauth:"+state);
    const redirectUri=env.WORKER_URL.replace(/\/+$/,"")+"/auth/callback";
    const body=new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:"authorization_code",code,redirect_uri:redirectUri});
    const tr=await fetch("https://discord.com/api/oauth2/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
    if(!tr.ok) return fail("Discord token exchange failed");
    const tok=await tr.json();
    const uh={Authorization:"Bearer "+tok.access_token};
    const [ur,gr]=await Promise.all([fetch(API+"/users/@me",{headers:uh}),fetch(API+"/users/@me/guilds",{headers:uh})]);
    if(!ur.ok||!gr.ok) return fail("Unable to read Discord account");
    const user=await ur.json(),all=await gr.json();
    const guilds=all.filter(g=>g.owner||((BigInt(g.permissions||"0")&0x20n)!==0n));
    const ticket=random(32), expiresAt=Date.now()+7*24*60*60*1000;
    await env.VALK_KV.put("session:"+ticket,JSON.stringify({user,guilds,expiresAt}),{expirationTtl:604800});
    if(NONCE.test(stateVal)) await env.VALK_KV.put("ticket:"+stateVal,ticket,{expirationTtl:300});
    return new Response(`<html><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;background:#080817;color:white;text-align:center;padding:40px"><h2>Valk</h2><p>تم تسجيل الدخول بنجاح. يمكنك إغلاق هذه النافذة.</p><script>if(window.opener)window.opener.postMessage({type:"OAUTH_AUTH_SUCCESS",token:${JSON.stringify(ticket)}},${JSON.stringify(frontendOrigin(env))});setTimeout(()=>window.close(),700)</script></body></html>`,{headers:{"content-type":"text/html; charset=utf-8"}});
  }
  if(path==="/api/auth/claim"&&method==="GET"){
    const nonce=url.searchParams.get("nonce")||"";
    if(!NONCE.test(nonce)) return reply({error:"Invalid nonce"},400);
    const t=await env.VALK_KV.get("ticket:"+nonce);
    if(!t) return reply({pending:true});
    await env.VALK_KV.delete("ticket:"+nonce);
    return reply({token:t});
  }
  if(path==="/api/health"&&method==="GET"){
    const cid=env.DISCORD_CLIENT_ID||"";
    let frontendHasPath=false;try{const u=new URL(env.FRONTEND_URL);frontendHasPath=u.pathname!=="/"||!!u.search||!!u.hash;}catch{}
    return reply({ok:true,kvBound:!!env.VALK_KV,clientIdSet:!!cid,clientIdValid:SNOWFLAKE.test(cid),clientSecretSet:!!env.DISCORD_CLIENT_SECRET,botTokenSet:!!env.DISCORD_BOT_TOKEN,frontendOrigin:frontendOrigin(env)||null,frontendUrlHadPath:frontendHasPath,workerUrl:env.WORKER_URL||null,redirectUriToAddInDiscord:env.WORKER_URL?env.WORKER_URL.replace(/\/+$/,"")+"/auth/callback":null});
  }
  if(path==="/api/auth/status"&&method==="GET"){
    const s=await session(req,env),clientId=env.DISCORD_CLIENT_ID||"",valid=SNOWFLAKE.test(clientId);
    return reply({connected:!!s,oauthConfigured:!!(valid&&env.DISCORD_CLIENT_SECRET&&env.WORKER_URL),clientIdConfigured:!!clientId,clientIdValid:valid,secretLooksLikeBotToken:false,clientId:valid?clientId:null,redirectUri:(env.WORKER_URL||"")+"/auth/callback",inviteUrl:valid?`https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`:null,user:s?.user||null,guilds:s?s.guilds.map(g=>({...g,roleLabel:roleLabel(g)})):[]});
  }
  if(path==="/api/auth/logout"&&method==="POST"){
    const s=await session(req,env); if(s) await env.VALK_KV.delete("session:"+s.token);
    return reply({ok:true});
  }
  if(path==="/api/bot/status"&&method==="GET"){
    if(!env.DISCORD_BOT_TOKEN) return reply({configured:false,verified:false,botUsername:null,botId:null,botAvatar:null,guildCount:0,botGuildIds:[]});
    const [mr,gr]=await Promise.all([discord("/users/@me",env.DISCORD_BOT_TOKEN),discord("/users/@me/guilds",env.DISCORD_BOT_TOKEN)]);
    if(!mr.ok) return reply({configured:true,verified:false,botUsername:null,botId:null,botAvatar:null,guildCount:0,botGuildIds:[]});
    const me=await mr.json(),gs=gr.ok?await gr.json():[];
    return reply({configured:true,verified:true,botUsername:me.global_name||me.username,botId:me.id,botAvatar:me.avatar?`https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`:null,guildCount:gs.length,botGuildIds:gs.map(g=>g.id)});
  }
  if(path==="/api/dashboard/modules"&&method==="GET"){
    const gid=url.searchParams.get("guildId")||"default",s=await session(req,env);
    if(gid!=="default"&&!await authorizedGuild(s,gid)) return reply({error:"Unauthorized guild access"},403);
    const st=await settings(env,gid);return reply({guildId:gid,modules:st.modules,settings:st});
  }
  if(path==="/api/dashboard/modules"&&method==="POST"){
    const s=await session(req,env);if(!s)return reply({error:"Authentication required"},401);
    const b=await req.json(),gid=typeof b.guildId==="string"?b.guildId:"default";
    if(gid!=="default"&&!await authorizedGuild(s,gid))return reply({error:"Forbidden guild"},403);
    if(!b.modules||typeof b.modules!=="object")return reply({error:"Invalid modules payload"},400);
    const st=await save(env,gid,{modules:b.modules});return reply({ok:true,guildId:gid,modules:st.modules,settings:st});
  }
  const detail=path.match(/^\/api\/guilds\/(\d{17,21})\/details$/);
  if(detail&&method==="GET"){
    const gid=detail[1],s=await session(req,env),g=s?.guilds.find(x=>x.id===gid);
    if(!g)return reply({error:"You do not have admin permissions for this server"},403);
    const st=await settings(env,gid);
    if(!env.DISCORD_BOT_TOKEN)return reply({botPresent:false,roleLabel:roleLabel(g),guildInfo:{id:g.id,name:g.name,icon:g.icon,memberCount:null,onlineCount:null,boostCount:null},channels:[],roles:[],stickers:[],autoModRulesCount:0,settings:st});
    const gh={Authorization:"Bot "+env.DISCORD_BOT_TOKEN};
    const gr=await fetch(API+`/guilds/${gid}?with_counts=true`,{headers:gh});
    if(!gr.ok)return reply({botPresent:false,roleLabel:roleLabel(g),guildInfo:{id:g.id,name:g.name,icon:g.icon,memberCount:null,onlineCount:null,boostCount:null},channels:[],roles:[],stickers:[],autoModRulesCount:0,settings:st});
    const gd=await gr.json();
    const [cr,rr,sr,ar]=await Promise.all(["channels","roles","stickers","auto-moderation/rules"].map(x=>fetch(API+`/guilds/${gid}/${x}`,{headers:gh})));
    const [cs,rs,ss,ars]=await Promise.all([cr,rr,sr,ar].map(r=>r.ok?r.json():[]));
    return reply({botPresent:true,roleLabel:roleLabel(g),guildInfo:{id:gd.id,name:gd.name,icon:gd.icon,memberCount:gd.approximate_member_count??null,onlineCount:gd.approximate_presence_count??null,boostCount:gd.premium_subscription_count??0},channels:cs.filter(c=>c.type===0||c.type===5).sort((a,b)=>a.position-b.position).map(c=>({id:c.id,name:c.name,slowmode:c.rate_limit_per_user||0})),roles:rs.filter(r=>r.name!=="@everyone"&&!r.managed).sort((a,b)=>b.position-a.position).map(r=>({id:r.id,name:r.name})),stickers:ss.map(x=>({id:x.id,name:x.name})),autoModRulesCount:ars.length,settings:st});
  }
  const settingsRoute=path.match(/^\/api\/guilds\/(\d{17,21})\/settings$/);
  if(settingsRoute&&method==="POST"){
    const gid=settingsRoute[1],s=await session(req,env);if(!await authorizedGuild(s,gid))return reply({error:"Unauthorized guild access"},403);
    const b=await req.json(),st=await save(env,gid,b);
    let autoModSynced=false,note="Saved to Cloudflare KV";
    if(env.DISCORD_BOT_TOKEN&&st.protection.syncDiscordAutoMod){
      try{
        const h={Authorization:"Bot "+env.DISCORD_BOT_TOKEN,"Content-Type":"application/json"};
        const rr=await fetch(API+`/guilds/${gid}/auto-moderation/rules`,{headers:h});
        if(rr.ok){
          const rules=await rr.json(),old=rules.find(x=>x.name==="Valk Protection Shield");
          const payload={name:"Valk Protection Shield",event_type:1,trigger_type:1,trigger_metadata:{keyword_filter:st.protection.bannedWords.slice(0,50).length?st.protection.bannedWords.slice(0,50):["scamlink"]},actions:[{type:1}],enabled:st.modules.antiswear};
          const wr=await fetch(API+`/guilds/${gid}/auto-moderation/rules${old?"/"+old.id:""}`,{method:old?"PATCH":"POST",headers:h,body:JSON.stringify(payload)});
          autoModSynced=wr.ok;if(autoModSynced)note="Synced directly with Discord AutoMod";
        }
      }catch{}
    }
    return reply({ok:true,guildId:gid,settings:st,discordSync:{autoModSynced,note}});
  }
  const action=path.match(/^\/api\/guilds\/(\d{17,21})\/actions\/(slowmode|send-embed)$/);
  if(action&&method==="POST"){
    const gid=action[1],kind=action[2],s=await session(req,env);
    if(!await authorizedGuild(s,gid))return reply({error:"Unauthorized guild access"},403);
    const b=await req.json(),cid=b.channelId;
    if(typeof cid!=="string"||!SNOWFLAKE.test(cid))return reply({error:"Invalid channel ID"},400);
    const h={Authorization:"Bot "+(env.DISCORD_BOT_TOKEN||""),"Content-Type":"application/json"};
    if(!env.DISCORD_BOT_TOKEN)return reply({error:"Bot token not configured"},400);
    const ch=await fetch(API+`/channels/${cid}`,{headers:h});if(!ch.ok)return reply({error:"Channel not accessible by Valk Bot"},404);
    const chj=await ch.json();if(chj.guild_id!==gid)return reply({error:"Channel does not belong to selected guild"},403);
    if(kind==="slowmode"){
      const seconds=Math.max(0,Math.min(21600,Math.round(Number(b.seconds)||0)));
      const wr=await fetch(API+`/channels/${cid}`,{method:"PATCH",headers:h,body:JSON.stringify({rate_limit_per_user:seconds})});
      if(!wr.ok)return reply({error:"Bot lacks Manage Channels permission"},400);
      const old=await settings(env,gid);await save(env,gid,{protection:{...old.protection,slowmodeSeconds:seconds}});
      return reply({ok:true,channelId:cid,slowmode:seconds});
    }
    const st=await settings(env,gid),g=s.guilds.find(x=>x.id===gid),uno=b.kind==="uno";
    const payload=uno?{embeds:[{color:0x0a0a0d,title:"Valk UNO Arena — طاولة أونو جاهزة",description:`تم إطلاق طاولة **UNO** من لوحة تحكم **${g.name}**\nطريقة عرض الأوراق: \`${st.entertainment.unoStickerPack}\`\nاستخدم الأمر \`/uno\` للبدء!` }]}:{embeds:[{color:0x0a0a0d,title:`Valk — تجربة الترحيب (${g.name})`,description:st.welcome.messageTemplate.replace("{user}",`<@${s.user.id}>`).replace("{server}",g.name).replace("{count}","100")}]};
    const wr=await fetch(API+`/channels/${cid}/messages`,{method:"POST",headers:h,body:JSON.stringify(payload)});
    if(!wr.ok)return reply({error:"Bot lacks Send Messages permission"},400);
    return reply({ok:true,channelId:cid});
  }
  if(path.startsWith("/api/bot/config/")&&method==="GET"){
    const auth=req.headers.get("Authorization")||"",expected="Bearer "+(env.DISCORD_BOT_TOKEN||"");
    if(!env.DISCORD_BOT_TOKEN||auth!==expected)return reply({error:"Unauthorized bot sync token"},401);
    const gid=decodeURIComponent(path.split("/").pop()||"default"),st=await settings(env,gid);
    return reply({guildId:gid,modules:st.modules,settings:st});
  }
  return reply({error:"Not found"},404);
}
export default {
  async fetch(req,env) {
    try {
      const res=await route(req,env);
      const h=new Headers(res.headers);
      h.set("X-Content-Type-Options","nosniff");
      h.set("Referrer-Policy","strict-origin-when-cross-origin");
      return new Response(res.body,{status:res.status,headers:h});
    } catch(e) {
      let h={};try{h=cors(req,env)||{};}catch{}
      return json({error:"Internal Worker error",message:String((e&&e.message)||e).slice(0,160)},500,h);
    }
  }
};
