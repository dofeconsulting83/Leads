import React, { useState, useRef, useMemo, useEffect } from "react";

const SUPABASE_URL  = "https://okbtkvjexxhjmbdmorgg.supabase.co";
const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rYnRrdmpleHhoam1iZG1vcmdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1Mjk3MzcsImV4cCI6MjA5MDEwNTczN30.vCPz-5Kj3F-NdFnw27T06qU4uhuYkGSPxUeC8S9o8dQ";
/* ===== AUTH (Supabase Auth via /api/login) : le jeton de l'utilisateur remplace la clé publique ===== */
var AUTH = { access: null, refresh: null, exp: 0 };
(function restoreAuth(){ try { var a = JSON.parse(sessionStorage.getItem("dl_auth") || "null"); if (a && a.access) AUTH = a; } catch(e) {} })();
function setAuth(a) { AUTH = a || { access: null, refresh: null, exp: 0 }; try { if (a) sessionStorage.setItem("dl_auth", JSON.stringify(a)); else sessionStorage.removeItem("dl_auth"); } catch(e) {} }
async function refreshAuth() {
  if (!AUTH.refresh) return false;
  try {
    var r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { "apikey": SUPABASE_ANON, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: AUTH.refresh }) });
    if (!r.ok) return false;
    var s = await r.json();
    setAuth({ access: s.access_token, refresh: s.refresh_token, exp: Date.now() + (s.expires_in - 60) * 1000 });
    return true;
  } catch(e) { return false; }
}
var HEADERS = { "apikey": SUPABASE_ANON, get "Authorization"() { return "Bearer " + (AUTH.access || SUPABASE_ANON); }, "Content-Type": "application/json" };
async function apiPost(path, body) {
  var r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + (AUTH.access || "") }, body: JSON.stringify(body) });
  var j = {}; try { j = await r.json(); } catch(e) {}
  if (!r.ok) throw new Error(j.error || "Erreur serveur");
  return j;
}

async function dbSelect(table, query) {
  var allRows = [], offset = 0, pageSize = 1000;
  while (true) {
    var q = (query || "") + "&limit=" + pageSize + "&offset=" + offset;
    var r = await fetch(SUPABASE_URL + "/rest/v1/" + table + "?" + q, { headers: Object.assign({}, HEADERS, { "Prefer": "count=none" }) });
    if (!r.ok) throw new Error(await r.text());
    var rows = await r.json();
    if (!Array.isArray(rows) || rows.length === 0) break;
    allRows = allRows.concat(rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }
  return allRows;
}
async function dbInsert(table, rows) {
  var batchSize = 500;
  for (var i = 0; i < rows.length; i += batchSize) {
    var r = await fetch(SUPABASE_URL + "/rest/v1/" + table, { method: "POST", headers: Object.assign({}, HEADERS, { "Prefer": "return=minimal" }), body: JSON.stringify(rows.slice(i, i + batchSize)) });
    if (!r.ok) throw new Error(await r.text());
  }
}
async function dbInsertOne(table, row) {
  var r = await fetch(SUPABASE_URL + "/rest/v1/" + table, { method: "POST", headers: Object.assign({}, HEADERS, { "Prefer": "return=minimal" }), body: JSON.stringify(row) });
  if (!r.ok) { var t = await r.text(); console.error("dbInsertOne ERROR", table, t); throw new Error(t); }
}
async function dbUpdate(table, match, data) {
  var r = await fetch(SUPABASE_URL + "/rest/v1/" + table + "?" + match, { method: "PATCH", headers: Object.assign({}, HEADERS, { "Prefer": "return=minimal" }), body: JSON.stringify(data) });
  if (!r.ok) { var t = await r.text(); console.error("dbUpdate ERROR", table, t); throw new Error(t); }
}
async function dbDelete(table, match) {
  var r = await fetch(SUPABASE_URL + "/rest/v1/" + table + "?" + match, { method: "DELETE", headers: Object.assign({}, HEADERS, { "Prefer": "return=minimal" }) });
  if (!r.ok) throw new Error(await r.text());
}
async function dbUpsert(table, rows) {
  var r = await fetch(SUPABASE_URL + "/rest/v1/" + table, { method: "POST", headers: Object.assign({}, HEADERS, { "Prefer": "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(rows) });
  if (!r.ok) throw new Error(await r.text());
}

var NETWORKS = {
  renovation: { label: "Atriome",   color: "#185FA5", light: "#E6F1FB" },
  humidite:   { label: "MurHumide", color: "#0F6E56", light: "#E1F5EE" }
};
var STATUSES = [
  { key: "nouveau",    label: "Nouveau",     bg: "#E6F1FB", color: "#0C447C" },
  { key: "contacte",   label: "Contacté",    bg: "#FAEEDA", color: "#633806" },
  { key: "rappeler",   label: "À rappeler",  bg: "#EEEDFE", color: "#3C3489" },
  { key: "rendezvous", label: "Rendez-vous", bg: "#E6F9F1", color: "#0F6E56" },
  { key: "signe",      label: "Signé",       bg: "#EAF3DE", color: "#27500A" },
  { key: "perdu",      label: "Perdu",       bg: "#FCEBEB", color: "#791F1F" },
  { key: "spam",       label: "Spam",        bg: "#F0F0F0", color: "#666666" }
];
var CUSTOM_STATUSES = {};
function getStatuses(companyId) { return STATUSES; }

var INIT_COMPANIES = [
  { id:"c2",  name:"13 ATM",  network:"renovation", login:"atm13",  email:"13atm@atriome.fr" },
  { id:"c3",  name:"14 ATM",  network:"renovation", login:"atm14",  email:"14atm@atriome.fr" },
  { id:"c4",  name:"35 ATM",  network:"renovation", login:"atm35",  email:"35atm@atriome.fr" },
  { id:"c5",  name:"52 ATM",  network:"renovation", login:"atm52",  email:"52atm@atriome.fr" },
  { id:"c6",  name:"56 ATM",  network:"renovation", login:"atm56",  email:"56atm@atriome.fr" },
  { id:"c7",  name:"60 ATM",  network:"renovation", login:"atm60",  email:"60atm@atriome.fr" },
  { id:"c8",  name:"69 ATM",  network:"renovation", login:"atm69",  email:"69atm@atriome.fr" },
  { id:"c9",  name:"78 ATM",  network:"renovation", login:"atm78",  email:"78atm@atriome.fr" },
  { id:"c10", name:"83 ATM",  network:"renovation", login:"atm83",  email:"83atm@atriome.fr" },
  { id:"c11", name:"84 ATM",  network:"renovation", login:"atm84",  email:"84atm@atriome.fr" },
  { id:"c12", name:"94 ATM",  network:"renovation", login:"atm94",  email:"94atm@atriome.fr" },
  { id:"c13", name:"95 ATMR", network:"renovation", login:"atmr95", email:"sebastien.d@atriome.fr" },
  { id:"c14", name:"30 MH",   network:"humidite",   login:"mh30",   email:"30mh@murhumide.fr" },
  { id:"c15", name:"44 MH",   network:"humidite",   login:"mh44",   email:"demande@44mh.fr" },
  { id:"c16", name:"56 MH",   network:"humidite",   login:"mh56",   email:"sas56mh@gmail.com" },
  { id:"c17", name:"59 MH",   network:"humidite",   login:"mh59",   email:"prospect@murhumide.fr" },
  { id:"c18", name:"69 MH",   network:"humidite",   login:"mh69",   email:"" },
  { id:"c19", name:"76 MH",   network:"humidite",   login:"mh76",   email:"normandie@murhumide.fr" },
  { id:"c20", name:"83 MH",   network:"humidite",   login:"mh83",   email:"cyril.blin@murhumide.fr" },
  { id:"c21", name:"91 MH",   network:"humidite",   login:"mh91",   email:"abder.limam@murhumide.fr" },
  { id:"c22", name:"ATM BFC", network:"renovation", login:"atmbfc", email:"pf21@proxifeu.fr" },
];
var PAGE_SIZE = 20;

function splitPhone(n){var raw=String(n||"").trim();if(!raw)return{mobile:null,phone:null};var d=raw.replace(/[^\d+]/g,"");var norm=d.replace(/^\+33|^0033/,"0");var isMob=/^0[67]\d{8}$/.test(norm);return isMob?{mobile:raw,phone:null}:{mobile:null,phone:raw};}
function rowToLead(r) { return { id:r.id, companyId:r.company_id, firstName:r.first_name, lastName:r.last_name, email:r.email, phone:r.phone, address:r.address, city:r.city, zip:r.zip, message:r.message, campaign:r.campaign, importedAt:r.imported_at, importId:r.import_id||null, importLabel:r.import_label||null, status:r.status||"nouveau", note:r.note||"", source:r.source||"" }; }
function leadToRow(l) { return { id:l.id, company_id:l.companyId, first_name:l.firstName, last_name:l.lastName, email:l.email, phone:l.phone, address:l.address, city:l.city, zip:l.zip, message:l.message, campaign:l.campaign, imported_at:l.importedAt, import_id:l.importId||null, import_label:l.importLabel||null, status:l.status||"nouveau", note:l.note||"", source:l.source||"" }; }
function rowToCompany(r) { return { id:r.id, name:r.name, network:r.network, login:r.login, email:r.email||"" }; }
function companyToRow(c) { return { id:c.id, name:c.name, network:c.network, login:c.login, email:c.email||"" }; }

function parseLeadDate(str) {
  if (!str) return null;
  var m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return new Date(m[3]+"-"+m[2]+"-"+m[1]);
  var d = new Date(str); return isNaN(d)?null:d;
}
function fmtDate(str) {
  if (!str) return "—";
  var m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return m[1]+"/"+m[2]+"/"+m[3];
  if (str.match(/^\d{4}-\d{2}-\d{2}/)) return str.slice(0,10).split("-").reverse().join("/");
  return str.slice(0,10);
}
function fmtTime(str) { if(!str)return""; var m=str.match(/(\d{2}):(\d{2})/); return m?m[1]+":"+m[2]:""; }
function fmtMoisSel(key){var f=fmtMois(key);if(typeof window!=="undefined"&&window.innerWidth<=700){var p=String(key).split("-"),M=["Janv","Fév","Mars","Avr","Mai","Juin","Juil","Août","Sept","Oct","Nov","Déc"];if(p.length>=2&&M[+p[1]-1])return M[+p[1]-1]+" "+p[0];}return f;}
function fmtMois(key) {
  var parts=key.split("-");
  var d=new Date(parseInt(parts[0]),parseInt(parts[1])-1,1);
  return d.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
}
function MoisLbl(props){var p=props.m.split("-"),M=["Janv","Fév","Mars","Avr","Mai","Juin","Juil","Août","Sept","Oct","Nov","Déc"];return React.createElement(React.Fragment,null,React.createElement("span",{className:"dl-mfull"},fmtMois(props.m)),React.createElement("span",{className:"dl-mshort"},M[parseInt(p[1])-1]+" "+p[0]));}
function fmtCA(n) {
  if(!n&&n!==0)return"0 €";
  return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n);
}
function getMoisList(n) {
  var months=[];
  for(var i=n-1;i>=0;i--){var d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);months.push(d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"));}
  return months;
}
function getMoisListSince(startYear, startMonth) {
  var months=[];
  var now=new Date();
  var y=startYear,m=startMonth;
  while(y<now.getFullYear()||(y===now.getFullYear()&&m<=now.getMonth()+1)){
    months.push(y+"-"+String(m).padStart(2,"0"));
    m++;if(m>12){m=1;y++;}
  }
  return months;
}
function parseMontant(val) {
  var cleaned=val.trim().toLowerCase().replace(/\s/g,"").replace(/€/g,"").replace(/,/g,".");
  var multiplier=1;
  if(cleaned.endsWith("k")){multiplier=1000;cleaned=cleaned.slice(0,-1);}
  else if(cleaned.endsWith("e")){cleaned=cleaned.slice(0,-1);}
  return (parseFloat(cleaned)||0)*multiplier;
}

function parseCSV(text) {
  var clean=text.replace(/^\uFEFF/,"");
  var lines=clean.trim().split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  if(lines.length<2)return[];
  var sep=lines[0].includes(";")?";":",";
  function norm(s){return s.replace(/^"|"$/g,"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").trim();}
  var headers=lines[0].split(sep).map(norm);
  function idx(){var keys=Array.prototype.slice.call(arguments);return headers.findIndex(function(h){return keys.some(function(k){return h.includes(k);});});}
  var iFullName=idx("nom complet","full name"),iFirst=idx("prenom","first name"),iLast=idx("last name","lastname");
  var iPhone=idx("telephone","phone","mobile","n de tel","numero"),iEmail=idx("email","mail","e mail");
  var iZip=idx("code postal","postal","zip","cp"),iCity=idx("ville","city"),iAddr=idx("adresse","address","rue");
  var iMsg=idx("message","commentaire","note","remarque","phase","description"),iDate=idx("date","heure","soumis","envoi"),iCampaign=idx("campagne","campaign");
  function splitLine(line){var res=[],cur="",inQ=false;for(var ci=0;ci<line.length;ci++){var ch=line[ci];if(ch==='"'){inQ=!inQ;continue;}if(ch===sep&&!inQ){res.push(cur.trim());cur="";continue;}cur+=ch;}res.push(cur.trim());return res;}
  return lines.slice(1).map(function(line,i){
    var cols=splitLine(line);
    function g(j){return(j>=0&&j<cols.length)?cols[j].replace(/^"|"$/g,"").trim():"";}
    var fn=g(iFirst)||"",ln=g(iLast)||"";
    if(!fn&&!ln&&iFullName>=0){var pts=g(iFullName).trim().split(/\s+/);fn=pts[0]||"";ln=pts.slice(1).join(" ")||"";}
    if(!fn&&!g(iPhone)&&!g(iEmail))return null;
    return{id:"l_"+Date.now()+"_"+i+"_"+Math.random().toString(36).slice(2,6),firstName:fn||"—",lastName:ln,email:g(iEmail),phone:g(iPhone),address:g(iAddr),city:g(iCity),zip:g(iZip),message:g(iMsg),campaign:g(iCampaign),importedAt:g(iDate)||new Date().toLocaleString("fr-FR"),status:"nouveau",note:"",source:"",companyId:null,importId:null,importLabel:null};
  }).filter(Boolean);
}
function isContactFormat(headers){return headers.some(function(h){return h.includes("activity")||h.includes("siren")||h.includes("siret")||h.includes("naf");});}
function parseContactCSV(text){
  var clean=text.replace(/^\uFEFF/,"");
  var lines=clean.trim().split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  if(lines.length<2)return[];
  var sep=";";
  function norm(s){return s.replace(/^"|"$/g,"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").trim();}
  var headers=lines[0].split(sep).map(norm);
  function idx(){var keys=Array.prototype.slice.call(arguments);return headers.findIndex(function(h){return keys.some(function(k){return h.includes(k);});});}
  var iNom=idx("nom"),iAddr=idx("addresse","adresse","address"),iZip=idx("code postal","postal","cp");
  var iCity=idx("ville","city"),iPhone=idx("telephone"),iMobile=idx("mobile"),iEmail=idx("mail","email"),iActivity=idx("activity","activit");
  function splitLine(line){var res=[],cur="",inQ=false;for(var ci=0;ci<line.length;ci++){var ch=line[ci];if(ch==='"'){inQ=!inQ;continue;}if(ch===sep&&!inQ){res.push(cur.trim());cur="";continue;}cur+=ch;}res.push(cur.trim());return res;}
  function cleanStr(s){return(s||"").replace(/^"|"$/g,"").replace(/[\x00-\x1F\x7F\u00A0\u200B\u200C\u200D\uFEFF]/g,"").trim();}
  function hasContent(s){var c=cleanStr(s);return c.length>0&&c!=="-"&&c!=="—"&&c!=="."&&c!=="N/A"&&c!=="n/a";}
  return lines.slice(1).map(function(line,i){
    var rawCleaned=line.replace(/;/g,"").replace(/,/g,"").replace(/\s/g,"").replace(/[\x00-\x1F\x7F\u00A0\u200B]/g,"");
    if(!rawCleaned)return null;
    var cols=splitLine(line);
    function g(j){return cleanStr((j>=0&&j<cols.length)?cols[j]:"");}
    var nom=g(iNom),phone=g(iMobile)||g(iPhone),email=g(iEmail),city=g(iCity),zip=g(iZip),addr=g(iAddr),activity=g(iActivity);
    if(!hasContent(nom)&&!hasContent(phone)&&!hasContent(email))return null;
    var phoneValid=phone.replace(/[\s\-\.\(\)]/g,"");
    if(phoneValid&&!/\d{6,}/.test(phoneValid))phone="";
    return{id:"l_"+Date.now()+"_"+i+"_"+Math.random().toString(36).slice(2,6),firstName:hasContent(nom)?nom:"—",lastName:"",email:hasContent(email)?email:"",phone:phone,address:hasContent(addr)?addr:"",city:hasContent(city)?city:"",zip:hasContent(zip)?zip:"",message:hasContent(activity)?"Activité : "+activity:"",campaign:"Import contact entreprise",importedAt:new Date().toLocaleString("fr-FR"),status:"nouveau",note:"",source:"Contacts",companyId:null,importId:null,importLabel:null};
  }).filter(Boolean);
}
function parseAutoCSV(text){
  var clean=text.replace(/^\uFEFF/,"");
  var firstLine=(clean.split(/\r?\n/)[0]||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  var headers=firstLine.split(";").map(function(h){return h.replace(/^"|"$/g,"").trim();});
  var commaHeaders=firstLine.split(",").map(function(h){return h.replace(/^"|"$/g,"").trim();});
  var isFacebook=commaHeaders.some(function(h){return h.includes("ad name")||h.includes("form name")||h.includes("campaign name")||h.includes("platform");});
  if(isContactFormat(headers))return{leads:parseContactCSV(text),format:"contact",source:"Contacts"};
  if(isFacebook)return{leads:parseCSV(text),format:"facebook",source:"Facebook"};
  return{leads:parseCSV(text),format:"googleads",source:"Google Ads"};
}
function exportCSV(leads,name){
  var h=["Prénom","Nom","Email","Téléphone","Adresse","Ville","CP","Message","Campagne","Statut","Note","Date","Origine"];
  var rows=leads.map(function(l){return[l.firstName,l.lastName,l.email,l.phone,l.address,l.city,l.zip,l.message,l.campaign,(STATUSES.find(function(s){return s.key===l.status;})||STATUSES[0]).label,l.note,l.importedAt,l.source||""];});
  var csv=[h].concat(rows).map(function(r){return r.map(function(v){return'"'+(v||"").replace(/"/g,'""')+'"';}).join(";");}).join("\n");
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
  a.download="leads_"+name.replace(/\s/g,"_")+"_"+new Date().toISOString().slice(0,10)+".csv";a.click();
}

var inp={padding:"7px 10px",borderRadius:8,border:"1px solid var(--color-border-secondary)",background:"var(--color-background-primary)",color:"var(--color-text-primary)",fontSize:13};

function fmtVille(l){
  var city=l.city&&l.city.trim();
  var zip=l.zip&&l.zip.trim();
  if(zip==="00000"||zip==="0")zip="";
  if(city)return zip?city+" ("+zip+")":city;
  if(zip)return zip;
  return "—";
}

function SourceBadge(props){
  var source=props.source||"";
  var cfg={"Google Ads":{bg:"#E8F0FE",color:"#1A73E8",ic:"🔎"},"Facebook":{bg:"#E7F0FF",color:"#1877F2",ic:"📘"},"Contacts":{bg:"#F3F4F6",color:"#555",ic:"📇"},"WhatsApp":{bg:"#E3F8EA",color:"#128C7E",ic:"💬"},"Tchatbot":{bg:"#F1E8FB",color:"#7B3FC4",ic:"🤖"}};
  var s=cfg[source]||{bg:"#F3F4F6",color:"#888",ic:"•"};
  if(!source)return null;
  return React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:5,fontSize:12,padding:"3px 10px",borderRadius:999,background:s.bg,color:s.color,fontWeight:500,whiteSpace:"nowrap"}},React.createElement("span",{className:"dl-ic",style:{fontSize:12}},s.ic),source);
}

function Badge(props){
  var statuses=getStatuses(props.companyId);
  var s=statuses.find(function(x){return x.key===props.statusKey;})||STATUSES[0];
  return React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:6,fontSize:12,padding:"3px 11px",borderRadius:999,background:s.bg,color:s.color,fontWeight:500,whiteSpace:"nowrap"}},React.createElement("span",{style:{width:7,height:7,borderRadius:"50%",background:s.color}}),s.label);
}

function Pagination(props){
  var page=props.page,total=props.total,pageSize=props.pageSize,onChange=props.onChange,color=props.color;
  var totalPages=Math.max(1,Math.ceil(total/pageSize));
  var from=total===0?0:(page-1)*pageSize+1,to=Math.min(total,page*pageSize);
  var pages=[];
  for(var i=1;i<=totalPages;i++){if(i===1||i===totalPages||Math.abs(i-page)<=1)pages.push(i);else if(pages[pages.length-1]!=="…")pages.push("…");}
  var nb={width:36,height:36,borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:14,color:"#4a5565",display:"inline-flex",alignItems:"center",justifyContent:"center"};
  return React.createElement("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:16,flexWrap:"wrap",gap:10}},
    React.createElement("span",{style:{fontSize:13,color:"#6b7684"}},from+" – "+to+" sur "+total+" lead"+(total>1?"s":"")),
    totalPages>1&&React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6}},
      React.createElement("button",{onClick:function(){onChange(page-1);},disabled:page<=1,style:Object.assign({},nb,{opacity:page<=1?0.4:1,cursor:page<=1?"not-allowed":"pointer"})},"‹"),
      pages.map(function(p,k){if(p==="…")return React.createElement("span",{key:"e"+k,style:{color:"#9aa4b2",padding:"0 4px"}},"…");var active=p===page;return React.createElement("button",{key:p,onClick:function(){onChange(p);},style:Object.assign({},nb,{background:active?color:"#fff",color:active?"#fff":"#4a5565",borderColor:active?color:"#e3e8ef",fontWeight:active?600:400,boxShadow:active?"0 4px 10px rgba(24,95,165,.25)":"none"})},p);}),
      React.createElement("button",{onClick:function(){onChange(page+1);},disabled:page>=totalPages,style:Object.assign({},nb,{opacity:page>=totalPages?0.4:1,cursor:page>=totalPages?"not-allowed":"pointer"})},"›")
    )
  );
}

// ── Mapping société → lignes dans LEADS-ENTRANTS_2026 ──────────────────────
var STATS_SOURCES=["Devis site","Site local","Chatbot","Local Services","Formulaire Ads","Appels Fiche Google","Solocal","Salons & Foires","N° Vert","Réseaux sociaux"];
var STATS_MONTHS=["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
var STATS_MONTHS_FR=["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];

// Mapping company_id → row index (0-based) dans LEADS-ENTRANTS_2026
var STATS_COMPANY_ROWS={
  "c2":2,"c3":16,"c4":30,"c5":56,"c6":70,"c7":84,"c8":98,"c9":112,
  "c10":126,"c11":140,"c12":154,"c13":168,
  "c14":196,"c15":224,"c16":238,"c17":252,
  "c19":294,"c20":308,"c21":336
};
// Lignes totaux réseau (0-based), chaque source sur une ligne consécutive
var STATS_NETWORK_ROWS={
  "renovation":183, // row 184 = TOTAL DEVIS SITE ATM, puis +1 par source
  "humidite":351    // row 352 = TOTAL DEVIS SITE MH
};

function parseExcelStatsFile(buffer,companies){
  return new Promise(function(resolve,reject){
    function doWork(XLSX){
      try{
        var data=new Uint8Array(buffer);
        var wb=XLSX.read(data,{type:"array"});
        var ws=wb.Sheets["LEADS-ENTRANTS_2026"];
        if(!ws){reject(new Error("Onglet 'LEADS-ENTRANTS_2026' introuvable"));return;}
        var rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:null});
        var result={};
        function lab(v){return String(v==null?"":v).replace(/\s+/g," ").trim().toLowerCase();}
        // Détection par libellés (robuste si des lignes sont ajoutées dans le fichier)
        var blockStart={};
        rows.forEach(function(r,i){var nx=rows[i+1];if(r&&nx&&lab(nx[0]).indexOf("source de contact")===0&&lab(r[0])&&blockStart[lab(r[0])]===undefined)blockStart[lab(r[0])]=i;});
        var netStart={};
        rows.forEach(function(r,i){var m=lab(r&&r[0]).match(/^total devis site (atm|mh)\b/);if(m&&netStart[m[1]]===undefined)netStart[m[1]]=i;});
        // Parse société data
        companies.forEach(function(co){
          var startRow=blockStart[lab(co.name)];
          if(startRow===undefined)startRow=STATS_COMPANY_ROWS[co.id];
          if(startRow===undefined)return;
          var coData={};
          STATS_SOURCES.forEach(function(src,si){
            var srcRow=rows[startRow+2+si];
            if(!srcRow)return;
            var monthly={};
            STATS_MONTHS.forEach(function(m,mi){
              var val=srcRow[mi+1];
              monthly[m]=typeof val==="number"?Math.round(val):0;
            });
            coData[src]=monthly;
          });
          result[co.id]=coData;
        });
        // Parse totaux réseau
        Object.keys(STATS_NETWORK_ROWS).forEach(function(network){
          var startRow=netStart[network==="renovation"?"atm":"mh"];
          if(startRow===undefined)startRow=STATS_NETWORK_ROWS[network];
          var netData={};
          STATS_SOURCES.forEach(function(src,si){
            var srcRow=rows[startRow+si];
            if(!srcRow)return;
            var monthly={};
            STATS_MONTHS.forEach(function(m,mi){
              var val=srcRow[mi+1];
              monthly[m]=typeof val==="number"?Math.round(val):0;
            });
            netData[src]=monthly;
          });
          result["network_"+network]=netData;
        });
        resolve(result);
      }catch(e){reject(e);}
    }
    // Load SheetJS from CDN if not available
    if(typeof window.XLSX!=="undefined"){doWork(window.XLSX);return;}
    var script=document.createElement("script");
    script.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    script.onload=function(){doWork(window.XLSX);};
    script.onerror=function(){reject(new Error("Impossible de charger la librairie XLSX"));};
    document.head.appendChild(script);
  });
}

// ── Admin : upload Excel stats ────────────────────────────────────────────────
function LeadsStatsAdminView(props){
  var companies=props.companies;
  var [uploading,setUploading]=useState(false);
  var [msg,setMsg]=useState(null);
  var [annee,setAnnee]=useState("2026");
  var fileRef=useRef();

  async function handleFile(e){
    var f=e.target.files[0];if(!f)return;
    setUploading(true);setMsg(null);
    try{
      var buffer=await f.arrayBuffer();
      var parsed=await parseExcelStatsFile(buffer,companies);
      var rows=[];
      Object.keys(parsed).forEach(function(coId){
        var coData=parsed[coId];
        STATS_SOURCES.forEach(function(src){
          var monthly=coData[src]||{};
          rows.push({
            id:"ls_"+coId+"_"+annee+"_"+src.replace(/[^a-z0-9]/gi,"_").toLowerCase(),
            company_id:coId,annee:parseInt(annee),source:src,
            janvier:monthly.janvier||0,fevrier:monthly.fevrier||0,mars:monthly.mars||0,
            avril:monthly.avril||0,mai:monthly.mai||0,juin:monthly.juin||0,
            juillet:monthly.juillet||0,aout:monthly.aout||0,septembre:monthly.septembre||0,
            octobre:monthly.octobre||0,novembre:monthly.novembre||0,decembre:monthly.decembre||0,
            updated_at:new Date().toISOString()
          });
        });
      });      // Upsert all rows
      var batchSize=50;
      for(var i=0;i<rows.length;i+=batchSize){
        var batch=rows.slice(i,i+batchSize);
        var r=await fetch(SUPABASE_URL+"/rest/v1/leads_stats",{method:"POST",headers:Object.assign({},HEADERS,{"Prefer":"resolution=merge-duplicates,return=minimal"}),body:JSON.stringify(batch)});
        if(!r.ok)throw new Error(await r.text());
      }
      setMsg({type:"ok",text:"✓ "+rows.length+" lignes importées pour "+Object.keys(parsed).length+" sociétés ("+annee+")"});
    }catch(err){setMsg({type:"error",text:"Erreur : "+err.message});}
    setUploading(false);e.target.value="";
  }

  return React.createElement("div",null,
    React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",padding:20,marginBottom:16}},
      React.createElement("div",{style:{fontWeight:500,fontSize:15,marginBottom:14}},"📊 Import Stats Leads"),
      React.createElement("div",{style:{fontSize:13,color:"var(--color-text-secondary)",marginBottom:16}},"Importez le fichier Excel annuel — les données de toutes les sociétés seront mises à jour automatiquement."),
      React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,marginBottom:16,flexWrap:"wrap"}},
        React.createElement("span",{style:{fontSize:13,color:"var(--color-text-secondary)"}},"Année :"),
        React.createElement("select",{value:annee,onChange:function(e){setAnnee(e.target.value);},style:Object.assign({},inp,{padding:"6px 10px"})},
          ["2024","2025","2026","2027"].map(function(y){return React.createElement("option",{key:y,value:y},y);})
        )
      ),
      msg&&React.createElement("div",{style:{padding:"10px 14px",borderRadius:8,background:msg.type==="ok"?"#EAF3DE":"#FCEBEB",color:msg.type==="ok"?"#27500A":"#791F1F",marginBottom:14,fontSize:13}},msg.text),
      React.createElement("input",{type:"file",accept:".xlsx,.xls",ref:fileRef,onChange:handleFile,style:{display:"none"}}),
      React.createElement("button",{onClick:function(){if(!uploading)fileRef.current.click();},disabled:uploading,style:{padding:"9px 20px",borderRadius:8,border:"none",background:"#185FA5",color:"#fff",fontWeight:500,fontSize:14,cursor:uploading?"not-allowed":"pointer",opacity:uploading?0.7:1}},uploading?"Import en cours…":"⬆ Choisir le fichier Excel"),
      React.createElement("div",{style:{marginTop:12,fontSize:12,color:"var(--color-text-secondary)"}},"Format attendu : fichier avec l'onglet 'LEADS-ENTRANTS_2026' (même structure que votre tableau actuel)")
    )
  );
}

// ── Vue société : stats leads ─────────────────────────────────────────────────
function LeadsStatsView(props){
  var company=props.company,net=props.net;
  var [stats,setStats]=useState(null);
  var [netStats,setNetStats]=useState(null);
  var [loading,setLoading]=useState(true);
  var [annee,setAnnee]=useState("2026");
  var [viewMode,setViewMode]=useState("societe"); // "societe" or "reseau"

  useEffect(function(){
    setLoading(true);
    var networkKey="network_"+company.network;
    Promise.all([
      dbSelect("leads_stats","company_id=eq."+company.id+"&annee=eq."+annee+"&order=source.asc"),
      dbSelect("leads_stats","company_id=eq."+networkKey+"&annee=eq."+annee+"&order=source.asc")
    ]).then(function(results){
      setStats(results[0]||[]);
      setNetStats(results[1]||[]);
      setLoading(false);
    }).catch(function(){setStats([]);setNetStats([]);setLoading(false);});
  },[company.id,company.network,annee]);

  function renderTable(data,title,color,light){
    var grandTotal={};STATS_MONTHS.forEach(function(m){grandTotal[m]=0;});
    var fixedRows=STATS_SOURCES.map(function(src,si){
      var row=(data||[]).find(function(r){return r.source===src;})||{};
      var total=STATS_MONTHS.reduce(function(s,m){return s+(row[m]||0);},0);
      STATS_MONTHS.forEach(function(m){grandTotal[m]+=(row[m]||0);});
      return React.createElement("tr",{key:src,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:si%2===0?"transparent":"var(--color-background-secondary)"}},
        React.createElement("td",{style:{padding:"9px 14px",fontWeight:500,fontSize:13}},src),
        STATS_MONTHS.map(function(m){var v=row[m]||0;return React.createElement("td",{key:m,style:{padding:"9px 10px",textAlign:"center",color:v>0?color:"var(--color-text-tertiary)",fontWeight:v>0?500:400}},v>0?v:"—");}),
        React.createElement("td",{style:{padding:"9px 14px",textAlign:"center",fontWeight:700,color:total>0?color:"var(--color-text-tertiary)"}},total>0?total:"—")
      );
    });
    var gt=STATS_MONTHS.reduce(function(s,m){return s+(grandTotal[m]||0);},0);
    var totalRow=React.createElement("tr",{key:"total",style:{background:light||net.light,borderTop:"2px solid "+color}},
      React.createElement("td",{style:{padding:"10px 14px",fontWeight:700,color:color}},"TOTAL"),
      STATS_MONTHS.map(function(m){var v=grandTotal[m]||0;return React.createElement("td",{key:m,style:{padding:"10px 10px",textAlign:"center",fontWeight:700,color:color}},v>0?v:"—");}),
      React.createElement("td",{style:{padding:"10px 14px",textAlign:"center",fontWeight:700,color:color}},gt>0?gt:"—")
    );
    return React.createElement("div",{style:{overflowX:"auto"}},
      React.createElement("table",{className:"dl-stk",style:{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:900}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",fontSize:11,color:"var(--color-text-secondary)"}},
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Source"),
          STATS_MONTHS_FR.map(function(m){return React.createElement("th",{key:m,style:{padding:"8px 10px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)",whiteSpace:"nowrap"}},m.slice(0,3)+".");}),
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Total")
        )),
        React.createElement("tbody",null,fixedRows.concat([totalRow]))
      )
    );
  }

  function exportPDF(data,title){
    var grandTotal={};STATS_MONTHS.forEach(function(m){grandTotal[m]=0;});
    var html='<!DOCTYPE html><html><head><meta charset="utf-8"><title>'+title+' — '+annee+'</title>'
      +'<style>*{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}body{padding:28px;color:#1a1a18}'
      +'.title{font-size:18px;font-weight:700;color:'+net.color+';margin-bottom:4px}'
      +'.subtitle{font-size:12px;color:#666;margin-bottom:20px}'
      +'table{width:100%;border-collapse:collapse;font-size:11px}'
      +'th{background:'+net.color+';color:#fff;padding:7px 10px;text-align:center;white-space:nowrap}'
      +'th.left{text-align:left}td{padding:7px 10px;border-bottom:1px solid #eee;text-align:center}'
      +'td.src{text-align:left;font-weight:500}td.tot{font-weight:700;color:'+net.color+'}'
      +'.total-row td{background:'+net.light+';font-weight:700;color:'+net.color+';border-top:2px solid '+net.color+'}'
      +'@media print{body{padding:16px}}</style></head><body>'
      +'<div class="title">📊 '+title+'</div>'
      +'<div class="subtitle">Année '+annee+' · Généré le '+new Date().toLocaleDateString("fr-FR",{day:"2-digit",month:"long",year:"numeric"})+'</div>'
      +'<table><thead><tr><th class="left">Source</th>'
      +STATS_MONTHS_FR.map(function(m){return'<th>'+m.slice(0,3)+'</th>';}).join("")+'<th>Total</th></tr></thead><tbody>';
    STATS_SOURCES.forEach(function(src){
      var row=(data||[]).find(function(r){return r.source===src;})||{};
      var rowTotal=0;
      html+='<tr><td class="src">'+src+'</td>';
      STATS_MONTHS.forEach(function(m){var v=row[m]||0;rowTotal+=v;grandTotal[m]+=v;html+='<td>'+(v>0?v:"—")+'</td>';});
      html+='<td class="tot">'+rowTotal+'</td></tr>';
    });
    var gt=STATS_MONTHS.reduce(function(s,m){return s+(grandTotal[m]||0);},0);
    html+='<tr class="total-row"><td>TOTAL</td>';
    STATS_MONTHS.forEach(function(m){html+='<td>'+(grandTotal[m]||0)+'</td>';});
    html+='<td>'+gt+'</td></tr></tbody></table></body></html>';
    var w=window.open("","_blank","width=1000,height=700");w.document.write(html);w.document.close();w.focus();setTimeout(function(){w.print();},400);
  }

  if(loading)return React.createElement("div",{style:{padding:40,textAlign:"center",color:"var(--color-text-secondary)"}},"Chargement…");

  var currentData=viewMode==="reseau"?netStats:stats;
  var currentTitle=viewMode==="reseau"?"Stats Réseau "+NETWORKS[company.network].label:"Stats Leads — "+company.name;
  var hasData=currentData&&currentData.length>0;

  var isNet=viewMode==="reseau",accent=isNet?"#0d2c4d":net.color,accentLight=isNet?"#E8EEF6":net.light;
  return React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",padding:20,marginBottom:20}},
    React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:10}},
      React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},
        React.createElement("div",{style:{fontWeight:700,fontSize:16,color:"#12263f"}},"📊 Contacts entrants"),
        hasData&&React.createElement("button",{onClick:function(){exportPDF(currentData,currentTitle);},style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"⬇ Exporter"),
        React.createElement("select",{value:annee,onChange:function(e){setAnnee(e.target.value);},style:Object.assign({},inp,{padding:"7px 10px",fontSize:13})},
          ["2024","2025","2026"].map(function(y){return React.createElement("option",{key:y,value:y},y);})
        ),
        React.createElement("div",{style:{display:"flex",gap:4,background:"#fff",border:"1px solid #e3e8ef",borderRadius:12,padding:4}},
          [["societe","🏢 Ma société · "+company.name],["reseau","🌐 Réseau "+NETWORKS[company.network].label]].map(function(item){
            var active=viewMode===item[0],c=item[0]==="reseau"?"#0d2c4d":net.color;
            return React.createElement("button",{key:item[0],onClick:function(){setViewMode(item[0]);},style:{padding:"7px 14px",borderRadius:9,border:"none",background:active?c:"transparent",color:active?"#fff":"#5b6573",fontSize:13,cursor:"pointer",fontWeight:active?600:500}},item[1]);
          })
        )
      ),
    ),
    React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,padding:"11px 16px",borderRadius:12,background:accentLight,borderLeft:"4px solid "+accent,color:accent,fontSize:12,marginBottom:14}},
      React.createElement("span",{style:{fontSize:16}},isNet?"🌐":"🏢"),
      React.createElement("span",null,isNet?React.createElement("span",null,React.createElement("b",null,"Chiffres de tout le réseau "+NETWORKS[company.network].label),", toutes sociétés confondues — ce ne sont pas les contacts de ",company.name,"."):React.createElement("span",null,React.createElement("b",null,"Contacts de "+company.name+" uniquement"),". Pour comparer avec l'ensemble du réseau, choisissez « Réseau »."))),
    !hasData
      ? React.createElement("div",{style:{padding:40,textAlign:"center",background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",color:"var(--color-text-secondary)"}},
          React.createElement("div",{style:{fontSize:28,marginBottom:10}},"📊"),
          React.createElement("div",{style:{fontWeight:500,marginBottom:4}},"Aucune donnée pour "+annee),
          React.createElement("div",{style:{fontSize:13}},"L'administrateur n'a pas encore importé le fichier de statistiques.")
        )
      : renderTable(currentData,currentTitle,accent,accentLight)
  );
}


var COMMERCIAL_NOTIFY={
  "c14":{email:"30mh@murhumide.fr",name:"30 MH"},
  "c19":{email:"normandie@murhumide.fr",name:"76 MH"},
  "c20":{email:"jmpochiero83@murhumide.fr",name:"83 MH"}
};

function notifyCommercialLogin(companyId,commercialNom){
  var cfg=COMMERCIAL_NOTIFY[companyId];
  if(!cfg)return;
  fetch("/api/notify-commercial",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({commercialNom:commercialNom,companyName:cfg.name,companyEmail:cfg.email,loginAt:new Date().toLocaleString("fr-FR")})}).catch(function(){});
}
var GSHEET_ID="1HdDhcTlUtw5LK_k69mPB8hdeFU4-kOhy6Fl_4QZAumg";
var GSHEET_API_KEY="AIzaSyBHhvGkHOiPQLAOK2n-5xCZwCGShS67il8";
// Mapping onglet Google Sheet → company_id
// À compléter avec les vrais noms d'onglets
var GSHEET_TAB_MAP={
  "13ATM":"c2",
  "52 ATM":"c5",
  "14 ATM":"c3",
  "30 MH":"c14",
  "60 ATM":"c7",
  "76 MH":"c19",
  "83 MH":"c20",
  "94 ATM":"c12"
};

async function fetchGSheetTab(tabName){
  var url="https://sheets.googleapis.com/v4/spreadsheets/"+GSHEET_ID
    +"/values/"+encodeURIComponent(tabName)
    +"?key="+GSHEET_API_KEY;
  var r=await fetch(url);
  if(!r.ok)throw new Error("Erreur lecture onglet '"+tabName+"' : "+await r.text());
  var data=await r.json();
  return data.values||[];
}

function parseGSheetRows(rows){
  if(rows.length<2)return[];
  var headers=rows[0].map(function(h){return(h||"").toLowerCase().trim();});
  function idx(){var keys=Array.prototype.slice.call(arguments);return headers.findIndex(function(h){return keys.some(function(k){return h===k||h.includes(k);});});}
  // Colonnes exactes du Sheet Facebook
  var iFullName=idx("full_name","full name","nom complet","nom");
  var iFirst=idx("first_name","prenom","prénom","first name");
  var iLast=idx("last_name","lastname","nom de famille","last name");
  var iPhone=idx("phone_number","phone","telephone","téléphone","mobile");
  var iEmail=idx("email","mail","e-mail");
  var iZip=idx("post_code","post code","code_postal","code postal","zip","postal","cp");
  var iCity=idx("ville","city");
  var iDate=idx("created_time","date","heure","soumis");
  var iCampaign=idx("campaign_name","campagne","campaign","ad_name","publicite");
  var iMessage=idx("quel_est_votre_projet_?","message","commentaire","projet");
  return rows.slice(1).map(function(row,i){
    function g(j){return(j>=0&&j<row.length)?(row[j]||"").toString().trim():"";}
    var fn="",ln="";
    if(iFullName>=0&&g(iFullName)){
      var pts=g(iFullName).split(/\s+/);
      fn=pts[0]||"";ln=pts.slice(1).join(" ")||"";
    } else {
      fn=g(iFirst);ln=g(iLast);
    }
    var phone=g(iPhone).replace(/^p:/i,"").trim();
    var email=g(iEmail);
    var zip=g(iZip).replace(/^[a-z]:/i,"").trim();
    if(!fn&&!phone&&!email)return null;
    return{
      id:"l_"+Date.now()+"_"+i+"_"+Math.random().toString(36).slice(2,6),
      firstName:fn||"—",lastName:ln,
      email:email,phone:phone,
      address:"",city:g(iCity),zip:zip,
      message:g(iMessage),
      campaign:g(iCampaign),
      importedAt:g(iDate)||new Date().toLocaleString("fr-FR"),
      status:"nouveau",note:"",source:"Facebook",
      companyId:null,importId:null,importLabel:null
    };
  }).filter(Boolean);
}
function CARow(props){
  var comm=props.comm,color=props.color,initialValue=props.initialValue;
  var [val,setVal]=useState(initialValue||"");
  var [saved,setSaved]=useState(false);
  var [saving,setSaving]=useState(false);
  var [error,setError]=useState("");
  useEffect(function(){setVal(initialValue||"");setSaved(false);setError("");},[initialValue,comm.id]);
  function save(){
    var n=parseMontant(val);setVal(String(n));setSaving(true);setError("");
    props.onSave(n,function(ok,err){setSaving(false);if(ok){setSaved(true);setTimeout(function(){setSaved(false);},2000);}else{setError(err||"Erreur");}});
  }
  return React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"10px 0",borderBottom:"1px solid var(--color-border-tertiary)",flexWrap:"wrap"}},
    React.createElement("div",{style:{flex:"1 1 150px",minWidth:0,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}},
      React.createElement("span",{style:{fontWeight:500,fontSize:13}},comm.nom),
      React.createElement("span",{style:{fontSize:11,padding:"1px 7px",borderRadius:8,background:comm.role==="gerant"?"#FAEEDA":"var(--color-background-secondary)",color:comm.role==="gerant"?"#BA7517":"var(--color-text-secondary)"}},comm.role==="gerant"?"Gérant":"Commercial")
    ),
    React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6,flex:"1 1 240px",minWidth:0}},
      React.createElement("input",{value:val,onChange:function(e){setVal(e.target.value);setSaved(false);setError("");},onKeyDown:function(e){if(e.key==="Enter")save();},placeholder:"Montant en €",style:Object.assign({},inp,{width:"auto",minWidth:70,flex:"1 1 70px"})}),
      React.createElement("button",{onClick:save,disabled:saving,style:{padding:"6px 12px",borderRadius:7,border:"none",background:saved?"#27500A":saving?"#888":color,color:"#fff",fontSize:12,cursor:saving?"not-allowed":"pointer",fontWeight:500,whiteSpace:"nowrap",flex:"0 0 auto"}},saved?"✓ Sauvegardé":saving?"…":"Enregistrer"),
      React.createElement("button",{onClick:props.onDelete,style:{padding:"5px 8px",borderRadius:6,border:"1px solid #F7C1C1",background:"transparent",color:"#A32D2D",fontSize:12,cursor:"pointer",flex:"0 0 auto"}},"🗑")
    ),
    error&&React.createElement("div",{style:{fontSize:11,color:"#A32D2D",width:"100%"}},error)
  );
}

function CAView(props){
  var company=props.company,net=NETWORKS[company.network],companies=props.companies||INIT_COMPANIES;
  var [commerciaux,setCommerciaux]=useState(null);
  var [caData,setCaData]=useState([]);
  var [globalCA,setGlobalCA]=useState({});
  var [allCaByCompany,setAllCaByCompany]=useState({});
  var [loadError,setLoadError]=useState("");
  var [moisSel,setMoisSel]=useState(function(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");});
  var [newNom,setNewNom]=useState("");
  var [newRole,setNewRole]=useState("commercial");
  var [moisDebut,setMoisDebut]=useState(function(){var d=new Date();d.setMonth(d.getMonth()-5);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");});
  var [moisFin,setMoisFin]=useState(function(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");});
  var moisListAll=getMoisListSince(2024,1);
  var moisList=useMemo(function(){return moisListAll.filter(function(m){return m>=moisDebut&&m<=moisFin;});},[moisListAll,moisDebut,moisFin]);

  useEffect(function(){
    var cancelled=false;
    async function load(){
      try{
        var comms=await dbSelect("commerciaux","company_id=eq."+company.id+"&order=created_at.asc");
        var ca=await dbSelect("ca_facture","company_id=eq."+company.id);
        var allCa=await dbSelect("ca_facture","select=company_id,mois,montant");
        var glo={},networkIds={},byCompany={};
        INIT_COMPANIES.filter(function(c){return c.network===company.network;}).forEach(function(c){networkIds[c.id]=true;});
        (allCa||[]).forEach(function(c){
          var m=c.mois;
          if(!byCompany[c.company_id])byCompany[c.company_id]={};
          if(!byCompany[c.company_id][m])byCompany[c.company_id][m]=0;
          byCompany[c.company_id][m]+=(parseFloat(c.montant)||0);
          if(networkIds[c.company_id]){if(!glo[m])glo[m]=0;glo[m]+=(parseFloat(c.montant)||0);}
        });
        if(!cancelled){setCommerciaux(comms||[]);setCaData(ca||[]);setGlobalCA(glo);setAllCaByCompany(byCompany);}
      }catch(e){if(!cancelled)setLoadError(e.message||"Erreur chargement");}
    }
    load();
    return function(){cancelled=true;};
  },[company.id]);

  async function addCommercial(){
    if(!newNom.trim())return;
    var row={id:"comm_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),company_id:company.id,nom:newNom.trim(),role:newRole};
    setCommerciaux(function(prev){return (prev||[]).concat(row);});setNewNom("");
    try{await dbInsertOne("commerciaux",row);}catch(e){setCommerciaux(function(prev){return (prev||[]).filter(function(c){return c.id!==row.id;});});}
  }
  async function deleteCommercial(id){
    if(!window.confirm("Supprimer ce commercial ?"))return;
    setCommerciaux(function(prev){return (prev||[]).filter(function(c){return c.id!==id;});});
    setCaData(function(prev){return prev.filter(function(c){return c.commercial_id!==id;});});
    try{await dbDelete("commerciaux","id=eq."+id);await dbDelete("ca_facture","commercial_id=eq."+id);}catch(e){}
  }
  async function saveCA(commercialId,commercialNom,montant,cb){
    var existing=caData.find(function(c){return c.commercial_id===commercialId&&c.mois===moisSel;});
    if(existing){
      setCaData(function(prev){return prev.map(function(c){return c.id===existing.id?Object.assign({},c,{montant:montant}):c;});});
      setGlobalCA(function(prev){var oldVal=parseFloat(existing.montant)||0;var diff=montant-oldVal;var r=Object.assign({},prev);r[moisSel]=(r[moisSel]||0)+diff;return r;});
      try{await dbUpdate("ca_facture","id=eq."+existing.id,{montant:montant});cb(true);}catch(e){cb(false,e.message);}
    } else {
      var row={id:"ca_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),company_id:company.id,commercial_id:commercialId,commercial_nom:commercialNom,mois:moisSel,montant:montant};
      setCaData(function(prev){return prev.concat(row);});
      setGlobalCA(function(prev){var r=Object.assign({},prev);r[moisSel]=(r[moisSel]||0)+montant;return r;});
      try{await dbInsertOne("ca_facture",row);cb(true);}
      catch(e){setCaData(function(prev){return prev.filter(function(c){return c.id!==row.id;});});setGlobalCA(function(prev){var r=Object.assign({},prev);r[moisSel]=(r[moisSel]||0)-montant;return r;});cb(false,e.message);}
    }
  }

  var caForMois=useMemo(function(){return caData.filter(function(c){return c.mois===moisSel;});},[caData,moisSel]);
  var totalSociete=caForMois.reduce(function(s,c){return s+(parseFloat(c.montant)||0);},0);

  if(commerciaux===null)return React.createElement("div",{style:{padding:40,textAlign:"center",color:"var(--color-text-secondary)"}},"Chargement…");
  if(loadError)return React.createElement("div",{style:{padding:40,textAlign:"center",color:"#A32D2D",fontSize:13}},loadError);

  return React.createElement("div",{style:{padding:0}},
    React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",padding:20,marginBottom:20}},
      React.createElement("div",{style:{display:"flex",justifyContent:"flex-start",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:12}},
        React.createElement("div",{style:{fontWeight:700,fontSize:15,color:"#12263f"}},"📈 CA Global Réseau"),
        React.createElement("button",{onClick:function(){
          var networkCompanies=companies.filter(function(c){return c.network===company.network;}).map(function(c){var monthlyCA=moisList.map(function(m){return(allCaByCompany[c.id]&&allCaByCompany[c.id][m])||0;});var total=monthlyCA.reduce(function(s,v){return s+v;},0);return{c:c,monthlyCA:monthlyCA,total:total};}).sort(function(a,b){return b.total!==a.total?b.total-a.total:a.c.name.localeCompare(b.c.name);});
          var medals=["🥇","🥈","🥉"];
          var html='<!DOCTYPE html><html><head><meta charset="utf-8"><title>Palmarès CA — '+net.label+'</title><style>*{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}body{padding:32px;color:#1a1a18}.title{font-size:20px;font-weight:700;color:'+net.color+';margin-bottom:4px}.subtitle{font-size:13px;color:#666;margin-bottom:24px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:'+net.color+';color:#fff;padding:9px 12px;text-align:center}th.left{text-align:left}td{padding:9px 12px;border-bottom:1px solid #eee;text-align:center}td.left{text-align:left}td.me{background:'+net.light+';font-weight:700;color:'+net.color+'}.total-row td{background:'+net.color+';color:#fff;font-weight:700;border:none}.footer{margin-top:24px;font-size:11px;color:#aaa;text-align:right}@media print{body{padding:16px}}</style></head><body><div class="title">🏆 Palmarès CA — '+net.label+'</div><div class="subtitle">6 derniers mois · '+new Date().toLocaleDateString("fr-FR",{day:"2-digit",month:"long",year:"numeric"})+'</div><table><thead><tr><th style="width:40px">#</th><th class="left">Société</th>'+moisList.map(function(m){return'<th style="text-transform:capitalize">'+fmtMois(m)+'</th>';}).join("")+'<th>Total</th></tr></thead><tbody>';
          networkCompanies.forEach(function(item,rank){var isMe=item.c.id===company.id;var medal=medals[rank]||(rank+1);var cls=isMe?' class="me"':"";html+='<tr><td'+cls+'>'+medal+'</td><td class="left'+(isMe?" me":"")+'">'+(isMe?"★ ":"")+item.c.name+'</td>';item.monthlyCA.forEach(function(ca){html+='<td'+cls+'>'+(ca>0?fmtCA(ca):"—")+'</td>';});html+='<td'+cls+'>'+(item.total>0?fmtCA(item.total):"—")+'</td></tr>';});
          html+='</tbody><tfoot><tr class="total-row"><td colspan="2">TOTAL RÉSEAU</td>'+moisList.map(function(m){return'<td>'+fmtCA(globalCA[m]||0)+'</td>';}).join("")+'<td>'+fmtCA(Object.values(globalCA).reduce(function(s,v){return s+v;},0))+'</td></tr></tfoot></table></body></html>';
          var w=window.open("","_blank","width=900,height=650");w.document.write(html);w.document.close();w.focus();setTimeout(function(){w.print();},400);
        },style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"⬇ Exporter")
      ),
      React.createElement("div",{className:"dl-mrow",style:{display:"flex",alignItems:"center",gap:8,marginBottom:12,flexWrap:"wrap"}},
        React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"De :"),
        React.createElement("select",{value:moisDebut,onChange:function(e){setMoisDebut(e.target.value);},style:Object.assign({},inp,{padding:"5px 8px",textTransform:"capitalize",fontSize:12})},moisListAll.map(function(m){return React.createElement("option",{key:m,value:m},fmtMoisSel(m));})),
        React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"À :"),
        React.createElement("select",{value:moisFin,onChange:function(e){setMoisFin(e.target.value);},style:Object.assign({},inp,{padding:"5px 8px",textTransform:"capitalize",fontSize:12})},moisListAll.map(function(m){return React.createElement("option",{key:m,value:m},fmtMoisSel(m));}))
      ),
      React.createElement("div",{style:{display:"flex",gap:10,flexWrap:"wrap",marginBottom:16}},
        moisList.map(function(m){var total=globalCA[m]||0;var isCurrent=m===moisSel;return React.createElement("div",{key:m,style:{flex:1,minWidth:120,background:isCurrent?net.light:"var(--color-background-secondary)",borderRadius:8,padding:"12px 14px",border:"1px solid "+(isCurrent?net.color:"var(--color-border-tertiary)")}},React.createElement("div",{style:{fontSize:11,color:"var(--color-text-secondary)",marginBottom:4,textTransform:"capitalize",whiteSpace:"nowrap"}},React.createElement(MoisLbl,{m:m})),React.createElement("div",{style:{fontSize:18,fontWeight:500,color:isCurrent?net.color:"var(--color-text-primary)"}},fmtCA(total)));})
      ),
      React.createElement("div",{style:{overflowX:"auto"}},
        React.createElement("table",{className:"dl-stk2",style:{width:"100%",borderCollapse:"collapse",minWidth:500,fontSize:12,"--w1":"40px"}},
          React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",color:"var(--color-text-secondary)"}},
            React.createElement("th",{style:{padding:"7px 12px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"#"),
            React.createElement("th",{style:{padding:"7px 12px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Société"),
            moisList.map(function(m){return React.createElement("th",{key:m,style:{padding:"7px 12px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)",whiteSpace:"nowrap",textTransform:"capitalize"}},React.createElement(MoisLbl,{m:m}));}),
            React.createElement("th",{style:{padding:"7px 12px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Total")
          )),
          React.createElement("tbody",null,
            companies.filter(function(c){return c.network===company.network;}).map(function(c){var monthlyCA=moisList.map(function(m){return(allCaByCompany[c.id]&&allCaByCompany[c.id][m])||0;});var total=monthlyCA.reduce(function(s,v){return s+v;},0);return{c:c,monthlyCA:monthlyCA,total:total};}).sort(function(a,b){return b.total!==a.total?b.total-a.total:a.c.name.localeCompare(b.c.name);}).map(function(item,rank){
              var c=item.c,monthlyCA=item.monthlyCA,total=item.total;
              var isMe=c.id===company.id;
              var medal=rank===0?"🥇":rank===1?"🥈":rank===2?"🥉":"";
              return React.createElement("tr",{key:c.id,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:isMe?net.light:rank%2===0?"transparent":"var(--color-background-secondary)",outline:isMe?"2px solid "+net.color:"none",outlineOffset:"-1px"}},
                React.createElement("td",{style:{padding:"8px 12px",textAlign:"center",fontSize:12,background:isMe?net.light:rank%2===0?"#fff":"#f6f8fb"}},medal||(rank+1)),
                React.createElement("td",{style:{padding:"8px 12px",fontWeight:isMe?700:400,color:isMe?net.color:"var(--color-text-primary)",whiteSpace:"nowrap",background:isMe?net.light:rank%2===0?"#fff":"#f6f8fb"}},c.name),
                monthlyCA.map(function(ca,mi){return React.createElement("td",{key:moisList[mi],style:{padding:"8px 12px",textAlign:"center",fontWeight:ca>0?500:400,color:ca>0?net.color:"var(--color-text-tertiary)"}},ca>0?fmtCA(ca):"—");}),
                React.createElement("td",{style:{padding:"8px 12px",textAlign:"center",fontWeight:700,color:total>0?net.color:"var(--color-text-tertiary)"}},total>0?fmtCA(total):"—")
              );
            }),
            React.createElement("tr",{style:{background:"var(--color-background-secondary)",borderTop:"2px solid var(--color-border-secondary)"}},
              React.createElement("td",{style:{padding:"8px 12px"}}),
              React.createElement("td",{style:{padding:"8px 12px",fontWeight:600,fontSize:12}},"TOTAL RÉSEAU"),
              moisList.map(function(m){return React.createElement("td",{key:m,style:{padding:"8px 12px",textAlign:"center",fontWeight:600,color:net.color}},fmtCA(globalCA[m]||0));}),
              React.createElement("td",{style:{padding:"8px 12px",textAlign:"center",fontWeight:600,color:net.color}},fmtCA(Object.values(globalCA).reduce(function(s,v){return s+v;},0)))
            )
          )
        )
      )
    ),
    React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",padding:20,marginBottom:20}},
      React.createElement("div",{style:{display:"flex",justifyContent:"flex-start",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:12}},
        React.createElement("div",{style:{fontWeight:700,fontSize:15,color:"#12263f"}},"💼 CA Facturé — "+company.name),
        React.createElement("div",{className:"dl-cag",style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}},
          React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"Mois :"),
          React.createElement("select",{value:moisSel,onChange:function(e){setMoisSel(e.target.value);},style:Object.assign({},inp,{padding:"5px 10px",textTransform:"capitalize"})},
            moisListAll.slice().reverse().map(function(m){return React.createElement("option",{key:m,value:m},fmtMois(m));})
          ),
          React.createElement("button",{onClick:function(){
            var rows=commerciaux.map(function(comm){var existing=caForMois.find(function(c){return c.commercial_id===comm.id;});return{nom:comm.nom,role:comm.role,montant:existing?parseFloat(existing.montant)||0:0};});
            var moisLabel=fmtMois(moisSel);
            var html='<!DOCTYPE html><html><head><meta charset="utf-8"><title>CA '+company.name+' — '+moisLabel+'</title><style>*{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}body{padding:32px;color:#1a1a18}.title{font-size:20px;font-weight:700;color:'+net.color+'}.subtitle{font-size:13px;color:#666;margin-top:4px;margin-bottom:24px;text-transform:capitalize}table{width:100%;border-collapse:collapse;margin-top:20px}th{background:'+net.color+';color:#fff;padding:10px 14px;text-align:left;font-size:12px}th.right{text-align:right}td{padding:10px 14px;font-size:13px;border-bottom:1px solid #eee}td.right{text-align:right;font-weight:500}.badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;background:#f0f0f0;color:#555}.badge.gerant{background:#FAEEDA;color:#633806}.total td{background:'+net.light+';font-weight:700;padding:12px 14px;font-size:14px;color:'+net.color+';border-bottom:none}.footer{margin-top:24px;font-size:11px;color:#aaa;text-align:right}@media print{body{padding:20px}}</style></head><body><div class="title">CA Facturé — '+company.name+'</div><div class="subtitle">'+moisLabel+'</div><table><thead><tr><th>Commercial</th><th>Rôle</th><th class="right">Montant</th></tr></thead><tbody>';
            rows.forEach(function(r){html+='<tr><td>'+r.nom+'</td><td><span class="badge'+(r.role==="gerant"?" gerant":"")+'">'+( r.role==="gerant"?"Gérant":"Commercial")+'</span></td><td class="right">'+(r.montant>0?fmtCA(r.montant):"—")+'</td></tr>';});
            html+='</tbody><tfoot><tr class="total"><td colspan="2">Total '+company.name+'</td><td class="right">'+fmtCA(rows.reduce(function(s,r){return s+r.montant;},0))+'</td></tr></tfoot></table><div class="footer">Généré le '+new Date().toLocaleDateString("fr-FR",{day:"2-digit",month:"long",year:"numeric"})+'</div></body></html>';
            var w=window.open("","_blank","width=800,height=600");w.document.write(html);w.document.close();w.focus();setTimeout(function(){w.print();},400);
          },className:"dl-exp",style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"⬇ Exporter")
        )
      ),
      commerciaux.length===0
        ? React.createElement("div",{style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)",fontSize:13,background:"var(--color-background-secondary)",borderRadius:8}},"Ajoutez vos commerciaux ci-dessous pour saisir le CA.")
        : React.createElement("div",null,
            commerciaux.map(function(comm){var existing=caForMois.find(function(c){return c.commercial_id===comm.id;});var initVal=existing?String(existing.montant):"";return React.createElement(CARow,{key:comm.id+"-"+moisSel,comm:comm,color:net.color,initialValue:initVal,onSave:function(montant,cb){saveCA(comm.id,comm.nom,montant,cb);},onDelete:function(){deleteCommercial(comm.id);}});}),
            React.createElement("div",{style:{marginTop:12,padding:"12px 16px",background:net.light,borderRadius:8,display:"flex",justifyContent:"space-between",alignItems:"center"}},
              React.createElement("span",{style:{fontWeight:500,color:net.color,fontSize:14}},"Total "+company.name),
              React.createElement("span",{style:{fontWeight:700,fontSize:20,color:net.color}},fmtCA(totalSociete))
            )
          ),
      React.createElement("div",{style:{marginTop:16,paddingTop:16,borderTop:"1px solid var(--color-border-tertiary)"}},
        React.createElement("div",{style:{fontSize:12,fontWeight:500,color:"var(--color-text-secondary)",marginBottom:8}},"Ajouter un membre"),
        React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}},
          React.createElement("input",{value:newNom,onChange:function(e){setNewNom(e.target.value);},onKeyDown:function(e){if(e.key==="Enter")addCommercial();},placeholder:"Nom et prénom",style:Object.assign({},inp,{flex:2,minWidth:160})}),
          React.createElement("select",{value:newRole,onChange:function(e){setNewRole(e.target.value);},style:Object.assign({},inp,{flex:1,minWidth:130})},
            React.createElement("option",{value:"commercial"},"Commercial"),
            React.createElement("option",{value:"gerant"},"Gérant")
          ),
          React.createElement("button",{onClick:addCommercial,style:{padding:"7px 16px",borderRadius:8,border:"none",background:net.color,color:"#fff",fontWeight:500,fontSize:13,cursor:"pointer",whiteSpace:"nowrap"}},"+ Ajouter")
        )
      )
    )
  );
}

function CAAdminView(props){
  var companies=props.companies;
  var [allCa,setAllCa]=useState([]);var [allComm,setAllComm]=useState([]);var [loading,setLoading]=useState(true);
  var [networkSel,setNetworkSel]=useState("renovation");
  var [moisDebut,setMoisDebut]=useState(function(){var d=new Date();d.setMonth(d.getMonth()-5);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");});
  var [moisFin,setMoisFin]=useState(function(){var d=new Date();d.setMonth(d.getMonth()+6);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");});
  var moisListAll=useMemo(function(){var months=[],y=2024,m=1;while(y<2028){months.push(y+"-"+String(m).padStart(2,"0"));m++;if(m>12){m=1;y++;}}return months;},[]);
  var moisList=useMemo(function(){return moisListAll.filter(function(m){return m>=moisDebut&&m<=moisFin;});},[moisListAll,moisDebut,moisFin]);
  useEffect(function(){
    setLoading(true);
    async function load(){
      try{var ca=await dbSelect("ca_facture","order=mois.asc");setAllCa(ca||[]);var comms=await dbSelect("commerciaux","order=company_id.asc,created_at.asc");setAllComm(comms||[]);}catch(e){}
      setLoading(false);
    }
    load();
  },[]);
  var netCompanies=useMemo(function(){return companies.filter(function(c){return c.network===networkSel;}).slice().sort(function(a,b){return a.name.localeCompare(b.name,undefined,{numeric:true});});},[companies,networkSel]);
  var net=NETWORKS[networkSel];
  var globalByMois=useMemo(function(){
    var netIds={};netCompanies.forEach(function(c){netIds[c.id]=true;});
    var r={};moisList.forEach(function(m){r[m]=allCa.filter(function(c){return netIds[c.company_id]&&c.mois===m;}).reduce(function(s,c){return s+(parseFloat(c.montant)||0);},0);});
    return r;
  },[allCa,moisList,netCompanies]);
  function caForCompany(companyId,mois){return allCa.filter(function(c){return c.company_id===companyId&&c.mois===mois;}).reduce(function(s,c){return s+(parseFloat(c.montant)||0);},0);}
  var globalTotal=Object.values(globalByMois).reduce(function(s,v){return s+v;},0);
  if(loading)return React.createElement("div",{style:{padding:40,textAlign:"center",color:"var(--color-text-secondary)"}},"Chargement…");
  return React.createElement("div",null,
    React.createElement("div",{style:{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap",alignItems:"center"}},
      React.createElement("div",{style:{display:"flex",gap:4}},
        Object.entries(NETWORKS).map(function(entry){var nk=entry[0],nv=entry[1];var active=networkSel===nk;return React.createElement("button",{key:nk,onClick:function(){setNetworkSel(nk);},style:{padding:"6px 14px",borderRadius:8,border:"1px solid "+(active?nv.color:"var(--color-border-secondary)"),background:active?nv.light:"transparent",color:active?nv.color:"var(--color-text-secondary)",fontSize:13,cursor:"pointer",fontWeight:active?500:400}},nv.label);})
      ),
      React.createElement("div",{className:"dl-mrow",style:{display:"flex",alignItems:"center",gap:6,marginLeft:"auto",flexWrap:"wrap"}},
        React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"De :"),
        React.createElement("select",{value:moisDebut,onChange:function(e){setMoisDebut(e.target.value);},style:Object.assign({},inp,{padding:"5px 8px",textTransform:"capitalize",fontSize:12})},moisListAll.map(function(m){return React.createElement("option",{key:m,value:m},fmtMoisSel(m));})),
        React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"À :"),
        React.createElement("select",{value:moisFin,onChange:function(e){setMoisFin(e.target.value);},style:Object.assign({},inp,{padding:"5px 8px",textTransform:"capitalize",fontSize:12})},moisListAll.map(function(m){return React.createElement("option",{key:m,value:m},fmtMoisSel(m));})),
        React.createElement("button",{onClick:function(){props.onRefresh();},style:{padding:"6px 12px",borderRadius:7,border:"1px solid var(--color-border-secondary)",background:"transparent",cursor:"pointer",fontSize:12,color:"var(--color-text-secondary)"}},"↻ Actualiser")
      )
    ),
    React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}},
      moisList.map(function(m){var now=new Date();var curMois=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");var isFuture=m>curMois;return React.createElement("div",{key:m,style:{flex:1,minWidth:110,background:isFuture?"var(--color-background-secondary)":"var(--color-background-primary)",borderRadius:8,padding:"10px 12px",border:"1px solid "+(isFuture?"var(--color-border-tertiary)":net.color+"44")}},React.createElement("div",{style:{fontSize:10,color:"var(--color-text-secondary)",marginBottom:3,textTransform:"capitalize"}},fmtMois(m)),React.createElement("div",{style:{fontSize:16,fontWeight:500,color:isFuture?"var(--color-text-tertiary)":net.color}},isFuture?"—":fmtCA(globalByMois[m]||0)));})
    ),
    React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",overflowX:"auto"}},
      React.createElement("table",{className:"dl-stk",style:{width:"100%",borderCollapse:"collapse",minWidth:600,fontSize:12}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",color:"var(--color-text-secondary)"}},
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Société"),
          moisList.map(function(m){var now=new Date();var curMois=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");var isFuture=m>curMois;return React.createElement("th",{key:m,style:{padding:"8px 14px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)",whiteSpace:"nowrap",textTransform:"capitalize",color:isFuture?"var(--color-text-tertiary)":"var(--color-text-secondary)"}},fmtMois(m));}),
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Total")
        )),
        React.createElement("tbody",null,
          netCompanies.map(function(c,ci){
            var commsForCo=allComm.filter(function(cm){return cm.company_id===c.id;});
            var monthlyCA=moisList.map(function(m){return caForCompany(c.id,m);});
            var total=monthlyCA.reduce(function(s,v){return s+v;},0);
            var commRows=commsForCo.map(function(comm){var commMonthly=moisList.map(function(m){return allCa.filter(function(c2){return c2.commercial_id===comm.id&&c2.mois===m;}).reduce(function(s,c2){return s+(parseFloat(c2.montant)||0);},0);});var commTotal=commMonthly.reduce(function(s,v){return s+v;},0);if(commTotal===0)return null;return React.createElement("tr",{key:comm.id,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:"var(--color-background-secondary)"}},React.createElement("td",{style:{padding:"6px 14px 6px 28px",fontSize:12,color:"var(--color-text-secondary)"}},(comm.role==="gerant"?"👔 ":"👤 ")+comm.nom),commMonthly.map(function(ca,mi){return React.createElement("td",{key:moisList[mi],style:{padding:"6px 14px",textAlign:"center",color:"var(--color-text-secondary)"}},ca>0?fmtCA(ca):"—");}),React.createElement("td",{style:{padding:"6px 14px",textAlign:"center",color:"var(--color-text-secondary)"}},commTotal>0?fmtCA(commTotal):"—"));});
            return React.createElement(React.Fragment,{key:c.id},
              React.createElement("tr",{style:{borderBottom:"1px solid var(--color-border-tertiary)",background:ci%2===0?"transparent":"var(--color-background-secondary)"}},
                React.createElement("td",{style:{padding:"9px 14px",fontWeight:500,fontSize:13}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6}},React.createElement("div",{style:{width:7,height:7,borderRadius:"50%",background:net.color}}),c.name)),
                monthlyCA.map(function(ca,mi){return React.createElement("td",{key:moisList[mi],style:{padding:"9px 14px",textAlign:"center",fontWeight:ca>0?500:400,color:ca>0?net.color:"var(--color-text-tertiary)"}},ca>0?fmtCA(ca):"—");}),
                React.createElement("td",{style:{padding:"9px 14px",textAlign:"center",fontWeight:500,color:net.color}},total>0?fmtCA(total):"—")
              ),
              commRows
            );
          }),
          React.createElement("tr",{style:{background:"var(--color-background-secondary)",borderTop:"2px solid var(--color-border-secondary)"}},
            React.createElement("td",{style:{padding:"10px 14px",fontWeight:600,fontSize:13}},"TOTAL "+net.label.toUpperCase()),
            moisList.map(function(m){return React.createElement("td",{key:m,style:{padding:"10px 14px",textAlign:"center",fontWeight:600,color:net.color,fontSize:13}},globalByMois[m]>0?fmtCA(globalByMois[m]):"—");}),
            React.createElement("td",{style:{padding:"10px 14px",textAlign:"center",fontWeight:600,color:net.color,fontSize:13}},globalTotal>0?fmtCA(globalTotal):"—")
          )
        )
      )
    )
  );
}

var LOGO_SRC="data:image/jpeg;base64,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";
var DOFE_BG="linear-gradient(135deg,#0d2c4d 0%,#185FA5 55%,#3B8B35 130%)";
var MOBILE_CSS="select{font-family:inherit!important;font-size:13px!important;color:#1a2433!important;background-color:#fff!important;border:1px solid #d9e0ea!important;border-radius:10px!important;padding:8px 10px!important;line-height:1.3!important;text-transform:none!important;height:auto!important;cursor:pointer}select:disabled{opacity:.6;cursor:default}.dl-dshort{display:none}.dl-mrow{flex-wrap:nowrap!important}.dl-mrow select{min-width:0;flex:1 1 0;padding-left:6px!important;padding-right:4px!important}.dl-mshort{display:none}html{-webkit-text-size-adjust:100%;text-size-adjust:100%}.dl-mobsel{display:none}@media (max-width:768px){html,body{overflow-x:hidden;max-width:100vw}input,select,textarea{font-size:16px!important}input[type=date]{min-width:0!important;width:calc(50vw - 72px)!important}.dl-time,.dl-ic{display:none!important}.dl-cag{display:contents!important}.dl-cag .dl-exp{order:1}.dl-cag>:not(.dl-exp){order:2}.dl-dfull{display:none}.dl-dshort{display:inline;font-size:11.5px}.dl-mfull{display:none}.dl-mshort{display:inline}.dl-hdr{justify-content:flex-start!important;flex-wrap:nowrap!important;gap:8px!important;padding:10px 12px!important}.dl-hdr>div:first-child{min-width:0}.dl-hdr>div:last-child{flex:0 0 auto}.dl-hav{display:none!important}.dl-stk2 th:nth-child(-n+2),.dl-stk2 td:nth-child(-n+2),.dl-stk3 th:nth-child(-n+3),.dl-stk3 td:nth-child(-n+3){position:sticky;z-index:2;background:#fff}.dl-stk2 thead th:nth-child(-n+2),.dl-stk3 thead th:nth-child(-n+3){background:#f6f8fb}.dl-stk2 th:nth-child(1),.dl-stk2 td:nth-child(1){left:0;min-width:var(--w1);width:var(--w1);max-width:var(--w1);box-sizing:border-box;padding-left:8px!important;padding-right:6px!important}.dl-stk2 th:nth-child(2),.dl-stk2 td:nth-child(2){left:var(--w1);box-shadow:2px 0 4px rgba(20,40,80,.08)}.dl-stk3 th:nth-child(1),.dl-stk3 td:nth-child(1){left:0;min-width:var(--w1);width:var(--w1);max-width:var(--w1);box-sizing:border-box;padding-left:8px!important;padding-right:4px!important}.dl-stk3 th:nth-child(2),.dl-stk3 td:nth-child(2){left:var(--w1);min-width:var(--w2);width:var(--w2);max-width:var(--w2);box-sizing:border-box;padding-left:6px!important;padding-right:6px!important}.dl-stk3 th:nth-child(3),.dl-stk3 td:nth-child(3){left:calc(var(--w1) + var(--w2));box-shadow:2px 0 4px rgba(20,40,80,.08)}.dl-chips{display:none!important}.dl-mobsel{display:block;width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:12px;border-radius:10px;border:1px solid #d9e0ea;background:#fff;color:#12263f;font-size:16px;font-family:inherit}.dl-stk th:first-child,.dl-stk td:first-child{position:sticky;left:0;z-index:2;background:#fff;box-shadow:2px 0 4px rgba(20,40,80,.08)}.dl-stk thead th:first-child{background:#f6f8fb}.dl-stk tr[style*='border-top: 2px'] td:first-child{background:#eef3fa}}";
var DOFE_CSS="@keyframes dofePulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.04);opacity:.85}}@keyframes dofeBar{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}@keyframes dofeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}.dofe-in{animation:dofeIn .5s ease both}.dofe-inp:focus{outline:none;border-color:#185FA5!important;box-shadow:0 0 0 3px rgba(24,95,165,.15)}.dofe-btn:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px)}.dofe-btn{transition:all .15s}";

function LoginScreen(props){
  var onLogin=props.onLogin,companies=props.companies,mh76Commerciaux=props.mh76Commerciaux||[],mh30Commerciaux=props.mh30Commerciaux||[],mh83Commerciaux=props.mh83Commerciaux||[],atm52Commerciaux=props.atm52Commerciaux||[];
  var [login,setLogin]=useState(""),[pass,setPass]=useState(""),[err,setErr]=useState(""),[checking,setChecking]=useState(false);
  async function submit(){
    if(checking)return;
    setErr("");setChecking(true);
    try{
      var r=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({login:login,password:pass})});
      var j={};try{j=await r.json();}catch(x){}
      if(!r.ok){setErr(j.error||"Identifiants incorrects.");setChecking(false);return;}
      setAuth({access:j.access_token,refresh:j.refresh_token,exp:Date.now()+(j.expires_in-60)*1000});
      var p=j.profile||{},PFX={c19:"mh76",c14:"mh30",c20:"mh83",c5:"atm52"},pf=PFX[p.company_id];
      if(p.role==="admin")onLogin({role:"admin"});
      else if(p.role==="company")onLogin({role:"company",companyId:p.company_id});
      else if(p.role==="subadmin"&&pf)onLogin({role:pf+"admin",companyId:p.company_id});
      else if(p.role==="commercial"&&pf)onLogin({role:pf+"commercial",commercialId:p.commercial_id});
      else{setAuth(null);setErr("Compte non configuré.");}
    }catch(x){setErr("Connexion impossible. Réessayez.");}
    setChecking(false);
  }
  var lab={fontSize:11,fontWeight:500,color:"#5b6573",marginBottom:5,letterSpacing:.3,textTransform:"uppercase"};
  var fld=Object.assign({},inp,{width:"100%",boxSizing:"border-box",padding:"11px 13px",borderRadius:10,fontSize:14,background:"#fff",color:"#1a1a18",border:"1px solid #d5dbe3"});
  return React.createElement("div",{style:{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:DOFE_BG,padding:20,boxSizing:"border-box"}},
    React.createElement("style",null,DOFE_CSS),
    React.createElement("div",{className:"dofe-in",style:{width:"100%",maxWidth:400}},
      React.createElement("div",{style:{background:"#fff",borderRadius:18,padding:"28px 30px 24px",boxShadow:"0 20px 60px rgba(0,0,0,.35)"}},
        React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{display:"block",width:240,maxWidth:"80%",margin:"0 auto 16px"}}),
        React.createElement("div",{style:{height:1,background:"linear-gradient(90deg,transparent,#d5dbe3,transparent)",marginBottom:18}}),
        React.createElement("div",{style:{textAlign:"center",fontWeight:600,fontSize:20,color:"#12263f",marginBottom:4}},"Connexion à votre espace"),
        React.createElement("div",{style:{marginBottom:14}},React.createElement("div",{style:lab},"Identifiant"),React.createElement("input",{className:"dofe-inp",value:login,onChange:function(e){setLogin(e.target.value);},placeholder:"ex : atm83",autoCapitalize:"none",style:fld})),
        React.createElement("div",{style:{marginBottom:16}},React.createElement("div",{style:lab},"Mot de passe"),React.createElement("input",{className:"dofe-inp",value:pass,type:"password",placeholder:"••••••••",onChange:function(e){setPass(e.target.value);},onKeyDown:function(e){if(e.key==="Enter")submit();},style:fld})),
        err&&React.createElement("div",{style:{color:"#A32D2D",background:"#FDECEC",borderRadius:8,padding:"8px 12px",fontSize:12.5,marginBottom:14}},err),
        React.createElement("button",{className:"dofe-btn",onClick:submit,disabled:checking,style:{width:"100%",padding:"12px 0",borderRadius:10,border:"none",background:"linear-gradient(135deg,#185FA5,#2f7d3a)",color:"#fff",fontWeight:600,fontSize:15,cursor:checking?"not-allowed":"pointer",opacity:checking?0.7:1,boxShadow:"0 6px 16px rgba(24,95,165,.35)"}},checking?"Vérification…":"Se connecter"),
        React.createElement(LegalLinks,{dark:false,top:16})
      )
    )
  );
}

function LeadPanel(props){
  var lead=props.lead,onClose=props.onClose,onSave=props.onSave,color=props.color,companyId=props.companyId;
  var statuses=getStatuses(companyId);
  var [status,setStatus]=useState(lead.status),[note,setNote]=useState(lead.note||""),[saving,setSaving]=useState(false);
  useEffect(function(){function k(e){if(e.key==="Escape")onClose();}window.addEventListener("keydown",k);return function(){window.removeEventListener("keydown",k);};},[]);
  var cur=statuses.find(function(x){return x.key===status;})||statuses[0];
  var changed=status!==lead.status||note!==(lead.note||"");
  var digits=(lead.phone||"").replace(/[^0-9]/g,""),wa=digits?(digits.charAt(0)==="0"?"33"+digits.slice(1):digits):"";
  var cardS={background:"#f6f8fb",border:"1px solid #e9edf3",borderRadius:14,padding:"12px 14px"};
  var lab={fontSize:11,fontWeight:600,color:"#6b7684",textTransform:"uppercase",letterSpacing:.4,marginBottom:6};
  function act(href,label,primary,ext){return React.createElement("a",{href:href,target:ext?"_blank":undefined,rel:ext?"noopener noreferrer":undefined,style:{flex:1,textAlign:"center",padding:"7px 8px",borderRadius:9,fontSize:12.5,fontWeight:600,textDecoration:"none",background:primary?"#0d2c4d":"#fff",color:primary?"#fff":"#0d2c4d",border:"1px solid "+(primary?"#0d2c4d":"#d9e0ea")}},label);}
  async function save(){setSaving(true);try{await onSave(lead.id,status,note);}catch(e){}onClose();}
  return React.createElement("div",{onClick:onClose,style:{position:"fixed",inset:0,background:"rgba(10,25,45,0.55)",display:"flex",justifyContent:"flex-end",zIndex:200,backdropFilter:"blur(2px)"}},
    React.createElement("style",null,"@keyframes dlSlide{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}"),
    React.createElement("div",{onClick:function(e){e.stopPropagation();},style:{background:"#fff",width:480,maxWidth:"100vw",height:"100%",display:"flex",flexDirection:"column",boxShadow:"-20px 0 60px rgba(0,0,0,.3)",animation:"dlSlide .25s ease both",color:"#1a2433"}},
      React.createElement("div",{style:{background:"linear-gradient(135deg,#0d2c4d 0%,#185FA5 140%)",padding:"18px 20px",color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12}},
        React.createElement("div",{style:{minWidth:0}},
          React.createElement("div",{style:{fontSize:11,opacity:.7,letterSpacing:.5,textTransform:"uppercase",marginBottom:4}},"Fiche lead · reçu le "+fmtDate(lead.importedAt)),
          React.createElement("div",{style:{fontWeight:700,fontSize:20,marginBottom:8,wordBreak:"break-word"}},lead.firstName+" "+lead.lastName),
          React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:6,fontSize:12,fontWeight:600,padding:"3px 11px",borderRadius:999,background:cur.bg,color:cur.color}},React.createElement("span",{style:{width:7,height:7,borderRadius:"50%",background:cur.color}}),cur.label)),
        React.createElement("button",{onClick:onClose,title:"Fermer (Échap)",style:{background:"rgba(255,255,255,.15)",border:"none",color:"#fff",width:34,height:34,borderRadius:10,fontSize:16,cursor:"pointer",flexShrink:0}},"✕")),
      React.createElement("div",{style:{flex:1,overflowY:"auto",padding:20}},
        React.createElement("div",{style:lab},"Coordonnées"),
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}},
          React.createElement("div",{style:cardS},React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"📞 Téléphone"),React.createElement("div",{style:{fontWeight:600,marginBottom:10,wordBreak:"break-all"}},lead.phone||"—"),lead.phone&&React.createElement("div",{style:{display:"flex",gap:6}},act("tel:"+lead.phone,"Appeler",true),act("https://wa.me/"+wa,"WhatsApp",false,true))),
          React.createElement("div",{style:cardS},React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"✉️ E-mail"),React.createElement("div",{style:{fontWeight:600,marginBottom:10,wordBreak:"break-all",fontSize:13}},lead.email||"—"),lead.email&&React.createElement("div",{style:{display:"flex",gap:6}},act("mailto:"+lead.email,"Écrire",true)))),
        React.createElement("div",{style:Object.assign({},cardS,{marginBottom:20,display:"flex",alignItems:"center",gap:8,fontSize:13})},"📍 ",React.createElement("b",null,fmtVille(lead))),
        React.createElement("div",{style:lab},"Demande du contact"),
        React.createElement("div",{style:Object.assign({},cardS,{marginBottom:20})},
          React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:lead.message?10:0}},lead.source?React.createElement(SourceBadge,{source:lead.source}):React.createElement("span",{style:{color:"#9aa4b2",fontSize:12}},"Origine inconnue"),lead.campaign&&React.createElement("span",{style:{fontSize:12.5,color:"#4a5565"}},"Campagne : ",React.createElement("b",null,lead.campaign))),
          lead.message&&React.createElement("div",{style:{fontSize:13.5,fontStyle:"italic",color:"#2b3646",lineHeight:1.5,borderLeft:"3px solid #185FA5",paddingLeft:12}},"« "+lead.message+" »"),
          !lead.message&&!lead.campaign&&!lead.source&&React.createElement("div",{style:{color:"#9aa4b2",fontSize:13}},"Aucune information.")),
        React.createElement("div",{style:lab},"Statut"),
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:20}},statuses.map(function(s){var on=status===s.key;return React.createElement("button",{key:s.key,onClick:function(){setStatus(s.key);},style:{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:12,border:"1.5px solid "+(on?s.color:"#e3e8ef"),background:on?s.bg:"#fff",color:on?s.color:"#4a5565",fontSize:13.5,cursor:"pointer",fontWeight:on?700:500,textAlign:"left",transition:"all .12s",boxShadow:on?"0 3px 10px rgba(0,0,0,.08)":"none"}},React.createElement("span",{style:{width:10,height:10,borderRadius:"50%",background:s.color,opacity:on?1:.45,flexShrink:0}}),s.label,on&&React.createElement("span",{style:{marginLeft:"auto"}},"✓"));})),
        React.createElement("div",{style:lab},"Note interne"),
        React.createElement("textarea",{value:note,onChange:function(e){setNote(e.target.value);},rows:6,placeholder:"Compte rendu d'appel, besoin du client, prochaine étape…",style:{width:"100%",padding:"12px 14px",borderRadius:12,border:"1px solid #d9e0ea",background:"#fff",color:"#1a2433",fontSize:14,lineHeight:1.5,resize:"vertical",boxSizing:"border-box",fontFamily:"inherit"}}),
        React.createElement("div",{style:{fontSize:11.5,color:"#9aa4b2",textAlign:"right",marginTop:4}},note.length+" caractère"+(note.length>1?"s":""))),
      React.createElement("div",{style:{padding:"14px 20px",borderTop:"1px solid #e9edf3",background:"#fff",display:"flex",gap:10}},
        React.createElement("button",{onClick:onClose,style:{padding:"12px 18px",borderRadius:12,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer",fontSize:14,color:"#4a5565",fontWeight:500}},"Annuler"),
        props.onConvert&&React.createElement("button",{onClick:function(){props.onConvert(lead);},style:{padding:"12px 14px",borderRadius:12,border:"1px solid #185FA5",background:"#E6F1FB",cursor:"pointer",fontSize:13.5,color:"#185FA5",fontWeight:600}},"📇 Fiche contact"),
        React.createElement("button",{onClick:save,disabled:saving,style:{flex:1,padding:"12px 18px",borderRadius:12,border:"none",background:changed?"linear-gradient(135deg,#185FA5,#2f7d3a)":"#9db4cc",color:"#fff",fontWeight:700,fontSize:15,cursor:saving?"not-allowed":"pointer",boxShadow:changed?"0 6px 16px rgba(24,95,165,.3)":"none"}},saving?"Enregistrement…":changed?"Enregistrer les modifications":"Enregistrer"))
    )
  );
}

function Avatar(props){
  var l=props.lead,pal=[["#E6F1FB","#185FA5"],["#EEEDFE","#5B50C9"],["#FCEBEB","#B03A3A"],["#E6F9F1","#0F6E56"],["#FAEEDA","#9A5B10"],["#E3F8EA","#128C7E"]];
  var ini=((l.firstName||"")[0]||"")+((l.lastName||"")[0]||"");ini=(ini||"?").toUpperCase();
  var h=0,str=(l.firstName||"")+(l.lastName||"");for(var i=0;i<str.length;i++)h=(h*31+str.charCodeAt(i))%pal.length;
  return React.createElement("div",{style:{width:34,height:34,borderRadius:"50%",background:pal[h][0],color:pal[h][1],display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0}},ini);
}

var pillM=function(active,color,bg){return{padding:"7px 15px",borderRadius:999,border:"1px solid "+(active?color:"#e3e8ef"),background:active?bg:"#fff",color:active?color:"#5b6573",fontSize:13,cursor:"pointer",fontWeight:active?600:400,transition:"all .15s"};};
function mobFilterSel(filter,setFilter,list,counts,net){counts=counts||{};return React.createElement("select",{className:"dl-mobsel",value:filter,onChange:function(e){setFilter(e.target.value);}},React.createElement("option",{value:"tous"},"Tous"+(counts.tous!=null?" ("+counts.tous+")":"")),(list||[]).filter(function(x){return x.key!=="spam";}).map(function(x){return React.createElement("option",{key:x.key,value:x.key},x.label+(counts[x.key]!=null?" ("+counts[x.key]+")":""));}));}
function LeadsTable(props){
  var leads=props.leads,net=props.net,onPanel=props.onPanel,groupByDept=props.groupByDept,sortDesc=props.sortDesc,onToggleSort=props.onToggleSort,companyId=props.companyId;
  function renderRow(l,i){
    return React.createElement("tr",{key:l.id,className:"dl-row",style:{borderBottom:"1px solid #eef1f6"}},
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,color:"var(--color-text-secondary)",whiteSpace:"nowrap"}},React.createElement("span",{className:"dl-dfull"},fmtDate(l.importedAt)),React.createElement("span",{className:"dl-dshort"},fmtDate(l.importedAt).replace(/\/(\d{2})(\d{2})$/,"/$2"))),
      React.createElement("td",{style:{padding:"13px 14px",minWidth:150}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},React.createElement("div",{style:{fontWeight:600,color:"#1a2433"}},l.firstName+" "+l.lastName))),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:13,whiteSpace:"nowrap"}},l.phone?React.createElement("a",{href:"tel:"+l.phone,style:{color:net.color,textDecoration:"none",fontWeight:500}},l.phone):"—"),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,minWidth:160}},l.email?React.createElement("a",{href:"mailto:"+l.email,style:{color:"#3b4757",textDecoration:"none",wordBreak:"break-all"}},l.email):React.createElement("span",{style:{color:"var(--color-text-tertiary)"}},"—")),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:13}},React.createElement("div",{style:{whiteSpace:"nowrap"}},fmtVille(l))),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement(SourceBadge,{source:l.source})),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement(Badge,{statusKey:l.status,companyId:companyId})),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,color:"var(--color-text-secondary)"}},"—"),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,color:"var(--color-text-secondary)",maxWidth:140}},l.note?l.note.slice(0,50)+(l.note.length>50?"…":""):React.createElement("span",{style:{color:"var(--color-text-tertiary)"}},"—")),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement("button",{onClick:function(){onPanel(l);},className:"dl-act",style:{padding:"6px 14px",borderRadius:9,border:"none",background:net.light,color:net.color,fontSize:12.5,cursor:"pointer",fontWeight:600}},"Gérer"))
    );
  }
  var headCols=[["Date","sort"],["Contact",null],["Téléphone",null],["Email",null],["CP / Ville",null],["Origine",null],["Statut",null],["Assigné à",null],["Note",null],["Action",null]];
  function renderHead(){
    return React.createElement("tr",{style:{background:"#f6f8fb",fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.4}},
      headCols.map(function(item){
        var isSort=item[1]==="sort";
        return React.createElement("th",{key:item[0],onClick:isSort?onToggleSort:undefined,style:{padding:"11px 14px",textAlign:"left",fontWeight:600,borderBottom:"1px solid #e9edf3",whiteSpace:"nowrap",cursor:isSort?"pointer":"default",userSelect:"none"}},
          isSort?React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:4}},item[0],React.createElement("span",{style:{fontSize:14,color:net.color,fontWeight:700}},sortDesc?"↓":"↑")):item[0]
        );
      })
    );
  }
  function renderTable(rowList,xStyle){
    return React.createElement("div",{style:Object.assign({background:"#fff",borderRadius:14,border:"1px solid #e9edf3",overflowX:"auto",boxShadow:"0 2px 10px rgba(20,40,80,.05)"},xStyle||{})},
      React.createElement("table",{className:"dl-stk2",style:{width:"100%",borderCollapse:"collapse",minWidth:900,"--w1":"60px"}},
        React.createElement("thead",null,renderHead()),
        React.createElement("tbody",null,rowList,leads.length===0&&React.createElement("tr",null,React.createElement("td",{colSpan:10,style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)",fontSize:13}},"Aucun lead ne correspond.")))
      )
    );
  }
  if(!groupByDept)return renderTable(leads.map(function(l,i){return renderRow(l,i);}));
  var groups={};leads.forEach(function(l){var d=(l.zip||"00").slice(0,2).toUpperCase();if(!groups[d])groups[d]=[];groups[d].push(l);});
  var depts=Object.keys(groups).sort();
  return React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:16}},
    depts.length===0&&React.createElement("div",{style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)",fontSize:13}},"Aucun lead ne correspond."),
    depts.map(function(dept){var dl=groups[dept];return React.createElement("div",{key:dept},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,marginBottom:8}},React.createElement("span",{style:{fontWeight:500,color:net.color,fontSize:14}},"📍 Département "+dept),React.createElement("span",{style:{fontSize:12,background:net.color,color:"#fff",borderRadius:9,padding:"1px 8px"}},dl.length+" lead"+(dl.length>1?"s":""))),renderTable(dl.map(function(l,i){return renderRow(l,i);})));})
  );
}

var SIDEBAR_CSS=".dl-side{position:sticky;top:0;height:100vh;width:240px;flex-shrink:0;background:linear-gradient(180deg,#0d2c4d 0%,#0a2038 100%);display:flex;flex-direction:column;padding:18px 14px;box-sizing:border-box;z-index:60}.dl-diag{width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #009C80;border-radius:12px;background:#EFF7F5;color:#0C2942;font-weight:700;font-size:15px;cursor:pointer;text-align:left;font-family:inherit;transition:transform .15s ease,box-shadow .15s ease,background .15s ease}.dl-diag:hover{background:#E3F2EE;transform:translateX(2px);box-shadow:0 4px 14px rgba(0,156,128,.28)}.dl-diag.on{box-shadow:0 0 0 2px rgba(0,156,128,.35)}.dl-nav{display:flex;align-items:center;gap:12px;width:100%;padding:11px 14px;border:none;border-radius:11px;background:transparent;color:#c5d3e6;font-size:14px;cursor:pointer;text-align:left;margin-bottom:3px;transition:all .15s}.dl-nav:hover{background:rgba(255,255,255,.08);color:#fff}.dl-nav.on{background:#185FA5;color:#fff;font-weight:600;box-shadow:0 6px 16px rgba(0,0,0,.25)}.dl-admin{--color-background-primary:#fff;--color-background-secondary:#f6f8fb;--color-background-tertiary:#eef3fa;--color-border-tertiary:#e9edf3;--color-border-secondary:#d9e0ea;--color-text-secondary:#5b6573;--color-text-tertiary:#8a95a5;--color-text-primary:#1a2433}.dl-admin div[style*='border-radius: 10px'][style*='solid'],.dl-admin div[style*='border-radius: 12px'][style*='solid'],.dl-admin div[style*='border-radius: 14px'][style*='solid']{border-radius:16px!important;box-shadow:0 2px 12px rgba(20,40,80,.06);border-color:#eef1f6!important}.dl-admin table{border-collapse:collapse}.dl-admin th{text-transform:uppercase;letter-spacing:.4px;font-size:11px!important;font-weight:600!important;color:#6b7684!important;background:#f6f8fb!important}.dl-admin tbody tr{transition:background .12s}.dl-admin tbody tr:hover{background:#f6f9fd!important}.dl-admin button[style*='border-radius: 8px'],.dl-admin button[style*='border-radius: 7px'],.dl-admin button[style*='border-radius: 9px']{border-radius:10px!important}.dl-admin input:not([type=checkbox]):not([type=file]),.dl-admin select,.dl-admin textarea{border-radius:10px!important;border-color:#d9e0ea!important;background-color:#fff}.dl-admin input:focus,.dl-admin select:focus,.dl-admin textarea:focus{outline:none;border-color:#185FA5!important;box-shadow:0 0 0 3px rgba(24,95,165,.15)}.dl-admin h2,.dl-admin h3{color:#12263f}.dl-burger{display:none}@media(max-width:860px){.dl-side{position:fixed;left:0;top:0;transform:translateX(-100%);transition:transform .25s}.dl-side.open{transform:none}.dl-burger{display:inline-flex}.dl-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:55}}";

function SideNav(props){
  return React.createElement(React.Fragment,null,
    props.open&&React.createElement("div",{className:"dl-ov",onClick:props.onClose}),
    React.createElement("aside",{className:"dl-side"+(props.open?" open":"")},
      React.createElement("div",{style:{background:"#fff",borderRadius:12,padding:"8px 12px",marginBottom:22,textAlign:"center"}},React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{height:56,maxWidth:"100%"}})),
      React.createElement("div",{style:{flex:1,overflowY:"auto"}},
        props.items.filter(function(t){return t[0]!=="contacts";}).map(function(t){return React.createElement("button",{key:t[0],className:"dl-nav"+(props.active===t[0]?" on":""),onClick:function(){props.onChange(t[0]);props.onClose();}},React.createElement("span",{style:{fontSize:16,width:20,textAlign:"center"}},t[1]),t[2]);}),
        props.items.filter(function(t){return t[0]==="contacts";}).map(function(t){return React.createElement("div",{key:"crm",style:{marginTop:20,position:"relative",paddingLeft:10}},
          React.createElement("span",{style:{position:"absolute",left:0,top:4,bottom:4,width:4,borderRadius:4,background:"#009C80"}}),
          React.createElement("button",{className:"dl-diag"+(props.active===t[0]?" on":""),onClick:function(){props.onChange(t[0]);props.onClose();}},
            React.createElement("svg",{width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"#009C80",strokeWidth:1.9,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},React.createElement("rect",{x:5,y:4,width:14,height:17,rx:2.5}),React.createElement("path",{d:"M9 4.5V3.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"}),React.createElement("path",{d:"M9 13l2.2 2.2L15.5 10.8"})),
            "Diagnostic"));})),
      React.createElement(LegalLinks,{top:10})));
}

function CompanyDashboard(props){
  var company=props.company,net=props.net,myLeads=props.myLeads,go=props.go,onOpen=props.onOpen;
  var [per,setPer]=useState({mode:"30",from:"",to:""});
  var P=resolvePeriod(per),days=P.days;
  var [ca,setCa]=useState(null);
  useEffect(function(){if(props.hideCa)return;dbSelect("ca_facture","company_id=eq."+company.id).then(function(r){setCa(Array.isArray(r)?r:[]);}).catch(function(){setCa([]);});},[company.id]);
  var st=useMemo(function(){
    var start=P.start,prevStart=new Date(start.getTime()-days*864e5),bk=P.bk;
    var c1=[],c2=[],labels=[];for(var i=0;i<P.nb;i++){c1.push(0);c2.push(0);var dd=new Date(start.getTime()+i*bk*864e5);labels.push(dd.getDate()+"/"+(dd.getMonth()+1));}
    var cur=0,prev=0,signed=0,signedPrev=0;
    myLeads.forEach(function(l){if(l.status==="spam")return;var d=parseLeadDate(l.importedAt);if(!d)return;var day=new Date(d.getFullYear(),d.getMonth(),d.getDate());
      if(d>=start){var ix=Math.floor((day-start)/864e5);if(ix>=0&&ix<days){c1[Math.floor(ix/bk)]++;cur++;if(l.status==="signe")signed++;}}
      else if(d>=prevStart){var jx=Math.floor((day-prevStart)/864e5);if(jx>=0&&jx<days){c2[Math.floor(jx/bk)]++;prev++;if(l.status==="signe")signedPrev++;}}});
    function dl(a,b){return b>0?Math.round((a-b)/b*100):null;}
    var cnt=function(k){return myLeads.filter(function(l){return l.status===k;}).length;};
    var recent=myLeads.filter(function(l){return l.status!=="spam";}).slice().sort(function(a,b){return (parseLeadDate(b.importedAt)||0)-(parseLeadDate(a.importedAt)||0);}).slice(0,5);
    return{c1:c1,c2:c2,labels:labels,cur:cur,prev:prev,curD:dl(cur,prev),signed:signed,signedD:dl(signed,signedPrev),nw:cnt("nouveau"),rap:cnt("rappeler"),rdv:cnt("rendezvous"),cont:cnt("contacte"),recent:recent};
  },[myLeads,per.mode,per.from,per.to]);
  var caK=useMemo(function(){
    if(!ca)return null;var n=new Date(),k0=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0"),p=new Date(n.getFullYear(),n.getMonth()-1,1),k1=p.getFullYear()+"-"+String(p.getMonth()+1).padStart(2,"0");
    var a=0,b=0;ca.forEach(function(c){var v=parseFloat(c.montant)||0;if(c.mois===k0)a+=v;else if(c.mois===k1)b+=v;});return{v:a,d:b>0?Math.round((a-b)/b*100):null};
  },[ca]);
  var card={background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6"};
  function kpi(icon,bg,label,value,d){return React.createElement("div",{key:label,style:Object.assign({},card,{padding:"16px 18px",display:"flex",alignItems:"center",gap:14,flex:"1 1 200px",minWidth:190})},
    React.createElement("div",{style:{width:48,height:48,borderRadius:14,background:bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}},icon),
    React.createElement("div",null,React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},label),
      React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}},React.createElement("span",{style:{fontSize:26,fontWeight:700,color:"#12263f",lineHeight:1.2}},value),
        d!==null&&d!==undefined&&React.createElement("span",{style:{fontSize:11.5,fontWeight:600,padding:"2px 8px",borderRadius:8,background:d>=0?"#E3F6E8":"#FDECEC",color:d>=0?"#1E7B3A":"#B03A3A"}},(d>=0?"↑ +":"↓ ")+d+" %"))));}
  function actRow(icon,label,n,bg,color,key){return React.createElement("div",{key:key,style:{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:12,background:"#f6f8fb",marginBottom:8}},React.createElement("span",{style:{fontSize:17}},icon),React.createElement("span",{style:{flex:1,fontWeight:600}},label),React.createElement("span",{style:{minWidth:34,textAlign:"center",padding:"3px 10px",borderRadius:999,background:bg,color:color,fontWeight:700,fontSize:13}},n));}
  var eur=function(v){return Math.round(v).toLocaleString("fr-FR")+" €";};
  return React.createElement("div",{className:"dofe-in"},
    React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12,marginBottom:20}},
      React.createElement("div",null,React.createElement("div",{style:{fontSize:28,fontWeight:700,color:"#12263f"}},"Bonjour 👋"),React.createElement("div",{style:{fontSize:14.5,color:"#6b7684"}},"Voici la vue d'ensemble de votre activité – ",React.createElement("b",{style:{color:"#12263f"}},company.name))),
      React.createElement(PeriodPicker,{value:per,onChange:setPer})),
    React.createElement("div",{style:{display:"flex",gap:14,flexWrap:"wrap",marginBottom:18}},
      kpi("👥","#E6F1FB","Leads reçus",st.cur,st.curD),kpi("📞","#FAEEDA","Leads à traiter",st.nw),kpi("✅","#EEEDFE","Leads signés",st.signed,st.signedD),props.hideCa?kpi("📅","#E6F9F1","Rendez-vous",st.rdv):kpi("💶","#FDEBDD","CA facturé (mois)",caK?eur(caK.v):"…",caK?caK.d:null)),
    React.createElement("div",{style:{display:"flex",gap:16,flexWrap:"wrap",marginBottom:18}},
      React.createElement("div",{style:Object.assign({},card,{padding:20,flex:"3 1 420px",minWidth:300})},
        React.createElement("div",{style:{fontWeight:700,fontSize:16,color:"#12263f",marginBottom:6}},"Évolution des leads"),
        React.createElement("div",{style:{display:"flex",gap:18,fontSize:12.5,color:"#6b7684",marginBottom:8}},React.createElement("span",null,React.createElement("span",{style:{display:"inline-block",width:9,height:9,borderRadius:"50%",background:net.color,marginRight:6}}),"Période actuelle ("+st.cur+")"),React.createElement("span",null,React.createElement("span",{style:{display:"inline-block",width:14,borderTop:"2px dashed "+net.color,opacity:.5,marginRight:6,verticalAlign:"middle"}}),"Période précédente ("+st.prev+")")),
        React.createElement(LineChart,{data:st.c1,data2:st.c2,labels:st.labels,color:net.color})),
      React.createElement("div",{style:Object.assign({},card,{padding:20,flex:"1 1 300px",minWidth:280,display:"flex",flexDirection:"column"})},
        React.createElement("div",{style:{fontWeight:700,fontSize:16,color:"#12263f",marginBottom:14}},"🎯 Mon activité"),
        actRow("📞","À rappeler",st.rap,"#EEEDFE","#3C3489","r"),actRow("📅","Rendez-vous",st.rdv,"#E6F9F1","#0F6E56","d"),actRow("💬","Contactés",st.cont,"#FAEEDA","#633806","c"),
        )),
    React.createElement("div",{style:Object.assign({},card,{padding:20})},
      React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}},React.createElement("div",{style:{fontWeight:700,fontSize:16,color:"#12263f"}},"🕒 Derniers leads reçus"),React.createElement("button",{onClick:function(){go("leads");},style:{background:"none",border:"none",color:net.color,fontWeight:600,cursor:"pointer",fontSize:13.5}},"Voir tous les leads ›")),
      st.recent.length===0?React.createElement("div",{style:{padding:24,textAlign:"center",color:"#9aa4b2"}},"Aucun lead pour le moment."):
      React.createElement("div",{style:{overflowX:"auto"}},React.createElement("table",{style:{width:"100%",borderCollapse:"collapse",minWidth:620}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"#f6f8fb",fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.4}},["Date","Contact","Téléphone","Source","Statut",""].map(function(h,i){return React.createElement("th",{key:i,style:{padding:"10px 14px",textAlign:"left",fontWeight:600}},h);}))),
        React.createElement("tbody",null,st.recent.map(function(l){return React.createElement("tr",{key:l.id,className:"dl-row",style:{borderBottom:"1px solid #eef1f6"}},
          React.createElement("td",{style:{padding:"12px 14px",fontSize:13,whiteSpace:"nowrap"}},fmtDate(l.importedAt),React.createElement("span",{className:"dl-time"}," – "+fmtTime(l.importedAt))),
          React.createElement("td",{style:{padding:"12px 14px"}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},React.createElement("b",null,l.firstName+" "+l.lastName))),
          React.createElement("td",{style:{padding:"12px 14px",fontWeight:500}},l.phone?React.createElement("a",{href:"tel:"+l.phone,style:{color:net.color,textDecoration:"none"}},React.createElement("span",{className:"dl-ic"},"📞 "),l.phone):"—"),
          React.createElement("td",{style:{padding:"12px 14px"}},React.createElement(SourceBadge,{source:l.source})),
          React.createElement("td",{style:{padding:"12px 14px"}},React.createElement(Badge,{statusKey:l.status,companyId:company.id})),
          React.createElement("td",{style:{padding:"12px 14px",textAlign:"right"}},React.createElement("button",{onClick:function(){onOpen(l);},className:"dl-act",style:{padding:"6px 14px",borderRadius:9,border:"none",background:net.light,color:net.color,fontSize:12.5,cursor:"pointer",fontWeight:600}},"Gérer")));})))))
  );
}

/* ===================== PHASE 2 · CONTACTS & PROJETS ===================== */
var PROJECT_STAGES=[["qualifier","À qualifier"],["rdv","Rendez-vous"],["diagnostic","Diagnostic"],["devis_prepa","Devis en préparation"],["devis_envoye","Devis envoyé"],["accepte","Accepté"],["refuse","Refusé"]];
var CONTACT_TYPES=[["prospect","Prospect"],["client","Client"]];
var CONTACT_STATUSES=[["a_contacter","À contacter"],["rdv_fixe","Rendez-vous fixé"],["diag_en_cours","Diagnostic en cours"],["diag_valide","Diagnostic validé"],["diag_envoye","Diagnostic envoyé"],["a_relancer","À relancer"],["axonaut","Transmis à Axonaut"]];
// anciens statuts : plus proposés, mais toujours lisibles sur les fiches existantes
var LEGACY_STATUSES=[["a_qualifier","À qualifier"],["contacte","Contacté"],["diagnostic","Diagnostic"],["devis_prepa","Devis en préparation"],["devis_envoye","Devis envoyé"],["attente_decision","En attente de décision"],["attente_retour","Attente de retour"],["signe","Signé"],["refuse","Refusé"],["reporte","Reporté"],["perdu","Perdu"]];
function cStatusLabel(k){var s=CONTACT_STATUSES.concat(LEGACY_STATUSES).find(function(x){return x[0]===(k||"a_contacter");});return s?s[1]:k;}
var DEFAULT_LOGOS={renovation:"data:image/png;base64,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",humidite:"data:image/png;base64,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"};
var STATUS_COLORS={a_contacter:["#F1F5F9","#475569"],rdv_fixe:["#E0E7FF","#4338CA"],diag_en_cours:["#EDE9FE","#6D28D9"],diag_valide:["#DCFCE7","#15803D"],diag_envoye:["#CFFAFE","#0E7490"],a_relancer:["#FFEDD5","#C2410C"],axonaut:["#D1FAE5","#047857"],a_qualifier:["#F1F5F9","#475569"],contacte:["#E0F2FE","#0369A1"],diagnostic:["#CFFAFE","#0E7490"],devis_prepa:["#FEF3C7","#92400E"],devis_envoye:["#E0E7FF","#4338CA"],attente_decision:["#FFEDD5","#C2410C"],attente_retour:["#FEF9C3","#854D0E"],signe:["#DCFCE7","#15803D"],refuse:["#FEE2E2","#B91C1C"],reporte:["#F3E8FF","#7E22CE"],perdu:["#E5E7EB","#374151"]};
function cStatusColors(k){return STATUS_COLORS[k||"a_contacter"]||STATUS_COLORS.a_contacter;}
function cStatusColorsOld(k){k=k||"a_qualifier";if(k==="signe")return ["#E3F6E8","#1E6B35"];if(k==="refuse"||k==="perdu")return ["#FCEBEB","#9B2C2C"];if(k==="a_relancer"||k==="attente_decision"||k==="attente_retour"||k==="reporte")return ["#FAEEDA","#9A5B10"];return ["#E6F1FB","#185FA5"];}
function cStatusPill(k,big){var c=cStatusColors(k);return React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:6,fontSize:big?13:11.5,fontWeight:600,padding:big?"5px 13px":"3px 11px",borderRadius:999,background:c[0],color:c[1],whiteSpace:"nowrap"}},React.createElement("span",{style:{width:7,height:7,borderRadius:"50%",background:c[1],flex:"none"}}),cStatusLabel(k));}
function cStatusBadge(k){return cStatusPill(k,false);}
function StatusMenu(props){
  var [open,setOpen]=useState(false),cur=props.value||"a_contacter";
  return React.createElement("div",{style:{position:"relative"}},
    React.createElement("div",{onClick:function(){setOpen(!open);},style:{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 10px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},cStatusPill(cur,true),React.createElement("span",{style:{color:"#9aa4b2",fontSize:12}},open?"▴":"▾")),
    open&&React.createElement("div",{onClick:function(){setOpen(false);},style:{position:"fixed",inset:0,zIndex:40}}),
    open&&React.createElement("div",{style:{position:"absolute",top:"calc(100% + 4px)",left:0,minWidth:230,maxHeight:360,overflowY:"auto",zIndex:41,background:"#fff",border:"1px solid #e3e8ef",borderRadius:12,boxShadow:"0 10px 28px rgba(20,40,80,.16)",padding:"4px 0"}},
      React.createElement("div",{style:{fontSize:12,color:"#6b7684",padding:"8px 14px 6px"}},"Statut"),
      CONTACT_STATUSES.map(function(t){return React.createElement("div",{key:t[0],onClick:function(){setOpen(false);if(t[0]!==cur)props.onChange(t[0]);},style:{padding:"8px 14px",cursor:"pointer",borderTop:"1px solid #f3f5f9",background:t[0]===cur?"#f5f8fc":"#fff"}},cStatusPill(t[0],false));})));
}
var CONTACT_ORIGINS=["Prospection téléphonique","Prospection terrain","Site internet","Réseaux sociaux","Recommandation","Parrainage","Ref Client","Salon/Foire","Autre"];
var COMM_TABLES={c19:"mh76_commerciaux",c14:"mh30_commerciaux",c20:"mh83_commerciaux",c5:"atm52_commerciaux"};
function stageLabel(k){var s=PROJECT_STAGES.find(function(x){return x[0]===k;});return (STAGE_LABELS&&STAGE_LABELS[k])||(s?s[1]:k);}
function newId(p){return p+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,7);}
function contactName(c){return ((c.first_name||"")+" "+(c.last_name||"")).trim()||"Sans nom";}
function contactInitials(c){var a=(c.first_name||"").trim().charAt(0),b=(c.last_name||"").trim().charAt(0);return ((a+b)||"?").toUpperCase();}
function fmtDT(iso){if(!iso)return "—";var d=new Date(iso);if(isNaN(d))return "—";return d.toLocaleDateString("fr-FR")+" · "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});}
async function logActivity(company,author,contactId,projectId,type,desc,details){
  try{await dbInsertOne("activities",{id:newId("ac"),company_id:company.id,contact_id:contactId||null,project_id:projectId||null,type:type,description:desc,author:author||"",details:details||null});}catch(e){}
}
async function findContactForLead(company,lead){
  var base="company_id=eq."+company.id;
  var r=await dbSelect("contacts",base+"&lead_id=eq."+encodeURIComponent(lead.id));if(r.length)return r[0];
  if(lead.email){r=await dbSelect("contacts",base+"&email=ilike."+encodeURIComponent(String(lead.email).trim()));if(r.length)return r[0];}
  if(lead.phone){r=await dbSelect("contacts",base+"&phone=eq."+encodeURIComponent(String(lead.phone).trim()));if(r.length)return r[0];}
  return null;
}
async function ensureContactFromLead(company,lead,author){
  var ex=await findContactForLead(company,lead);
  if(ex)return {contact:ex,created:false};
  var row={id:newId("ct"),company_id:company.id,lead_id:lead.id,first_name:lead.firstName||null,last_name:lead.lastName||null,email:lead.email?String(lead.email).trim().toLowerCase():null,mobile:splitPhone(lead.phone).mobile,phone:splitPhone(lead.phone).phone,address:lead.address||null,postal_code:lead.zip||null,city:lead.city||null,country:"France",status:"a_contacter",type:"prospect",origin:lead.source||null,notes:lead.message?("Demande initiale : "+lead.message):null,created_by:author||""};
  await dbInsertOne("contacts",row);
  await logActivity(company,author,row.id,null,"contact.created","Contact créé depuis un lead"+(lead.source?" ("+lead.source+")":""),{lead_id:lead.id,campaign:lead.campaign||null});
  return {contact:Object.assign({created_at:new Date().toISOString(),updated_at:new Date().toISOString()},row),created:true};
}

function ContactsModule(props){
  var company=props.company,author=props.author,net=NETWORKS[company.network];
  var [settings,setSettings]=useState(null),[allP,setAllP]=useState([]),[showSet,setShowSet]=useState(false),[list,setList]=useState(null),[err,setErr]=useState(""),[sel,setSel]=useState(props.openId||null),[q,setQ]=useState(""),[tf,setTf]=useState(""),[sf,setSf]=useState(""),[sf,setSf]=useState(""),[creating,setCreating]=useState(false);
  function load(){return dbSelect("contacts","company_id=eq."+company.id+"&order=created_at.desc").then(function(r){setList(r);}).catch(function(e){setErr(e.message);setList([]);});}
  function loadP(){return dbSelect("projects","company_id=eq."+company.id+"&order=created_at.desc").then(setAllP).catch(function(){});}
  useEffect(function(){load();loadP();dbSelect("company_settings","company_id=eq."+company.id).then(function(r){var s=r[0]||{};setStageLabels(s.stage_labels);setSettings(s);}).catch(function(){setSettings({});});return function(){setStageLabels({});};},[company.id]);
  var relanceRan=useRef(false);
  useEffect(function(){
    if(!list||!settings||relanceRan.current)return;relanceRan.current=true;
    var days=Number((settings.info&&settings.info.relance_days)||7)||7;
    var ids=list.filter(function(x){return x.status==="diag_valide";}).map(function(x){return x.id;});
    if(!ids.length)return;
    dbSelect("diagnostics","status=eq.valide&contact_id=in.("+ids.join(",")+")&select=contact_id,validated_at").then(async function(rows){
      var last={};(rows||[]).forEach(function(r){var t=r.validated_at?new Date(r.validated_at).getTime():0;if(!last[r.contact_id]||t>last[r.contact_id])last[r.contact_id]=t;});
      var done=[];
      for(var i=0;i<ids.length;i++){var t=last[ids[i]];if(t&&Date.now()-t>days*86400000){try{await dbUpdate("contacts","id=eq."+ids[i],{status:"a_relancer",updated_at:new Date().toISOString()});await logActivity(company,"Automatique",ids[i],null,"contact.updated","Statut : Diagnostic validé → À relancer (aucun changement depuis "+days+" jours)",{avant:"diag_valide",apres:"a_relancer",auto:true});done.push(ids[i]);}catch(e){}}}
      if(done.length)setList(function(p){return (p||[]).map(function(x){return done.indexOf(x.id)>=0?Object.assign({},x,{status:"a_relancer"}):x;});});
    }).catch(function(){});
  },[list,settings]);
  async function deleteFromList(c){
    if(!window.confirm("Supprimer définitivement « "+contactName(c)+" » ?\n\nSes projets, diagnostics, photos et son historique seront aussi supprimés. Cette action est irréversible."))return;
    try{var ph=await dbSelect("project_photos","contact_id=eq."+c.id);for(var i=0;i<ph.length;i++){await storageRemove(ph[i].path);}
      await dbDelete("contacts","id=eq."+c.id);setList(function(p){return p.filter(function(x){return x.id!==c.id;});});}
    catch(e){setErr("Suppression impossible : "+e.message);}
  }
  function onSettingsSaved(row){setStageLabels(row.stage_labels);setSettings(row);}
  useEffect(function(){if(props.openId){setSel(props.openId);if(props.onOpened)props.onOpened();}},[props.openId]);
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)"};
  var shown=useMemo(function(){
    var s=q.toLowerCase();
    return (list||[]).filter(function(c){return (!tf||c.type===tf)&&(!sf||(c.status||"a_contacter")===sf)&&(!s||[c.first_name,c.last_name,c.email,c.phone,c.mobile,c.city,c.postal_code].some(function(v){return (v||"").toLowerCase().includes(s);}));});
  },[list,q,tf,sf]);
  var cur=sel&&list?list.find(function(c){return c.id===sel;}):null;
  if(sel&&list&&!cur){return React.createElement("div",{style:Object.assign({},card,{padding:40,textAlign:"center",color:"#6b7684"})},"Contact introuvable. ",React.createElement("button",{onClick:function(){setSel(null);load();},style:{marginLeft:8,padding:"6px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer"}},"Retour à la liste"));}
  if(cur){return React.createElement(ContactSheet,{settings:settings,canEdit:props.canEdit,company:company,author:author,contact:cur,net:net,services:servicesOf(settings,company),onBack:function(){setSel(null);load();loadP();},onDeleted:function(){setSel(null);setList(function(p){return p.filter(function(x){return x.id!==sel;});});loadP();},onChanged:function(u){setList(function(p){return p.map(function(c){return c.id===u.id?u:c;});});}});}
  if(list===null)return React.createElement("div",{style:{padding:40,textAlign:"center",color:"#6b7684"}},"Chargement…");
  var inp={padding:"10px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#f8fafc",fontSize:14};
  return React.createElement("div",null,
    err&&React.createElement("div",{style:{padding:"10px 14px",borderRadius:10,background:"#FDECEC",color:"#9B2C2C",marginBottom:12,fontSize:13}},"Erreur : "+err),
    React.createElement("div",{style:Object.assign({},card,{padding:16,marginBottom:16,display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"})},
      React.createElement("input",{value:q,onChange:function(e){setQ(e.target.value);},placeholder:"🔍  Rechercher un contact (nom, téléphone, e-mail, ville…)",style:Object.assign({},inp,{flex:"2 1 260px"})}),
      React.createElement("select",{value:sf,onChange:function(e){setSf(e.target.value);},style:inp},React.createElement("option",{value:""},"Tous les statuts"),CONTACT_STATUSES.concat(LEGACY_STATUSES.filter(function(x){return (list||[]).some(function(c){return c.status===x[0];});})).map(function(t){return React.createElement("option",{key:t[0],value:t[0]},t[1]);})),
      React.createElement("select",{value:tf,onChange:function(e){setTf(e.target.value);},style:inp},React.createElement("option",{value:""},"Tous les types"),CONTACT_TYPES.map(function(t){return React.createElement("option",{key:t[0],value:t[0]},t[1]);})),
      props.canEdit&&React.createElement("button",{onClick:function(){setShowSet(!showSet);},style:{padding:"10px 14px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer",fontSize:14}},"⚙️ Personnaliser"),
      React.createElement("button",{onClick:function(){setCreating(true);},style:{padding:"10px 18px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,fontSize:14,cursor:"pointer"}},"+ Nouveau contact")),
    showSet&&settings&&React.createElement(SettingsPanel,{company:company,net:net,settings:settings,onSaved:onSettingsSaved,onClose:function(){setShowSet(false);}}),
    creating&&React.createElement(NewContactForm,{company:company,author:author,net:net,onCancel:function(){setCreating(false);},onCreated:function(c){setCreating(false);setList(function(p){return [c].concat(p||[]);});setSel(c.id);}}),
    list.length===0
      ?React.createElement("div",{style:Object.assign({},card,{padding:50,textAlign:"center",color:"#6b7684"})},React.createElement("div",{style:{fontSize:34,marginBottom:8}},"📇"),React.createElement("div",{style:{fontWeight:600,color:"#12263f",marginBottom:4}},"Aucun contact pour le moment"),React.createElement("div",{style:{fontSize:13}},"Ouvrez un lead et cliquez sur « Fiche contact », ou créez un contact manuellement."))
      :React.createElement("div",{style:Object.assign({},card,{overflowX:"auto"})},React.createElement("table",{style:{width:"100%",borderCollapse:"collapse"}},
        React.createElement("thead",null,React.createElement("tr",null,["Contact","Type","Statut","Téléphone","E-mail","CP / Ville","Origine","Créé le",""].map(function(h){return React.createElement("th",{key:h,style:{padding:"11px 14px",textAlign:"left",fontSize:11}},h);}))),
        React.createElement("tbody",null,shown.map(function(c){
          return React.createElement("tr",{key:c.id,onClick:function(){setSel(c.id);},style:{borderTop:"1px solid #eef1f6",cursor:"pointer"}},
            React.createElement("td",{style:{padding:"12px 14px"}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},React.createElement("div",{style:{width:34,height:34,borderRadius:"50%",background:net.light,color:net.color,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:12}},contactInitials(c)),React.createElement("b",{style:{fontSize:13.5}},contactName(c)))),
            React.createElement("td",{style:{padding:"12px 14px"}},React.createElement("span",{style:{fontSize:11.5,fontWeight:600,padding:"2px 10px",borderRadius:999,background:c.type==="client"?"#E3F6E8":c.type==="prospect"?"#E6F1FB":"#F0F0F0",color:c.type==="client"?"#1E6B35":c.type==="prospect"?"#185FA5":"#555"}},(CONTACT_TYPES.find(function(t){return t[0]===c.type;})||["","—"])[1])),
            React.createElement("td",{style:{padding:"12px 14px"}},cStatusBadge(c.status)),
            React.createElement("td",{style:{padding:"12px 14px",fontSize:13}},c.phone||c.mobile||"—"),
            React.createElement("td",{style:{padding:"12px 14px",fontSize:13}},c.email||"—"),
            React.createElement("td",{style:{padding:"12px 14px",fontSize:13}},((c.postal_code||"")+" "+(c.city||"")).trim()||"—"),
            React.createElement("td",{style:{padding:"12px 14px"}},c.origin?React.createElement(SourceBadge,{source:c.origin}):"—"),
            React.createElement("td",{style:{padding:"12px 14px",fontSize:12.5,color:"#6b7684",whiteSpace:"nowrap"}},fmtDT(c.created_at)),
            React.createElement("td",{style:{padding:"12px 10px"}},props.canEdit&&React.createElement("button",{title:"Supprimer ce contact",onClick:function(e){e.stopPropagation();deleteFromList(c);},style:{border:"none",background:"transparent",cursor:"pointer",fontSize:16}},"🗑️")));
        })))));
}

function NewContactForm(props){
  var company=props.company,author=props.author,net=props.net;
  var [f,setF]=useState({civility:"",first_name:"",last_name:"",email:"",phone:"",city:"",postal_code:"",type:"prospect",origin:"",is_b2b:false,company_name:"",siret:"",vat_number:""}),[busy,setBusy]=useState(false),[msg,setMsg]=useState("");
  function set(k,v){setF(function(p){var n=Object.assign({},p);n[k]=v;return n;});}
  var inp={padding:"10px 12px",borderRadius:10,border:"1px solid #d9e0ea",fontSize:14,width:"100%",boxSizing:"border-box"};
  async function save(){
    if(!f.last_name.trim()&&!f.first_name.trim()){setMsg("Renseignez au moins un nom ou un prénom.");return;}
    setBusy(true);setMsg("");
    try{
      var dup=null;
      if(f.email.trim()){var r=await dbSelect("contacts","company_id=eq."+company.id+"&email=ilike."+encodeURIComponent(f.email.trim()));if(r.length)dup=r[0];}
      if(!dup&&f.phone.trim()){var r2=await dbSelect("contacts","company_id=eq."+company.id+"&phone=eq."+encodeURIComponent(f.phone.trim()));if(r2.length)dup=r2[0];}
      if(dup){setMsg("Ce contact existe déjà : "+contactName(dup)+" (même e-mail ou téléphone).");setBusy(false);return;}
      var row={id:newId("ct"),company_id:company.id,civility:f.civility||null,first_name:f.first_name.trim()||null,last_name:f.last_name.trim()||null,email:f.email.trim().toLowerCase()||null,mobile:splitPhone(f.phone).mobile,phone:splitPhone(f.phone).phone,city:f.city.trim()||null,postal_code:f.postal_code.trim()||null,country:"France",status:"a_contacter",type:f.type,origin:f.origin||"Saisie manuelle",is_b2b:!!f.is_b2b,company_name:f.is_b2b?(f.company_name.trim()||null):null,siret:f.is_b2b?(f.siret.trim()||null):null,vat_number:f.is_b2b?(f.vat_number.trim()||null):null,created_by:author||""};
      await dbInsertOne("contacts",row);
      await logActivity(company,author,row.id,null,"contact.created","Contact créé manuellement",null);
      props.onCreated(Object.assign({created_at:new Date().toISOString(),updated_at:new Date().toISOString()},row));
    }catch(e){setMsg("Erreur : "+e.message);setBusy(false);}
  }
  return React.createElement("div",{style:{background:"#fff",borderRadius:16,border:"1px solid "+net.color,boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:18,marginBottom:16}},
    React.createElement("div",{style:{fontWeight:700,fontSize:15,marginBottom:12,color:"#12263f"}},"Nouveau contact"),
    React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,marginBottom:12}},
      React.createElement("select",{value:f.civility,onChange:function(e){set("civility",e.target.value);},style:inp},React.createElement("option",{value:""},"Civilité"),["M.","Mme"].map(function(c){return React.createElement("option",{key:c,value:c},c);})),
      React.createElement("input",{placeholder:"Prénom",value:f.first_name,onChange:function(e){set("first_name",e.target.value);},style:inp}),
      React.createElement("input",{placeholder:"Nom",value:f.last_name,onChange:function(e){set("last_name",e.target.value);},style:inp}),
      React.createElement("input",{placeholder:"E-mail",value:f.email,onChange:function(e){set("email",e.target.value);},style:inp}),
      React.createElement("input",{placeholder:"Téléphone",value:f.phone,onChange:function(e){set("phone",e.target.value);},style:inp}),
      React.createElement("input",{placeholder:"Code postal",value:f.postal_code,onChange:function(e){set("postal_code",e.target.value);},style:inp}),
      React.createElement("input",{placeholder:"Ville",value:f.city,onChange:function(e){set("city",e.target.value);},style:inp}),
      React.createElement("select",{value:f.type,onChange:function(e){set("type",e.target.value);},style:inp},CONTACT_TYPES.map(function(t){return React.createElement("option",{key:t[0],value:t[0]},t[1]);})),
      React.createElement("select",{value:f.origin,onChange:function(e){set("origin",e.target.value);},style:inp},React.createElement("option",{value:""},"Origine…"),CONTACT_ORIGINS.map(function(o){return React.createElement("option",{key:o,value:o},o);})),
      React.createElement("label",{style:{display:"flex",gap:8,alignItems:"center",fontSize:13.5,fontWeight:600}},React.createElement("input",{type:"checkbox",checked:f.is_b2b,onChange:function(e){set("is_b2b",e.target.checked);}}),"Client professionnel (BtoB)"),
      f.is_b2b&&React.createElement("input",{placeholder:"Société",value:f.company_name,onChange:function(e){set("company_name",e.target.value);},style:inp}),
      f.is_b2b&&React.createElement("input",{placeholder:"SIRET",value:f.siret,onChange:function(e){set("siret",e.target.value);},style:inp}),
      f.is_b2b&&React.createElement("input",{placeholder:"N° TVA intracommunautaire",value:f.vat_number,onChange:function(e){set("vat_number",e.target.value);},style:inp})),
    msg&&React.createElement("div",{style:{padding:"9px 12px",borderRadius:10,background:"#FDECEC",color:"#9B2C2C",fontSize:13,marginBottom:10}},msg),
    React.createElement("div",{style:{display:"flex",gap:8}},
      React.createElement("button",{onClick:props.onCancel,style:{padding:"10px 16px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Annuler"),
      React.createElement("button",{onClick:save,disabled:busy,style:{padding:"10px 20px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:busy?"wait":"pointer"}},busy?"Enregistrement…":"Créer le contact")));
}

var CONTACT_FIELDS=[["type","Type"],["origin","Origine"],["is_b2b","Client professionnel (BtoB)"],["company_name","Société","b2b"],["siret","SIRET","b2b"],["vat_number","N° TVA intracommunautaire","b2b"],["civility","Civilité"],["first_name","Prénom"],["last_name","Nom"],["mobile","Mobile"],["phone","Téléphone fixe"],["email","E-mail"],["address","Adresse"],["postal_code","Code postal"],["city","Ville"],["country","Pays"],["accounting_code","Code comptable"]];

function ContactSheet(props){setDocNet((props.company||{}).network);
  var company=props.company,author=props.author,c=props.contact,net=props.net;
  var [tab,setTab]=useState("overview"),[edit,setEdit]=useState(false),[form,setForm]=useState(c),[busy,setBusy]=useState(false),[msg,setMsg]=useState(null);
  var [projects,setProjects]=useState(null),[acts,setActs]=useState(null),[actF,setActF]=useState("tout"),[comment,setComment]=useState("");
  var [np,setNp]=useState(null),[editP,setEditP]=useState(null),[openP,setOpenP]=useState(null),[note,setNote]=useState(c.notes||""),[noteBusy,setNoteBusy]=useState(false);
  var [dlist,setDlist]=useState(null);
  function loadD(){return dbSelect("diagnostics","contact_id=eq."+c.id+"&order=created_at.desc").then(setDlist).catch(function(){setDlist([]);});}
  function loadP(){return dbSelect("projects","contact_id=eq."+c.id+"&order=created_at.desc").then(setProjects).catch(function(e){setProjects([]);setMsg({t:"err",x:e.message});});}
  function loadA(){return dbSelect("activities","contact_id=eq."+c.id+"&order=created_at.desc").then(setActs).catch(function(){setActs([]);});}
  useEffect(function(){loadP();loadA();loadD();},[c.id]);
  useEffect(function(){if(tab==="history"||tab==="overview")loadA();},[tab]);
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:18};
  var inp={padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,width:"100%",boxSizing:"border-box"};
  async function saveEdit(){
    setBusy(true);setMsg(null);
    try{
      var patch={},changes={};
      CONTACT_FIELDS.forEach(function(p){var k=p[0],nv=(form[k]===undefined?"":form[k])||null,ov=c[k]||null;if(nv!==ov){patch[k]=nv;changes[k]={avant:ov,apres:nv};}});
      if(Object.keys(patch).length===0){setEdit(false);setBusy(false);return;}
      if(patch.email)patch.email=String(patch.email).trim().toLowerCase();
      patch.updated_at=new Date().toISOString();
      await dbUpdate("contacts","id=eq."+c.id,patch);
      await logActivity(company,author,c.id,null,"contact.updated","Fiche contact modifiée ("+Object.keys(changes).length+" champ"+(Object.keys(changes).length>1?"s":"")+")",changes);
      props.onChanged(Object.assign({},c,patch));setEdit(false);setMsg({t:"ok",x:"Fiche enregistrée."});loadA();
    }catch(e){setMsg({t:"err",x:e.message});}
    setBusy(false);
  }
  var [comms,setComms]=useState([]);
  useEffect(function(){var t=COMM_TABLES[company.id];if(t)dbSelect(t,"order=created_at.asc").then(function(r){setComms(r||[]);}).catch(function(){});},[company.id]);
  async function saveFollow(patch,note){
    try{patch.updated_at=new Date().toISOString();
      var old=c.status||"a_contacter",stNew=null;
      if(patch.rdv_at&&(["a_contacter","a_relancer"].indexOf(old)>=0||LEGACY_STATUSES.some(function(x){return x[0]===c.status;})))stNew="rdv_fixe";
      if(stNew)patch.status=stNew;
      await dbUpdate("contacts","id=eq."+c.id,patch);
      if(note)await logActivity(company,author,c.id,null,"contact.updated",note,null);
      if(stNew)await logActivity(company,author,c.id,null,"contact.updated","Statut : "+cStatusLabel(old)+" → "+cStatusLabel(stNew)+" (rendez-vous enregistré)",{avant:old,apres:stNew,auto:true});
      props.onChanged(Object.assign({},c,patch));
      loadA();setMsg({t:"ok",x:"Enregistré."});}catch(e){setMsg({t:"err",x:e.message});}
  }
  async function autoStatus(st,why){
    var old=c.status||"a_contacter";if(st===old||old==="axonaut")return;
    try{await dbUpdate("contacts","id=eq."+c.id,{status:st,updated_at:new Date().toISOString()});
      await logActivity(company,author,c.id,null,"contact.updated","Statut : "+cStatusLabel(old)+" → "+cStatusLabel(st)+(why?" ("+why+")":""),{avant:old,apres:st,auto:true});
      props.onChanged(Object.assign({},c,{status:st}));loadA();}catch(e){}
  }
  async function setStatus(st){
    var old=c.status||"a_contacter";if(st===old)return;
    try{await dbUpdate("contacts","id=eq."+c.id,{status:st,updated_at:new Date().toISOString()});
      await logActivity(company,author,c.id,null,"contact.updated","Statut : "+cStatusLabel(old)+" → "+cStatusLabel(st),{avant:old,apres:st});
      props.onChanged(Object.assign({},c,{status:st}));loadA();}
    catch(e){setMsg({t:"err",x:e.message});}
  }
  async function assignTo(id){
    try{var m=comms.find(function(x){return x.id===id;});
      await dbUpdate("contacts","id=eq."+c.id,{assigned_to:id||null,updated_at:new Date().toISOString()});
      await logActivity(company,author,c.id,null,"contact.updated",id?"Contact attribué à "+(m?m.nom:id):"Attribution retirée",null);
      props.onChanged(Object.assign({},c,{assigned_to:id||null}));loadA();setMsg({t:"ok",x:id?"Contact attribué à "+(m?m.nom:"")+".":"Attribution retirée."});}
    catch(e){setMsg({t:"err",x:e.message});}
  }
  async function deleteContact(){
    var n=projects?projects.length:0;
    if(!window.confirm("Supprimer définitivement « "+contactName(c)+" » ?\n\nCela supprime aussi ses "+n+" projet(s), diagnostics, photos et son historique. Cette action est irréversible."))return;
    setBusy(true);
    try{
      var ph=await dbSelect("project_photos","contact_id=eq."+c.id);
      for(var i=0;i<ph.length;i++){await storageRemove(ph[i].path);}
      await dbDelete("contacts","id=eq."+c.id);
      props.onDeleted();
    }catch(e){setMsg({t:"err",x:"Suppression impossible : "+e.message});setBusy(false);}
  }
  async function saveNote(){
    setNoteBusy(true);
    try{await dbUpdate("contacts","id=eq."+c.id,{notes:note||null,updated_at:new Date().toISOString()});await logActivity(company,author,c.id,null,"contact.updated","Notes internes modifiées",null);props.onChanged(Object.assign({},c,{notes:note||null}));loadA();setMsg({t:"ok",x:"Notes enregistrées."});}catch(e){setMsg({t:"err",x:e.message});}
    setNoteBusy(false);
  }
  async function createProject(){
    if(!np.title.trim()){setMsg({t:"err",x:"Donnez un titre au projet."});return;}
    setBusy(true);
    try{
      var row={id:newId("pr"),company_id:company.id,contact_id:c.id,title:np.title.trim(),service:(np.services||[]).join(", ")||null,services:np.services||[],site_address:np.site_address.trim()||(c.address?(c.address+" "+(c.postal_code||"")+" "+(c.city||"")).trim():null),assigned_to:c.assigned_to||null,stage:"qualifier",due_date:np.due_date||null,work_date:np.work_date||null,description:np.description.trim()||null,created_by:author||""};
      await dbInsertOne("projects",row);
      await logActivity(company,author,c.id,row.id,"project.created","Projet créé : "+row.title,null);
      setNp(null);await loadP();await loadA();setTab("projects");setMsg({t:"ok",x:"Projet créé."});
    }catch(e){setMsg({t:"err",x:e.message});}
    setBusy(false);
  }
  function commName(p){var id=(p&&p.assigned_to)||c.assigned_to;var m=id?comms.find(function(x){return x.id===id;}):null;return m?m.nom:"";}
  async function saveProject(){
    var e=editP;if(!e.title.trim()){setMsg({t:"err",x:"Le titre est obligatoire."});return;}
    setBusy(true);
    try{
      var patch={title:e.title.trim(),service:(e.services||[]).join(", ")||null,services:e.services||[],site_address:e.site_address||null,work_date:e.work_date||null,assigned_to:e.assigned_to||null,description:e.description||null,rdv_at:e.rdv_at?new Date(e.rdv_at).toISOString():null,rdv_notes:e.rdv_notes||null,updated_at:new Date().toISOString()};
      await dbUpdate("projects","id=eq."+e.id,patch);if(patch.rdv_at&&(["a_contacter","a_relancer"].indexOf(c.status||"a_contacter")>=0||LEGACY_STATUSES.some(function(x){return x[0]===c.status;})))await autoStatus("rdv_fixe","rendez-vous enregistré");
      await logActivity(company,author,c.id,e.id,"project.updated","Projet « "+patch.title+" » modifié"+(patch.rdv_at?" (RDV le "+fmtDT(patch.rdv_at)+")":""),null);
      setEditP(null);await loadP();await loadA();setMsg({t:"ok",x:"Projet modifié."});
    }catch(x){setMsg({t:"err",x:x.message});}
    setBusy(false);
  }
  function toLocalInput(iso){if(!iso)return "";var d=new Date(iso);if(isNaN(d))return "";var o=new Date(d.getTime()-d.getTimezoneOffset()*60000);return o.toISOString().slice(0,16);}
  async function deleteProject(p){
    if(!window.confirm("Supprimer le projet « "+p.title+" » ?\n\nSes diagnostics et ses photos seront aussi supprimés. Cette action est irréversible."))return;
    try{var ph=await dbSelect("project_photos","project_id=eq."+p.id);for(var i=0;i<ph.length;i++){await storageRemove(ph[i].path);}
      await dbDelete("projects","id=eq."+p.id);
      await logActivity(company,author,c.id,null,"project.deleted","Projet supprimé : "+p.title,null);
      await loadP();await loadA();setMsg({t:"ok",x:"Projet supprimé."});}
    catch(e){setMsg({t:"err",x:"Suppression impossible : "+e.message});}
  }
  async function setStage(p,st){
    if(p.stage===st)return;
    try{await dbUpdate("projects","id=eq."+p.id,{stage:st,updated_at:new Date().toISOString()});await logActivity(company,author,c.id,p.id,"project.stage_changed","Projet « "+p.title+" » : "+stageLabel(p.stage)+" → "+stageLabel(st),{avant:p.stage,apres:st});await loadP();await loadA();}
    catch(e){setMsg({t:"err",x:e.message});}
  }
  async function addComment(){
    if(!comment.trim())return;
    await logActivity(company,author,c.id,null,"comment",comment.trim(),null);setComment("");await loadA();
  }
  function isMajor(a){var t=a.type,d=a.description||"";
    if(["contact.created","project.created","project.stage_changed","project.deleted","diagnostic.created","diagnostic.deleted","diagnostic.emailed","comment"].indexOf(t)>=0)return true;
    if(t==="diagnostic.updated")return d.indexOf(dw("One")+" "+dw("valide"))===0;
    if(t==="contact.updated")return d.indexOf("Statut")===0||d.indexOf("Rendez-vous")===0||d.indexOf("Contact attribué")===0||d.indexOf("Attribution")===0;
    return false;}
  var majorActs=(acts||[]).filter(isMajor);
  var filteredActs=majorActs;
  var actIcon=function(t){return t==="comment"?"💬":t.indexOf("project")===0?"📁":t.indexOf("diagnostic.emailed")===0?"✉️":t.indexOf("diagnostic")===0?"🩺":t==="contact.created"?"✨":"🔄";};
  var tabs=[["overview","Vue d'ensemble"],["diag",dw("Many")+(dlist?" ("+dlist.length+")":"")],["history","Historique"]];
  var soon={quotes:"Création et suivi des devis · à venir (Phase 5).",invoices:"Facturation · à venir (Phase 6)."};
  function infoRow(k,label){var v=c[k];var t=k==="type"?((CONTACT_TYPES.find(function(x){return x[0]===v;})||[v,v])[1]):k==="is_b2b"?(v?"Oui":"Non"):v;return React.createElement("div",{key:k,style:{display:"flex",gap:10,padding:"6px 0",fontSize:13.5,borderBottom:"1px solid #f3f5f9"}},React.createElement("span",{style:{width:120,color:"#6b7684",flexShrink:0}},label),React.createElement("span",{style:{fontWeight:500,wordBreak:"break-word"}},t||"—"));}
  function projectStepper(p){return React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap",margin:"10px 0"}},PROJECT_STAGES.map(function(s,i){var on=p.stage===s[0];return React.createElement("button",{key:s[0],onClick:function(){setStage(p,s[0]);},title:"Passer à : "+stageLabel(s[0]),style:{padding:"5px 11px",borderRadius:999,border:"1px solid "+(on?net.color:"#e3e8ef"),background:on?net.light:"#fff",color:on?net.color:"#6b7684",fontWeight:on?700:500,fontSize:12,cursor:"pointer"}},(i+1)+". "+stageLabel(s[0]));}));}
  return React.createElement("div",null,
    React.createElement("button",{onClick:props.onBack,style:{border:"none",background:"transparent",color:net.color,cursor:"pointer",fontSize:14,fontWeight:600,marginBottom:12,padding:0}},"← Contacts"),
    React.createElement("div",{style:Object.assign({},card,{display:"flex",gap:16,flexWrap:"wrap",alignItems:"center",marginBottom:16})},
      React.createElement("div",{style:{width:64,height:64,borderRadius:"50%",background:net.light,color:net.color,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:22}},contactInitials(c)),
      React.createElement("div",{style:{flex:"1 1 260px",minWidth:0}},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},React.createElement("span",{style:{fontSize:22,fontWeight:700,color:"#12263f"}},((c.civility?c.civility+" ":"")+contactName(c))),React.createElement("span",{style:{fontSize:12,fontWeight:600,padding:"2px 11px",borderRadius:999,background:c.type==="client"?"#E3F6E8":"#E6F1FB",color:c.type==="client"?"#1E6B35":"#185FA5"}},(CONTACT_TYPES.find(function(t){return t[0]===c.type;})||["","—"])[1])),
        React.createElement("div",{style:{fontSize:13.5,color:"#4a5565",marginTop:6,display:"flex",gap:16,flexWrap:"wrap"}},
          c.email&&React.createElement("a",{href:"mailto:"+c.email,style:{color:"inherit",textDecoration:"none"}},"✉️ "+c.email),
          (c.phone||c.mobile)&&React.createElement("a",{href:"tel:"+(c.mobile||c.phone),style:{color:"inherit",textDecoration:"none"}},"📞 "+(c.mobile||c.phone)),
          (c.address||c.city)&&React.createElement("a",{href:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([c.address,c.postal_code,c.city].filter(Boolean).join(", ")),target:"_blank",rel:"noopener noreferrer",style:{color:"inherit",textDecoration:"none"}},"📍 "+[c.address,c.postal_code,c.city].filter(Boolean).join(", "))),
        React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap",marginTop:10}},[
          c.rdv_at?"📅 RDV : "+fmtDT(c.rdv_at):null,
          
          c.origin?"🔎 "+c.origin:null
        ].filter(Boolean).map(function(t,i){return React.createElement("span",{key:i,style:{fontSize:12,padding:"3px 10px",borderRadius:999,background:"#f3f6fa",color:"#4a5565"}},t);}))),
      React.createElement("div",{style:{flex:"0 1 210px"}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.3,marginBottom:6}},"Statut du contact"),React.createElement("div",null,cStatusPill(c.status||"a_contacter",true),React.createElement("div",{style:{fontSize:11,color:"#9aa4b2",marginTop:5}},"Mis à jour automatiquement"))),
      React.createElement("div",{style:{flex:"0 1 210px"}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.3,marginBottom:6}},"Commercial attribué"),React.createElement("select",{value:c.assigned_to||"",onChange:function(e){assignTo(e.target.value);},style:{width:"100%",padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,background:"#fff"}},React.createElement("option",{value:""},"Non attribué"),comms.map(function(m){return React.createElement("option",{key:m.id,value:m.id},m.nom||m.login||m.id);}))),
      React.createElement("div",{style:{display:"flex",gap:10}},[[dw("Many"),dlist?dlist.length:"…"]].map(function(k){return React.createElement("div",{key:k[0],style:{textAlign:"center",padding:"10px 20px",borderRadius:14,border:"1px solid #eef1f6",background:"#f8fafc"}},React.createElement("div",{style:{fontSize:22,fontWeight:700,color:"#12263f"}},k[1]),React.createElement("div",{style:{fontSize:12,color:"#6b7684"}},k[0]));})),
      React.createElement("button",{onClick:function(){setTab("diag");},style:{padding:"11px 20px",borderRadius:12,border:"none",background:net.color,color:"#fff",fontWeight:600,fontSize:14,cursor:"pointer"}},"+ "+dw("nouveau")),
      props.canEdit&&React.createElement("button",{onClick:deleteContact,disabled:busy,title:"Supprimer ce contact",style:{padding:"11px 14px",borderRadius:12,border:"1px solid #e9c4c4",background:"#fff",color:"#9B2C2C",fontWeight:600,fontSize:14,cursor:"pointer"}},"🗑️ Supprimer")),
    React.createElement("div",{style:{display:"flex",gap:4,borderBottom:"1px solid #e3e8ef",marginBottom:16,overflowX:"auto"}},tabs.map(function(t){var on=tab===t[0],dis=!!soon[t[0]];return React.createElement("button",{key:t[0],onClick:function(){setTab(t[0]);},style:{padding:"11px 18px",border:"none",background:"transparent",borderBottom:on?"3px solid "+net.color:"3px solid transparent",color:on?net.color:dis?"#9aa4b2":"#4a5565",fontWeight:on?700:500,fontSize:14,cursor:"pointer",whiteSpace:"nowrap"}},t[1]);})),
    msg&&React.createElement("div",{style:{padding:"10px 14px",borderRadius:10,background:msg.t==="ok"?"#E8F6EC":"#FDECEC",color:msg.t==="ok"?"#1E6B35":"#9B2C2C",marginBottom:14,fontSize:13,display:"flex",justifyContent:"space-between"}},React.createElement("span",null,msg.x),React.createElement("button",{onClick:function(){setMsg(null);},style:{border:"none",background:"transparent",cursor:"pointer",color:"inherit"}},"✕")),
    tab==="diag"&&React.createElement(DiagnosticsTab,{settings:props.settings,company:company,author:author,contact:c,net:net,commercial:commName(null),onStatus:autoStatus,onListChange:loadD}),
    soon[tab]&&React.createElement("div",{style:Object.assign({},card,{padding:50,textAlign:"center",color:"#6b7684"})},React.createElement("div",{style:{fontSize:30,marginBottom:8}},"🚧"),soon[tab]),
    tab==="overview"&&React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,alignItems:"start"}},
      React.createElement(ContactFollow,{key:"fol"+c.id,contact:c,company:company,net:net,settings:props.settings,card:card,inp:inp,onSaved:function(patch,note){return saveFollow(patch,note);}}),
      React.createElement("div",{style:card},
        React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}},React.createElement("b",{style:{fontSize:15}},"Informations contact"),edit?null:React.createElement("button",{onClick:function(){setForm(c);setEdit(true);},style:{border:"none",background:"transparent",color:net.color,fontWeight:600,cursor:"pointer",fontSize:13}},"Modifier")),
        edit
          ?React.createElement("div",null,CONTACT_FIELDS.filter(function(p){return p[2]!=="b2b"||form.is_b2b;}).map(function(p){var k=p[0];
            function setK(v){var n=Object.assign({},form);n[k]=v;setForm(n);}
            var ctl;
            if(k==="type")ctl=React.createElement("select",{value:form.type||"prospect",onChange:function(e){setK(e.target.value);},style:inp},CONTACT_TYPES.map(function(t){return React.createElement("option",{key:t[0],value:t[0]},t[1]);}));
            else if(k==="origin")ctl=React.createElement("select",{value:form.origin||"",onChange:function(e){setK(e.target.value);},style:inp},React.createElement("option",{value:""},"—"),(form.origin&&CONTACT_ORIGINS.indexOf(form.origin)<0?[form.origin]:[]).concat(CONTACT_ORIGINS).map(function(o){return React.createElement("option",{key:o,value:o},o);}));
            else if(k==="civility")ctl=React.createElement("select",{value:form.civility||"",onChange:function(e){setK(e.target.value);},style:inp},React.createElement("option",{value:""},"—"),["Mme","M."].map(function(o){return React.createElement("option",{key:o,value:o},o);}));
            else if(k==="is_b2b")return React.createElement("label",{key:k,style:{display:"flex",gap:8,alignItems:"center",margin:"4px 0 10px",fontSize:13.5,fontWeight:600}},React.createElement("input",{type:"checkbox",checked:!!form.is_b2b,onChange:function(e){setK(e.target.checked);}}),p[1]);
            else ctl=React.createElement("input",{value:form[k]||"",onChange:function(e){setK(e.target.value);},style:inp});
            return React.createElement("div",{key:k,style:{marginBottom:8}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase",letterSpacing:.3}},p[1]),ctl);}),
            React.createElement("div",{style:{display:"flex",gap:8,marginTop:12}},React.createElement("button",{onClick:function(){setEdit(false);},style:{padding:"9px 16px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Annuler"),React.createElement("button",{onClick:saveEdit,disabled:busy,style:{padding:"9px 20px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},busy?"…":"Enregistrer")))
          :React.createElement("div",null,CONTACT_FIELDS.filter(function(p){return p[2]!=="b2b"||c.is_b2b;}).map(function(p){return infoRow(p[0],p[1]);}))),
      React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:16}},
        React.createElement("div",{style:card},React.createElement("b",{style:{fontSize:15,display:"block",marginBottom:10}},"Notes internes"),
          React.createElement("textarea",{value:note,onChange:function(e){setNote(e.target.value);},rows:4,placeholder:"Informations utiles sur ce contact…",style:Object.assign({},inp,{resize:"vertical",fontFamily:"inherit"})}),
          React.createElement("div",{style:{textAlign:"right",marginTop:8}},React.createElement("button",{onClick:saveNote,disabled:noteBusy||note===(c.notes||""),style:{padding:"8px 18px",borderRadius:10,border:"none",background:note===(c.notes||"")?"#c9d4e2":net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},"Enregistrer"))),
        React.createElement("div",{style:card},React.createElement("div",{style:{display:"flex",justifyContent:"space-between",marginBottom:10}},React.createElement("b",{style:{fontSize:15}},"Dernières actions"),React.createElement("button",{onClick:function(){setTab("history");},style:{border:"none",background:"transparent",color:net.color,cursor:"pointer",fontWeight:600,fontSize:13}},"Tout voir")),
          acts===null?"Chargement…":majorActs.length===0?React.createElement("div",{style:{color:"#9aa4b2",fontSize:13}},"Aucune intervention enregistrée."):majorActs.slice(0,5).map(function(a){return React.createElement("div",{key:a.id,style:{padding:"7px 0",borderBottom:"1px solid #f3f5f9",fontSize:13}},React.createElement("div",null,actIcon(a.type)+" "+a.description),React.createElement("div",{style:{fontSize:11.5,color:"#9aa4b2"}},fmtDT(a.created_at)+(a.author?" · "+a.author:"")));})))),
    tab==="projects"&&React.createElement("div",null,
      np&&React.createElement("div",{style:Object.assign({},card,{marginBottom:16,border:"1px solid "+net.color})},React.createElement("b",{style:{fontSize:15,display:"block",marginBottom:12}},"Nouveau projet"),
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10,marginBottom:10}},
          React.createElement("input",{placeholder:"Titre du projet (ex : Traitement façade)",value:np.title,onChange:function(e){setNp(Object.assign({},np,{title:e.target.value}));},style:inp}),
          React.createElement(ServicePicker,{options:props.services||[],value:np.services,net:net,onChange:function(v){setNp(function(p){return Object.assign({},p,{services:v});});}}),
          React.createElement("input",{placeholder:"Adresse du chantier (par défaut : adresse du contact)",value:np.site_address,onChange:function(e){setNp(Object.assign({},np,{site_address:e.target.value}));},style:inp}),
          React.createElement("div",null,React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"}},"Date prévue des travaux (facultatif)"),React.createElement("input",{type:"date",value:np.work_date,onChange:function(e){setNp(Object.assign({},np,{work_date:e.target.value}));},style:inp}))),
        React.createElement("textarea",{placeholder:"Description du besoin / de l'habitation",value:np.description,onChange:function(e){setNp(Object.assign({},np,{description:e.target.value}));},rows:3,style:Object.assign({},inp,{marginBottom:10,fontFamily:"inherit"})}),
        React.createElement("div",{style:{display:"flex",gap:8}},React.createElement("button",{onClick:function(){setNp(null);},style:{padding:"9px 16px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Annuler"),React.createElement("button",{onClick:createProject,disabled:busy,style:{padding:"9px 20px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},busy?"…":"Créer le projet"))),
      projects===null?React.createElement("div",{style:{padding:30,textAlign:"center",color:"#6b7684"}},"Chargement…")
      :projects.length===0&&!np?React.createElement("div",{style:Object.assign({},card,{padding:40,textAlign:"center",color:"#6b7684"})},"Aucun projet. Cliquez sur « + Nouveau projet » pour en créer un.")
      :projects.map(function(p){var open=openP===p.id;return React.createElement("div",{key:p.id,style:Object.assign({},card,{marginBottom:12})},
        React.createElement("div",{onClick:function(){setOpenP(open?null:p.id);},style:{display:"flex",justifyContent:"space-between",gap:10,cursor:"pointer",flexWrap:"wrap"}},
          React.createElement("div",null,React.createElement("div",{style:{fontWeight:700,fontSize:15}},p.title),React.createElement("div",{style:{fontSize:12.5,color:"#6b7684",marginTop:2}},(p.reference||"")+((p.services&&p.services.length)?" · "+p.services.join(", "):(p.service?" · "+p.service:""))+" · créé le "+fmtDT(p.created_at))),
          React.createElement("div",{style:{display:"flex",gap:8,alignItems:"flex-start"}},props.canEdit&&React.createElement("button",{title:"Supprimer ce projet",onClick:function(ev){ev.stopPropagation();deleteProject(p);},style:{border:"1px solid #e9c4c4",background:"#fff",borderRadius:8,cursor:"pointer",fontSize:14,padding:"2px 8px"}},"🗑️"))),
        open&&React.createElement("div",{style:{marginTop:8}},
          p.site_address&&React.createElement("div",{style:{fontSize:13,color:"#4a5565"}},"📍 Chantier : "+p.site_address),
          commName(p)&&React.createElement("div",{style:{fontSize:13,color:"#4a5565"}},"👤 Commercial : "+commName(p)),
          React.createElement("div",{style:{fontSize:13,color:"#4a5565"}},"📌 Projet créé le "+fmtDT(p.created_at)),
          React.createElement("div",{style:{fontSize:13,color:"#4a5565"}},"🔨 Travaux prévus : "+(p.work_date?new Date(p.work_date).toLocaleDateString("fr-FR"):"à définir")),
          p.rdv_at&&React.createElement("div",{style:{fontSize:13,color:"#4a5565"}},"📅 Rendez-vous : "+fmtDT(p.rdv_at)+(p.rdv_notes?" — "+p.rdv_notes:"")),
          p.description&&React.createElement("div",{style:{fontSize:13.5,marginTop:8,padding:"10px 12px",background:"#f8fafc",borderRadius:10}},p.description),
          editP&&editP.id===p.id
            ?React.createElement("div",{style:{marginTop:12,padding:14,border:"1px solid "+net.color,borderRadius:12}},
              React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10,marginBottom:10}},
                React.createElement("div",{key:"svc"},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"}},"Prestations"),React.createElement(ServicePicker,{key:editP.id,options:props.services||[],value:editP.services,net:net,onChange:function(v){setEditP(function(q){return Object.assign({},q,{services:v});});}})),
                [["title","Titre","text"],["site_address","Adresse du chantier","text"],["work_date","Date prévue des travaux","date"],["rdv_at","Date et heure du rendez-vous","datetime-local"],["rdv_notes","Note sur le rendez-vous","text"]].map(function(fd){return React.createElement("div",{key:fd[0]},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"}},fd[1]),React.createElement("input",{type:fd[2],value:editP[fd[0]]||"",onChange:function(ev){var n=Object.assign({},editP);n[fd[0]]=ev.target.value;setEditP(n);},style:inp}));})),
              React.createElement("div",{style:{marginBottom:10}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"}},"Commercial du projet"),React.createElement("select",{value:editP.assigned_to||c.assigned_to||"",onChange:function(ev){var v=ev.target.value;setEditP(function(q){return Object.assign({},q,{assigned_to:v});});},style:Object.assign({},inp,{maxWidth:320})},React.createElement("option",{value:""},"— Non attribué —"),comms.map(function(m){return React.createElement("option",{key:m.id,value:m.id},m.nom);}))),
              React.createElement("textarea",{rows:3,value:editP.description||"",onChange:function(ev){setEditP(Object.assign({},editP,{description:ev.target.value}));},placeholder:"Description",style:Object.assign({},inp,{marginBottom:10,fontFamily:"inherit"})}),
              React.createElement("div",{style:{display:"flex",gap:8}},React.createElement("button",{onClick:function(){setEditP(null);},style:{padding:"8px 16px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Annuler"),React.createElement("button",{onClick:saveProject,disabled:busy,style:{padding:"8px 18px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},busy?"…":"Enregistrer")))
            :React.createElement("button",{onClick:function(){setEditP(Object.assign({},p,{rdv_at:toLocalInput(p.rdv_at),services:(p.services&&p.services.length)?p.services:(p.service?[p.service]:[])}));},style:{marginTop:10,padding:"7px 16px",borderRadius:9,border:"1px solid "+net.color,background:net.light,color:net.color,fontWeight:600,fontSize:13,cursor:"pointer"}},"Modifier le projet"),
          React.createElement("div",{style:{marginTop:14,paddingTop:12,borderTop:"1px solid #eef1f6"}},React.createElement("div",{style:{fontWeight:700,fontSize:14,marginBottom:8}},"🩺 "+dw("Many")+" de ce projet"),React.createElement(DiagnosticsTab,{settings:props.settings,company:company,author:author,contact:c,net:net,fixed:p,commercial:commName(p),onStatus:autoStatus})),
          null));})),
    tab==="history"&&React.createElement("div",{style:card},
      React.createElement("div",{style:{fontWeight:700,fontSize:15,marginBottom:12}},"Principales interventions sur le dossier"),
      acts===null?"Chargement…":filteredActs.length===0?React.createElement("div",{style:{color:"#9aa4b2",fontSize:13,padding:20,textAlign:"center"}},"Aucune intervention enregistrée."):filteredActs.map(function(a){return React.createElement("div",{key:a.id,style:{display:"flex",gap:12,padding:"10px 0",borderBottom:"1px solid #f3f5f9"}},React.createElement("div",{style:{fontSize:18}},actIcon(a.type)),React.createElement("div",{style:{flex:1,minWidth:0}},React.createElement("div",{style:{fontSize:14,wordBreak:"break-word"}},a.description),React.createElement("div",{style:{fontSize:12,color:"#9aa4b2",marginTop:2}},fmtDT(a.created_at)+(a.author?" · "+a.author:""))));})));
}
/* ---- Photos (Supabase Storage privé) ---- */
var PHOTO_BUCKET="dofelink-photos";
function compressImage(file,maxPx,q){return new Promise(function(res,rej){var img=new Image(),u=URL.createObjectURL(file);img.onload=function(){var r=Math.min(1,maxPx/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*r);c.height=Math.round(img.height*r);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error("Compression impossible"));},"image/jpeg",q);};img.onerror=function(){rej(new Error("Image illisible : "+file.name));};img.src=u;});}
async function storageUpload(path,blob){
  var r=await fetch(SUPABASE_URL+"/storage/v1/object/"+PHOTO_BUCKET+"/"+path,{method:"POST",headers:{"apikey":SUPABASE_ANON,"Authorization":HEADERS.Authorization,"Content-Type":"image/jpeg","x-upsert":"false"},body:blob});
  if(!r.ok){var t=await r.text();throw new Error("Envoi photo refusé ("+r.status+") "+t.slice(0,120));}
}
async function storageRemove(path){await fetch(SUPABASE_URL+"/storage/v1/object/"+PHOTO_BUCKET+"/"+path,{method:"DELETE",headers:{"apikey":SUPABASE_ANON,"Authorization":HEADERS.Authorization}});}
async function signedUrl(path,exp){
  var r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/"+PHOTO_BUCKET+"/"+path,{method:"POST",headers:{"apikey":SUPABASE_ANON,"Authorization":HEADERS.Authorization,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:exp||3600})});
  if(!r.ok)return null;var j=await r.json();return j.signedURL?SUPABASE_URL+"/storage/v1"+j.signedURL:null;
}

function PhotoGallery(props){
  var company=props.company,net=props.net,filt=(props.diagnosticId?("diagnostic_id=eq."+props.diagnosticId):("project_id=eq."+props.projectId+"&diagnostic_id=is.null"))+"&moment=eq."+encodeURIComponent(props.moment||"rdv");
  var [photos,setPhotos]=useState(null),[urls,setUrls]=useState({}),[busy,setBusy]=useState(false),[err,setErr]=useState(""),[big,setBig]=useState(null);
  var fileRef=useRef(null),camRef=useRef(null);
  function load(){return dbSelect("project_photos",filt+"&order=created_at.asc").then(async function(r){setPhotos(r);var m={};await Promise.all(r.map(async function(p){m[p.id]=await signedUrl(p.path);}));setUrls(m);}).catch(function(e){setErr(e.message);setPhotos([]);});}
  useEffect(function(){load();},[props.projectId,props.diagnosticId,props.moment]);
  async function onFiles(e){
    var files=Array.prototype.slice.call(e.target.files||[]);e.target.value="";if(!files.length)return;
    setBusy(true);setErr("");
    try{for(var i=0;i<files.length;i++){
      var blob=await compressImage(files[i],1600,0.8),id=newId("ph"),path=company.id+"/"+(props.projectId||props.contactId)+"/"+id+".jpg";
      await storageUpload(path,blob);
      await dbInsertOne("project_photos",{id:id,company_id:company.id,contact_id:props.contactId,project_id:props.projectId||null,diagnostic_id:props.diagnosticId||null,moment:props.moment||"rdv",path:path,created_by:props.author||""});
    }
    await logActivity(company,props.author,props.contactId,props.projectId,"photo.added",files.length+" photo"+(files.length>1?"s":"")+" ajoutée"+(files.length>1?"s":""),null);
    await load();}catch(x){setErr(x.message);}
    setBusy(false);
  }
  async function del(p){
    if(!window.confirm("Supprimer cette photo ?"))return;
    try{await storageRemove(p.path);await dbDelete("project_photos","id=eq."+p.id);await load();}catch(x){setErr(x.message);}
  }
  async function saveCap(p,v){if(v===(p.caption||""))return;try{await dbUpdate("project_photos","id=eq."+p.id,{caption:v||null});}catch(x){setErr(x.message);}}
  return React.createElement("div",{style:{marginTop:10}},
    React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}},
      React.createElement("b",{style:{fontSize:13.5}},"📷 Photos"+(photos?" ("+photos.length+")":"")),
      React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap"}},
        [["📸 Prendre une photo",camRef],["🖼️ Galerie",fileRef]].map(function(b){return React.createElement("button",{key:b[0],onClick:function(){b[1].current&&b[1].current.click();},disabled:busy,style:{padding:"6px 14px",borderRadius:9,border:"1px solid "+net.color,background:net.light,color:net.color,fontWeight:600,fontSize:12.5,cursor:busy?"wait":"pointer"}},busy?"Envoi…":b[0]);})),
      React.createElement("input",{ref:camRef,type:"file",accept:"image/*",capture:"environment",onChange:onFiles,style:{display:"none"}}),
      React.createElement("input",{ref:fileRef,type:"file",accept:"image/*",multiple:true,onChange:onFiles,style:{display:"none"}})),
    err&&React.createElement("div",{style:{padding:"8px 12px",borderRadius:9,background:"#FDECEC",color:"#9B2C2C",fontSize:12.5,marginBottom:8}},err),
    photos&&photos.length>0&&React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:10}},photos.map(function(p){
      return React.createElement("div",{key:p.id,style:{border:"1px solid #e3e8ef",borderRadius:10,overflow:"hidden",background:"#fff"}},
        React.createElement("div",{onClick:function(){if(urls[p.id])setBig(urls[p.id]);},style:{height:100,background:"#eef1f6 center/cover no-repeat "+(urls[p.id]?"url("+urls[p.id]+")":""),cursor:"zoom-in"}}),
        React.createElement("input",{defaultValue:p.caption||"",placeholder:"Légende…",onBlur:function(e){saveCap(p,e.target.value);},style:{width:"100%",boxSizing:"border-box",border:"none",borderTop:"1px solid #eef1f6",padding:"6px 8px",fontSize:12}}),
        React.createElement("button",{onClick:function(){del(p);},style:{width:"100%",border:"none",borderTop:"1px solid #eef1f6",background:"#fff",color:"#9B2C2C",fontSize:11.5,padding:"4px",cursor:"pointer"}},"Supprimer"));})),
    big&&React.createElement("div",{onClick:function(){setBig(null);},style:{position:"fixed",inset:0,background:"rgba(0,0,0,.8)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",cursor:"zoom-out"}},React.createElement("img",{src:big,style:{maxWidth:"92vw",maxHeight:"92vh",borderRadius:8}})));
}

/* ---- Suivi : rendez-vous + prestations (fiche contact) ---- */
function toLocalInputC(v){if(!v)return "";var d=new Date(v);if(isNaN(d))return "";var z=d.getTimezoneOffset();return new Date(d.getTime()-z*60000).toISOString().slice(0,16);}
function ContactFollow(props){
  var c=props.contact,net=props.net,inp=props.inp,card=props.card;
  var [rdv,setRdv]=useState(toLocalInputC(c.rdv_at)),[notes,setNotes]=useState(c.rdv_notes||""),[svc,setSvc]=useState(Array.isArray(c.services)?c.services:[]),[busy,setBusy]=useState(false);
  async function save(){setBusy(true);var iso=rdv?new Date(rdv).toISOString():null;var changed=iso!==(c.rdv_at?new Date(c.rdv_at).toISOString():null);
    await props.onSaved({rdv_at:iso,rdv_notes:notes||null,services:svc},changed&&iso?"Rendez-vous fixé le "+fmtDT(iso)+(notes?" — "+notes:""):null);setBusy(false);}
  var lab={fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"};
  return React.createElement("div",{style:card},
    React.createElement("b",{style:{fontSize:15,display:"block",marginBottom:12}},"Rendez-vous et prestations"),
    React.createElement("div",{style:{marginBottom:10}},React.createElement("div",{style:lab},"Date et heure du rendez-vous"),React.createElement("input",{type:"datetime-local",value:rdv,onChange:function(e){setRdv(e.target.value);},style:inp})),
    React.createElement("div",{style:{marginBottom:10}},React.createElement("div",{style:lab},"Note sur le rendez-vous"),React.createElement("input",{value:notes,onChange:function(e){setNotes(e.target.value);},style:inp})),
    React.createElement("div",{style:{marginBottom:12}},React.createElement("div",{style:lab},"Prestations concernées"),React.createElement(ServicePicker,{options:servicesOf(props.settings,props.company),value:svc,net:net,onChange:setSvc})),
    React.createElement("button",{onClick:save,disabled:busy,style:{padding:"8px 18px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},busy?"…":"Enregistrer"));
}

/* ---- Diagnostics : technicien / IA séparés ---- */
function diagPreview(d,tpl){
  var ans=d.answers||{},out=[],n=0,sects=[];
  if(tpl)tpl.sections.forEach(function(sec){var c=0;sec.fields.forEach(function(f){var a=ans[sec.id+"."+f[0]]||{};if(hasV(a)&&fieldVisible(sec,f,ans)){c++;n++;var l=f[1];if(l==="Niveau de dégradation général")out.push("Dégradation : "+a.v);if(l==="Priorité d'intervention")out.push("Priorité : "+a.v);}});
    if(c&&!sec.sub&&tpl.accordion&&sec.title)sects.push(sec.title.replace(/^\d+\.\s*/,"").split(/ [—–-] /)[0]);});
  var pre=[];
  if(d.tech_rooms)pre.push("📍 "+String(d.tech_rooms).slice(0,70));
  out.forEach(function(x){pre.push(x);});
  if(sects.length&&!(tpl&&tpl.auto))pre.push("Rubriques : "+sects.slice(0,4).join(", ")+(sects.length>4?" +"+(sects.length-4):""));
  if(d.tech_conclusion)pre.push("« "+String(d.tech_conclusion).replace(/\s+/g," ").slice(0,90)+(String(d.tech_conclusion).length>90?"…":"")+" »");
  pre.push(n+" champ"+(n>1?"s":"")+" renseigné"+(n>1?"s":""));
  return pre;
}
function DiagnosticsTab(props){setDocNet((props.company||{}).network);
  var company=props.company,author=props.author,c=props.contact,net=props.net;
  var [label,setLabel]=useState("");
  var [list,setList]=useState(null),[open,setOpen]=useState(null),[msg,setMsg]=useState(null),[tid,setTid]=useState(""),[kf,setKf]=useState("tous");
  var tpls=templatesFor(company,null,true);
  useEffect(function(){if(!tid&&tpls.length===1)setTid(tpls[0].id);},[company.network]);
  function load(){return dbSelect("diagnostics","contact_id=eq."+c.id+"&order=created_at.desc").then(function(r){setList(r);if(props.onListChange)props.onListChange();}).catch(function(e){setMsg(e.message);setList([]);});}
  useEffect(function(){load();},[c.id]);
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:18,marginBottom:12};
  async function create(){
    if(!label.trim()){setMsg("Renseignez l'intitulé (obligatoire) avant de créer "+(DOC_F?"le diagnostic travaux":"le diagnostic")+".");return;}
    if(!tid){setMsg("Choisissez le modèle de "+dw("one")+".");return;}
    var row={id:newId("dg"),company_id:company.id,contact_id:c.id,project_id:null,template_id:tid,label:label.trim(),kind:"humain",answers:{},status:"brouillon",tech_author:author||"",created_by:author||""};
    try{await dbInsertOne("diagnostics",row);await logActivity(company,author,c.id,null,"diagnostic.created",dw("One")+" "+dw("cree"),null);if(props.onStatus)await props.onStatus("diag_en_cours",dw("one")+" créé");await load();setOpen(row.id);setMsg(null);setLabel("");}catch(e){setMsg(e.message);}
  }
  if(list===null)return React.createElement("div",{style:{padding:30,textAlign:"center",color:"#6b7684"}},"Chargement…");
  var nIa=list.filter(function(d){return d.kind==="ia";}).length,shown=list.filter(function(d){return kf==="tous"||(kf==="ia"?d.kind==="ia":d.kind!=="ia");});
  return React.createElement("div",null,
    msg&&React.createElement("div",{style:{padding:"9px 12px",borderRadius:10,background:"#FDECEC",color:"#9B2C2C",fontSize:13,marginBottom:10}},msg),
    React.createElement("div",{style:Object.assign({},card,{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"})},
      React.createElement("input",{value:label,onChange:function(e){setLabel(e.target.value);},placeholder:(DOC_F?"Intitulé obligatoire (ex : toiture maison, façade nord)":"Problème diagnostiqué (ex : remontées capillaires, salon)"),style:{padding:"9px 12px",borderRadius:10,border:"1px solid #d9e0ea",flex:"1 1 260px"}}),
      tpls.length>1&&React.createElement("select",{value:tid,onChange:function(e){setTid(e.target.value);},style:{padding:"9px 12px",borderRadius:10,border:"1px solid #d9e0ea",flex:"1 1 220px"}},React.createElement("option",{value:""},"Modèle de "+dw("one")+"…"),tpls.map(function(t){return React.createElement("option",{key:t.id,value:t.id},t.title);})),
      React.createElement("button",{onClick:create,style:{padding:"10px 18px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},"+ "+dw("nouveau"))),
    nIa>0&&React.createElement("div",{style:{display:"flex",gap:6,marginBottom:10}},[["tous","Tous ("+list.length+")"],["humain","🧑‍🔧 Technicien ("+(list.length-nIa)+")"],["ia","🤖 IA ("+nIa+")"]].map(function(v){var on=kf===v[0];return React.createElement("button",{key:v[0],onClick:function(){setKf(v[0]);},style:{padding:"5px 13px",borderRadius:999,border:"1px solid "+(on?net.color:"#e3e8ef"),background:on?net.light:"#fff",color:on?net.color:"#4a5565",fontSize:12.5,fontWeight:on?700:500,cursor:"pointer"}},v[1]);})),
    list.length===0&&React.createElement("div",{style:{color:"#9aa4b2",textAlign:"center",padding:20,fontSize:13}},(DOC_F?"Aucun diagnostic travaux pour ce contact.":"Aucun diagnostic pour ce contact.")),
    shown.map(function(d){var pr=null;return React.createElement(DiagnosticCard,{key:d.id,onStatus:props.onStatus,commercial:props.commercial,settings:props.settings,diag:d,project:pr,company:company,author:author,contact:c,net:net,open:open===d.id,onToggle:function(){setOpen(open===d.id?null:d.id);},onSaved:load});}));
}
function DiagnosticCard(props){setDocNet((props.company||{}).network);
  var d=props.diag,net=props.net,company=props.company,author=props.author,locked=false;
  var [f,setF]=useState(Object.assign({},d,{answers:d.answers||{}})),[busy,setBusy]=useState(false),[m,setM]=useState(null);
  var tpl=DIAG_TEMPLATES.find(function(t){return t.id===d.template_id;});
  var [mail,setMail]=useState(null),[sending,setSending]=useState(false);
  async function sendMail(){
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((mail.to||"").trim())){setM("Erreur : adresse e-mail invalide.");return;}
    setSending(true);setM(null);
    try{var dd=Object.assign({},d,{answers:f.answers,tech_observations:f.tech_observations,tech_rooms:eff("tech_rooms"),tech_causes:eff("tech_causes"),tech_conclusion:f.tech_conclusion,tech_works:eff("tech_works"),commercial_name:props.commercial||""});
      var html=await buildDiagnosticHtml(dd,tpl,props.project,props.contact,company,net,3600,props.settings,true);
      var pdf=await htmlToPdfBase64(html);
      if(!pdf||pdf.length>4200000)throw new Error("Rapport trop volumineux pour l'envoi par e-mail ("+Math.round((pdf||"").length*0.75/1048576*10)/10+" Mo). Réduisez le nombre de photos ou utilisez Imprimer PDF.");
      await apiPost("/api/send-diagnostic",{to:mail.to.trim(),toName:contactName(props.contact),subject:mail.subject,message:mail.message,pdfBase64:pdf,pdfName:(DOC_F?"Diagnostic-travaux-":"Rapport-diagnostic-")+((d.label||"diagnostic").replace(/[^A-Za-z0-9]+/g,"-").slice(0,40))+".pdf",companyId:company.id,companyName:company.name,diagnosticId:d.id});
      await logActivity(company,author,d.contact_id,d.project_id,"diagnostic.emailed",dw("rapport")+" envoyé"+(DOC_F?"e":"")+" à "+mail.to.trim(),null);
      try{await dbUpdate("diagnostics","id=eq."+d.id,{sent_at:new Date().toISOString()});}catch(e2){}var dest=mail.to.trim();if(props.onStatus)await props.onStatus("diag_envoye","rapport envoyé");setMail(null);setM("Rapport envoyé à "+dest+".");}
    catch(e){setM("Erreur : "+e.message);}
    setSending(false);
  }
  var [view,setView]=useState(d.status==="valide"?"synth":"form");
  useEffect(function(){setView(d.status==="valide"?"synth":"form");},[d.status]);
  function setAns(k,v){var a=Object.assign({},f.answers);a[k]=v;setF(Object.assign({},f,{answers:a}));}
  var mailPanel=React.createElement(React.Fragment,null,mail&&React.createElement("div",{style:{border:"1px solid "+net.color,borderRadius:12,padding:14,marginBottom:12,background:"#fff"}},
        React.createElement("div",{style:{fontWeight:700,fontSize:13.5,marginBottom:8}},"Envoyer le rapport au client"),
        React.createElement("input",{value:mail.to,placeholder:"E-mail du client",onChange:function(e){setMail(Object.assign({},mail,{to:e.target.value}));},style:{width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,marginBottom:8}}),
        React.createElement("input",{value:mail.subject,onChange:function(e){setMail(Object.assign({},mail,{subject:e.target.value}));},style:{width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,marginBottom:8}}),
        React.createElement("textarea",{rows:6,value:mail.message,onChange:function(e){setMail(Object.assign({},mail,{message:e.target.value}));},style:{width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,fontFamily:"inherit",marginBottom:8}}),
        React.createElement("div",{style:{fontSize:11.5,color:"#6b7684",marginBottom:8}},"Le rapport complet (photos comprises) sera joint à l'e-mail au format PDF."),
        React.createElement("div",{style:{display:"flex",gap:8}},React.createElement("button",{onClick:function(){setMail(null);},style:{padding:"8px 14px",borderRadius:9,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Annuler"),React.createElement("button",{onClick:sendMail,disabled:sending,style:{padding:"8px 18px",borderRadius:9,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:sending?"wait":"pointer"}},sending?"Envoi…":"Envoyer"))),m&&React.createElement("div",{style:{fontSize:13,marginBottom:8,color:m.indexOf("Erreur")===0?"#9B2C2C":"#1E6B35"}},m));
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:18,marginBottom:12};
  var ta={width:"100%",boxSizing:"border-box",padding:"9px 11px",borderRadius:10,border:"1px solid #d9e0ea",fontSize:13.5,fontFamily:"inherit",resize:"vertical",background:locked?"#f5f7fa":"#fff"};
  function set(k,v){var n=Object.assign({},f);n[k]=v;setF(n);}
  var AV=tpl&&tpl.auto?autoVals(tpl,f.answers):{};
  function eff(k){return f[k]==null?(AV[k]||null):f[k];}
  var TF=tpl&&tpl.auto?[["tech_rooms","Zones concernées (récupérées automatiquement)",1],["tech_causes","Causes identifiées ou suspectées (modifiable)",4],["tech_conclusion","Conclusion du technicien",4],["tech_works","Préconisations / travaux (récupérées des rubriques 4 à 8, modifiables)",5]]:[["tech_observations","Observations générales",3],["tech_rooms","Pièces / zones concernées",1],["tech_causes","Causes identifiées (confirmées par le technicien)",3],["tech_conclusion","Conclusion du technicien",3],["tech_works","Préconisations / travaux",3]];
  async function save(extra,act){
    setBusy(true);setM(null);
    var patch={tech_observations:f.tech_observations||null,tech_rooms:eff("tech_rooms")||null,tech_causes:eff("tech_causes")||null,tech_conclusion:f.tech_conclusion||null,tech_works:eff("tech_works")||null,tech_humidity_pct:f.tech_humidity_pct===""||f.tech_humidity_pct==null?null:Number(f.tech_humidity_pct),answers:f.answers,label:(f.label||"").trim()||d.label||null,tech_author:d.tech_author||author,updated_at:new Date().toISOString()};
    Object.assign(patch,extra||{});
    try{await dbUpdate("diagnostics","id=eq."+d.id,patch);await logActivity(company,author,d.contact_id,d.project_id,"diagnostic.updated",act||dw("One")+" "+dw("enr"),null);setM("Enregistré.");if(props.onStatus&&extra&&extra.status==="valide")await props.onStatus("diag_valide",dw("one")+" "+dw("valide"));if(props.onStatus&&extra&&extra.status==="brouillon")await props.onStatus("diag_en_cours",dw("one")+" rouvert");await props.onSaved();}catch(e){setM("Erreur : "+e.message);}
    setBusy(false);
  }
  async function del(){
    if(!window.confirm("Supprimer "+dw("ce")+" et ses photos ? Action irréversible."))return;
    setBusy(true);
    try{var ph=await dbSelect("project_photos","diagnostic_id=eq."+d.id);for(var i=0;i<ph.length;i++){await storageRemove(ph[i].path);}
      await dbDelete("project_photos","diagnostic_id=eq."+d.id);await dbDelete("diagnostics","id=eq."+d.id);
      await logActivity(company,author,d.contact_id,d.project_id,"diagnostic.deleted",dw("One")+" "+dw("supprime")+" : "+(d.label||"sans intitulé"),null);await props.onSaved();}
    catch(e){setM("Erreur : "+e.message);setBusy(false);}
  }
  var aiTxt={aucune:"Aucune suggestion",suggeree:"Suggestion à valider",acceptee:"Retenue par le technicien",rejetee:"Écartée"}[d.ai_status||"aucune"];
  var isIA=d.kind==="ia",validated=d.status==="valide",pre=diagPreview(Object.assign({},d,{answers:f.answers,tech_rooms:eff("tech_rooms")}),tpl);
  return React.createElement("div",{style:Object.assign({},card,{borderLeft:"4px solid "+(isIA?"#7C5CE0":net.color)})},
    React.createElement("div",{onClick:props.onToggle,style:{display:"flex",justifyContent:"space-between",gap:10,cursor:"pointer",flexWrap:"wrap"}},
      React.createElement("div",{style:{flex:"1 1 320px",minWidth:0}},
        React.createElement("div",{style:{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",marginBottom:4}},
          React.createElement("span",{style:{fontSize:11.5,fontWeight:700,padding:"2px 10px",borderRadius:999,background:isIA?"#EEE9FD":net.light,color:isIA?"#5B3FC4":net.color}},isIA?"🤖 Diagnostic IA":"🧑‍🔧 "+(tpl?tpl.title:(DOC_F?"Feuille de chantier":"Diagnostic"))),
          null),
        React.createElement("div",{style:{fontWeight:700,fontSize:15}},d.label||(tpl?tpl.title:dw("One"))),
        React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},"Créé le "+fmtDT(d.created_at)+(props.commercial?" · Commercial : "+props.commercial:(d.tech_author?" · "+d.tech_author:""))),
        !props.open&&React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}},pre.map(function(t,i){return React.createElement("span",{key:i,style:{fontSize:12,padding:"3px 10px",borderRadius:8,background:"#f3f6fa",color:"#4a5565",maxWidth:"100%"}},t);}))),
      React.createElement("span",{style:{alignSelf:"flex-start",fontSize:12,fontWeight:600,padding:"3px 12px",borderRadius:999,background:validated?"#E3F6E8":"#FAEEDA",color:validated?"#1E6B35":"#9A5B10"}},validated?"✔ Validé":"Brouillon")),
    props.open&&React.createElement("div",{style:{display:"flex",gap:6,marginTop:12}},[["form","✏️ Formulaire"],["synth","📄 Synthèse"]].map(function(v){var on=view===v[0];return React.createElement("button",{key:v[0],onClick:function(){setView(v[0]);},style:{padding:"6px 14px",borderRadius:999,border:"1px solid "+(on?net.color:"#e3e8ef"),background:on?net.light:"#fff",color:on?net.color:"#4a5565",fontWeight:on?700:500,fontSize:12.5,cursor:"pointer"}},v[1]);}),React.createElement("button",{onClick:function(){printDiagnostic(Object.assign({},d,{answers:f.answers,tech_observations:f.tech_observations,tech_rooms:eff("tech_rooms"),tech_causes:eff("tech_causes"),tech_conclusion:f.tech_conclusion,tech_works:eff("tech_works"),commercial_name:props.commercial||""}),tpl,props.project,props.contact,company,net,props.settings);},style:{marginLeft:"auto",padding:"6px 14px",borderRadius:9,border:"none",background:net.color,color:"#fff",fontWeight:600,fontSize:12.5,cursor:"pointer"}},"🖨️ Imprimer PDF"),
      React.createElement("button",{onClick:function(){var cn=((props.contact.civility||"")+" "+contactName(props.contact)).trim();var civ=((props.contact.civility||"")+" "+(props.contact.last_name||"")).trim(),pname=props.project?props.project.title:"",ville=props.contact.city||(props.project&&props.project.site_address)||"",brand=(NETWORKS[company.network]||{}).label==="MurHumide"?"Mur Humide":((NETWORKS[company.network]||{}).label||company.name);
        setMail({to:props.contact.email||"",subject:(DOC_F?"Votre diagnostic travaux":"Votre rapport de diagnostic")+(pname?" - "+pname:"")+" - "+brand,message:"Bonjour"+(civ?" "+civ:"")+",\n\nÀ la suite de notre intervention, nous avons le plaisir de vous transmettre "+(DOC_F?"le diagnostic travaux établi":"le rapport de diagnostic réalisé")+" dans le cadre de votre projet"+(pname?" « "+pname+" »":"")+(props.contact.city?" à "+props.contact.city:"")+".\n\nCe document présente le compte rendu de la visite effectuée par notre technicien, son analyse ainsi que "+(DOC_F?"ses préconisations":"les conclusions de son diagnostic")+".\n\nNous restons à votre entière disposition pour répondre à vos questions, vous apporter toute précision complémentaire et vous accompagner dans les prochaines étapes de votre projet.\n\nNous vous remercions pour votre confiance.\n\nBien cordialement,\n"+company.name});setM(null);},style:{padding:"6px 14px",borderRadius:9,border:"1px solid "+net.color,background:"#fff",color:net.color,fontWeight:600,fontSize:12.5,cursor:"pointer"}},"✉️ Envoyer")),
    props.open&&view==="synth"&&React.createElement("div",{style:{marginTop:12}},mailPanel,React.createElement(DiagSynthesis,{key:d.updated_at,diag:Object.assign({},d,{answers:f.answers}),tpl:tpl,project:props.project,net:net,company:company})),
    props.open&&view==="form"&&React.createElement("div",{style:{marginTop:14}},
      React.createElement("div",{style:{border:"1px solid "+net.color,borderRadius:12,padding:14,marginBottom:14}},
        React.createElement("div",{style:{fontWeight:700,color:net.color,marginBottom:10,fontSize:13.5}},"🧑‍🔧 Partie technicien (saisie humaine)"),
        React.createElement("div",{style:{marginBottom:12}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase",letterSpacing:.3}},"Intitulé"+(d.sent_at?" (verrouillé : déjà envoyé)":"")),React.createElement("input",{value:f.label||"",disabled:!!d.sent_at,onChange:function(e){set("label",e.target.value);},placeholder:tpl?tpl.title:"",style:{width:"100%",boxSizing:"border-box",padding:"9px 11px",borderRadius:10,border:"1px solid #d9e0ea",fontSize:13.5,fontFamily:"inherit",background:d.sent_at?"#f5f7fa":"#fff"}})),
        React.createElement("div",{style:{fontSize:12,color:"#6b7684",background:"#f8fafc",borderRadius:8,padding:"8px 10px",marginBottom:12}},"Une observation visuelle n'est pas une mesure ni une cause confirmée : utilisez « Non vérifié » tant que ce n'est pas contrôlé."),
        tpl&&(function(){var acc=!!tpl.accordion,groups=[];tpl.sections.forEach(function(sec){if(acc&&(tpl.synthSecs||["l"]).indexOf(sec.id)>=0)return;if(sec.sub&&groups.length)groups[groups.length-1].subs.push(sec);else groups.push({main:sec,subs:[]});});
          function part(sec,sub){var ttl=sub?sec.title:(tpl.accordion?sec.inner:sec.title);return React.createElement("div",{key:sec.id,style:sub?(sec.plain?{marginTop:14,paddingTop:10,borderTop:"1px solid #eef1f6"}:{background:"#EAF3FF",borderRadius:10,padding:"10px 12px",marginTop:12}):{}},
            ttl&&React.createElement("div",{style:{fontWeight:700,fontSize:sub?13:13.5,marginBottom:4,color:sub&&!sec.plain?"#185FA5":"inherit"}},ttl),
            React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",columnGap:24}},sec.fields.filter(function(fl){return fieldVisible(sec,fl,f.answers);}).map(function(fl){return React.createElement("div",{key:fl[0],style:fOpt(fl).ml?{gridColumn:"1 / -1"}:{}},React.createElement(DiagField,{field:fl,locked:locked,value:f.answers[sec.id+"."+fl[0]],onChange:function(v){setAns(sec.id+"."+fl[0],v);}}));})),
            !sec.nophoto&&React.createElement(PhotoGallery,{company:company,net:net,author:author,contactId:d.contact_id,projectId:d.project_id,diagnosticId:d.id,moment:"diag:"+sec.id}));}
          return groups.map(function(g){
            if(acc){var cnt=0;[g.main].concat(g.subs).forEach(function(sc){sc.fields.forEach(function(fl){var a=f.answers[sc.id+"."+fl[0]]||{};if(hasV(a)&&fieldVisible(sc,fl,f.answers))cnt++;});});
              return React.createElement(AccBox,{key:g.main.id,title:g.main.title,count:cnt},part(g.main,false),g.subs.map(function(x){return part(x,true);}));}
            return React.createElement("div",{key:g.main.id,style:{border:"1px solid #e3e8ef",borderRadius:12,padding:"12px 14px",marginBottom:12}},part(g.main,false),g.subs.map(function(x){return part(x,true);}));});})(),
        React.createElement(SynthWrap,{acc:!!(tpl&&tpl.accordion),tpl:tpl,locked:locked,answers:f.answers,setAns:setAns,onRecalc:function(){setF(Object.assign({},f,{tech_rooms:null,tech_causes:null,tech_works:null}));}},
        TF.map(function(t){return React.createElement("div",{key:t[0],style:{marginBottom:10}},React.createElement("div",{style:{fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.3,marginBottom:3}},t[1]),React.createElement("textarea",{rows:t[2],disabled:locked,value:f[t[0]]!=null?f[t[0]]:(AV[t[0]]||""),onChange:function(e){set(t[0],e.target.value);},style:ta}));}),
        null,
        React.createElement(PhotoGallery,{company:company,net:net,author:author,contactId:d.contact_id,projectId:d.project_id,diagnosticId:d.id,moment:"diag:general"}))),
      mailPanel,
      React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},
        React.createElement("button",{onClick:function(){save({status:"brouillon",validated_by:null,validated_at:null},dw("One")+" enregistré en brouillon");},disabled:busy,style:{padding:"10px 18px",borderRadius:10,border:"1px solid "+net.color,background:d.status!=="valide"?net.light:"#fff",color:net.color,fontWeight:600,cursor:"pointer"}},"Enregistrer en brouillon"),
        React.createElement("button",{onClick:function(){save({status:"valide",validated_by:author,validated_at:new Date().toISOString()},dw("One")+" "+dw("valide"));},disabled:busy,style:{padding:"10px 18px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},"✔ Valider le diagnostic"),
        React.createElement("button",{onClick:del,disabled:busy,style:{padding:"10px 16px",borderRadius:10,border:"1px solid #e9c4c4",background:"#fff",color:"#9B2C2C",fontWeight:600,cursor:"pointer",marginLeft:"auto"}},"🗑️ Supprimer")),
      React.createElement("div",{style:{border:"1px dashed #9aa4b2",borderRadius:12,padding:14,marginTop:22,marginBottom:14,background:"#fafbfd"}},
        React.createElement("div",{style:{fontWeight:700,color:"#5B50C9",marginBottom:6,fontSize:13.5}},"🤖 Suggestion IA (distincte, jamais incluse sans validation)"),
        React.createElement("div",{style:{fontSize:12.5,color:"#6b7684",marginBottom:8}},"Statut : "+aiTxt),
        d.ai_suggestion?React.createElement("div",{style:{fontSize:13.5,padding:"10px 12px",background:"#fff",borderRadius:10,border:"1px solid #e3e8ef",whiteSpace:"pre-wrap"}},d.ai_suggestion):React.createElement("div",{style:{fontSize:12.5,color:"#9aa4b2"}},"La génération automatique sera branchée à l'étape suivante. Cette zone restera toujours séparée de l'avis du technicien."),
        d.ai_suggestion&&!locked&&React.createElement("div",{style:{display:"flex",gap:8,marginTop:8}},
          React.createElement("button",{onClick:function(){save({ai_status:"acceptee"},"Suggestion IA retenue");},style:{padding:"6px 14px",borderRadius:9,border:"none",background:"#2f7d3a",color:"#fff",cursor:"pointer",fontSize:12.5}},"Retenir"),
          React.createElement("button",{onClick:function(){save({ai_status:"rejetee"},"Suggestion IA écartée");},style:{padding:"6px 14px",borderRadius:9,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer",fontSize:12.5}},"Écarter")))));
}

var DEFAULT_COMPANY_INFO={"13ATM":{"name":"SARL 13 ATM","address":"43 chemin de la Sarrière, La Cadenière, bât l'ATRIUM, 13590 MEYREUIL","phone":"04 42 51 76 65","email":"13atm@atriome.fr","siret":"478 541 907 00018","vat":"FR 28478541907","website":"www.atriome.fr"},"14ATM":{"name":"SARL 14 ATM","address":"110 route d'Ouilly le Vicomte, lieudit la Pommeraye, 14100 SAINT DESIR","phone":"02 31 63 06 88","email":"14atm@atriome.fr","siret":"831 372 271 0013","vat":"FR 57831372271","website":"www.atriome.fr"},"35ATM":{"name":"SARL 35 ATM","address":"La Verdais, 35590 L’HERMITAGE","phone":"02 23 41 37 35","email":"35atm@atriome.fr","siret":"440 026 904 00043","vat":"FR 61440026904","website":"www.atriome.fr"},"52ATM":{"name":"SARL 52 ATM","address":"123 avenue Alsace Lorraine, 52100 SAINT-DIZIER","phone":"03 25 56 10 27","email":"52atm@atriome.fr","siret":"433 582 178 00011","vat":"FR 20433582178","website":"www.atriome.fr"},"56ATM":{"name":"SARL 56 ATM","address":"27 rue de Kerhoas, ZA Kerhoas, 56260 LARMOR-PLAGE","phone":"02 97 88 26 11","email":"56atm@atriome.fr","siret":"483 886 859 00014","vat":"FR 08483886859","website":"www.atriome.fr"},"60ATM":{"name":"SARL 60 ATM","address":"8 rue Marcel Dassault, 60700 FLEURINES","phone":"03 44 63 46 48","email":"60atm@atriome.fr","siret":"439 687 831 00032","vat":"FR 81439687831","website":"www.atriome.fr"},"69ATM":{"name":"SARL 69 ATM","address":"297 rue de l'avenir, ZI Les Vernailles, 69830 SAINT-GEORGES-DE-RENEINS","phone":"04 74 67 00 41","email":"69atm@atriome.fr","siret":"502 937 246 00010","vat":"FR 30502937246","website":"www.atriome.fr"},"78ATM":{"name":"SARL 78 ATM","address":"1 rue Ivan Pavlov, 78190 TRAPPES","phone":"01 34 81 27 78","email":"78atm@atriome.fr","siret":"438 436 578 00027","vat":"FR 28438436578","website":"www.atriome.fr"},"83ATM":{"name":"SARL 83 ATM","address":"1960 route nationale 8, Quartier Quiez, 83190 OLLIOULES","phone":"04 94 09 02 43","email":"83atm@atriome.fr","siret":"384 440 970 00109","vat":"FR 03384440970","website":"www.atriome.fr"},"84ATM":{"name":"SARL 84 ATM","address":"240 chemin du Panisset, ZI de Fontvert, 84130 LE PONTET","phone":"04 90 03 13 37","email":"84atm@atriome.fr","siret":"448 486 985 00014","vat":"FR 60448486985","website":"www.atriome.fr"},"94ATM":{"name":"SARL 94 ATM","address":"333 avenue Marguerite Perey, Innovespace Senart Bat A, ZAC du Levant, 77127 LIEUSAINT","phone":"01 43 53 38 07","email":"94atm@atriome.fr","siret":"419 828 561 00045","vat":"FR 59419828561","website":"www.atriome.fr"},"95ATM":{"name":"SAS 95 AT.MR","address":"16 rue Ampère, 95300 PONTOISE","phone":"01 30 73 45 50","email":"sebastien.d@atriome.fr","siret":"982 587 834 00010","vat":"FR 56982587834","website":"www.atriome.fr"},"BFC":{"name":"SAS ATM BFC","address":"4 rue de la Plucharde, 21110 BRETENIERE","phone":"06 63 33 75 24","email":"atm-bfc@atriome.fr","siret":"108 149 444 00029","vat":"FR 28108149444","website":"www.atriome.fr"},"30MH":{"name":"SAS 30 MH","address":"290 chemin de Saint-Dionisy, bât A, 30980 LANGLADE","phone":"04 22 91 23 68","email":"30mh@murhumide.fr","siret":"985 223 882 00012","vat":"FR 81985223882","website":"www.murhumide.fr"},"56MH":{"name":"SAS 56 MH","address":"27 rue de Kerhoas, ZA Kerhoas, 56260 LARMOR-PLAGE","phone":"02 97 24 54 77","email":"sas56mh@gmail.com","siret":"898 642 426 00016","vat":"FR 82898642426","website":"www.murhumide.fr"},"59MH":{"name":"SAS 59 MH","address":"12 rue Courtois, 59000 LILLE","phone":"03 20 06 55 11","email":"hdf@murhumide.fr","siret":"901 390 369 00014","vat":"FR 75901390369","website":"www.murhumide.fr"},"76MH":{"name":"SAS 76 MH","address":"6 rue du Bon Marais, 76530 GRAND-COURONNE","phone":"02 35 58 90 89","email":"normandie@murhumide.fr","siret":"908 513 419 00022","vat":"FR 28908513419","website":"www.murhumide.fr"},"83MH":{"name":"SAS 83 MH","address":"Za les Esparus, 83690 VILLECROZE","phone":"04 94 68 55 85","email":"jmpochiero83@murhumide.fr","siret":"977 893 338 00029","vat":"FR 95977893338","website":"www.murhumide.fr"},"91MH":{"name":"SAS 91 MH","address":"1 chemin du chêne rond, 91570 BIEVRES","phone":"01 60 10 49 04","email":"abder.limam@murhumide.fr","siret":"877 977 561 00019","vat":"FR 30877977561","website":"www.murhumide.fr"}};
function companyInfoKey(company){var nm=String(company.name||"");if(/bfc/i.test(nm))return "BFC";var m=nm.match(/\d+/);if(!m)return "";return m[0]+(company.network==="humidite"?"MH":"ATM");}
function mergedInfo(settings,company){var base=DEFAULT_COMPANY_INFO[companyInfoKey(company)]||{},o=Object.assign({},base),st=(settings&&settings.info)||{};Object.keys(st).forEach(function(k){if(st[k]!==""&&st[k]!=null)o[k]=st[k];});return o;}
/* ---- Vocabulaire : Mur Humide = Diagnostic / Atriome = Diagnostic travaux ---- */
var DOC_F=false;
function setDocNet(n){DOC_F=(n==="renovation");}
function dw(k){var F=DOC_F;var m={One:F?"Diagnostic travaux":"Diagnostic",one:F?"diagnostic travaux":"diagnostic",Many:"Diagnostics",many:"diagnostics",ce:F?"ce diagnostic travaux":"ce diagnostic",nouveau:"Nouveau diagnostic",valide:F?"validé":"validé",rouvert:F?"rouvert":"rouvert",supprime:F?"supprimé":"supprimé",enr:F?"enregistré":"enregistré",cree:F?"créé":"créé",rapport:F?"Diagnostic travaux":"Rapport de diagnostic"};return m[k];}

/* ---- Prestations & libellés personnalisables ---- */
var STAGE_LABELS={};
function setStageLabels(o){STAGE_LABELS=o||{};}
var DEFAULT_SERVICES={
  humidite:["Traitement des remontées capillaires","Traitement du salpêtre","Traitement des infiltrations","Étanchéité des murs enterrés","Drainage périphérique","Système de ventilation / VMC / VMI","Traitement des moisissures","Étanchéité toit-terrasse","Assèchement des murs intérieurs","Imperméabilisation des murs","Traitement fongicide","Hydrofuge de façade","Rejointoiement de brique"],
  renovation:["Isolation des combles","Isolation des murs","Rénovation de toiture","Ravalement de façade","Menuiseries","Plomberie / chauffage","Rénovation intérieure"]
};
function servicesOf(settings,company){
  var def=DEFAULT_SERVICES[company.network]||[];
  if(!(settings&&settings.services&&settings.services.length))return def;
  var l=settings.services.map(function(x){return x==="Ventilation / VMC"?"Système de ventilation / VMC / VMI":x;});
  if(company.network==="humidite"&&l.indexOf("Hydrofuge de façade")<0&&l.indexOf("Étanchéité toit-terrasse")<0){["Étanchéité toit-terrasse","Assèchement des murs intérieurs","Imperméabilisation des murs","Traitement fongicide","Hydrofuge de façade","Rejointoiement de brique"].forEach(function(x){if(l.indexOf(x)<0)l.push(x);});}
  return l;}
function servicesToValue(sel,otherOn,otherTxt){var r=sel.slice();if(otherOn&&otherTxt.trim())r.push(otherTxt.trim());return r;}

function ServicePicker(props){
  var opts=props.options,val=props.value||[],net=props.net;
  var [open,setOpen]=useState(false);
  var sel=val.filter(function(v){return opts.indexOf(v)>=0;}),others=val.filter(function(v){return opts.indexOf(v)<0;});
  var [otherOn,setOtherOn]=useState(others.length>0),[otherTxt,setOtherTxt]=useState(others.join("; "));
  function emit(s,on,t){props.onChange(servicesToValue(s,on,t));}
  function toggle(o){var s=sel.indexOf(o)>=0?sel.filter(function(x){return x!==o;}):sel.concat([o]);emit(s,otherOn,otherTxt);}
  var summary=val.length?val.join(", "):"Sélectionner les prestations…";
  return React.createElement("div",{style:{position:"relative"}},
    React.createElement("div",{onClick:function(){setOpen(!open);},style:{padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,cursor:"pointer",background:"#fff",display:"flex",justifyContent:"space-between",gap:8,color:val.length?"#1a2433":"#9aa4b2"}},React.createElement("span",{style:{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}},summary),React.createElement("span",null,open?"▲":"▼")),
    open&&React.createElement("div",{style:{marginTop:4,border:"1px solid #d9e0ea",borderRadius:10,background:"#fff",padding:8,boxShadow:"0 6px 18px rgba(20,40,80,.12)",maxHeight:300,overflowY:"auto"}},
      opts.map(function(o){return React.createElement("label",{key:o,style:{display:"flex",gap:8,alignItems:"center",padding:"7px 6px",fontSize:13.5,cursor:"pointer"}},React.createElement("input",{type:"checkbox",checked:sel.indexOf(o)>=0,onChange:function(){toggle(o);}}),o);}),
      React.createElement("label",{style:{display:"flex",gap:8,alignItems:"center",padding:"7px 6px",fontSize:13.5,cursor:"pointer",borderTop:"1px solid #eef1f6"}},React.createElement("input",{type:"checkbox",checked:otherOn,onChange:function(){var n=!otherOn;setOtherOn(n);emit(sel,n,otherTxt);}}),"Autre (à préciser)"),
      otherOn&&React.createElement("input",{value:otherTxt,placeholder:"Précisez la prestation…",onChange:function(e){setOtherTxt(e.target.value);emit(sel,true,e.target.value);},style:{width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,marginTop:4}}),
      React.createElement("div",{style:{textAlign:"right",marginTop:6}},React.createElement("button",{onClick:function(){setOpen(false);},style:{padding:"5px 14px",borderRadius:8,border:"none",background:net.color,color:"#fff",cursor:"pointer",fontSize:12.5}},"OK"))));
}

function stageBar(stage,net){
  var idx=PROJECT_STAGES.findIndex(function(s){return s[0]===stage;}),refused=stage==="refuse";
  var main=PROJECT_STAGES.filter(function(s){return s[0]!=="refuse";});
  return React.createElement("div",null,
    React.createElement("div",{style:{display:"flex",gap:3,marginBottom:5}},main.map(function(s,i){var done=!refused&&i<=idx;return React.createElement("div",{key:s[0],style:{flex:1,height:7,borderRadius:4,background:done?(stage==="accepte"?"#2f7d3a":net.color):"#e3e8ef"}});})),
    React.createElement("div",{style:{fontSize:12.5,fontWeight:600,color:refused?"#9B2C2C":stage==="accepte"?"#1E6B35":net.color}},stageLabel(stage)+(refused?"":" · étape "+(idx+1)+"/"+main.length)));
}
function clientStatus(projects){
  if(!projects||!projects.length)return null;
  return projects[0].stage;
}

function SettingsPanel(props){
  var company=props.company,net=props.net,st=props.settings||{};
  var [services,setServices]=useState(servicesOf(st,company).join("\n"));
  var [labels,setLabels]=useState(Object.assign({},st.stage_labels||{})),[busy,setBusy]=useState(false),[m,setM]=useState(null);
  var [info,setInfo]=useState(Object.assign({name:"",address:"",phone:"",email:"",siret:"",vat:"",website:"",relance_days:"7"},mergedInfo(st,company))),[logo,setLogo]=useState(st.logo||"");
  function onLogo(e){var f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;var im=new Image(),u=URL.createObjectURL(f);im.onload=function(){var r=Math.min(1,420/im.width,160/im.height),c=document.createElement("canvas");c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);var x=c.getContext("2d");x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);var d=c.toDataURL("image/png");if(d.length>180000){x.globalCompositeOperation="destination-over";x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);d=c.toDataURL("image/jpeg",0.85);}setLogo(d);};im.onerror=function(){setM({ok:false,x:"Image illisible."});};im.src=u;}
  var inp={padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,width:"100%",boxSizing:"border-box"};
  async function save(){
    setBusy(true);setM(null);
    var row={company_id:company.id,services:services.split("\n").map(function(x){return x.trim();}).filter(Boolean),stage_labels:labels,info:info,logo:logo||null,updated_at:new Date().toISOString()};
    try{await dbUpsert("company_settings",row,"company_id");props.onSaved(row);setM({ok:true,x:"Réglages enregistrés."});}catch(e){setM({ok:false,x:"Erreur : "+e.message});}
    setBusy(false);
  }
  return React.createElement("div",{style:{background:"#fff",borderRadius:16,border:"1px solid "+net.color,padding:18,marginBottom:16}},
    React.createElement("div",{style:{display:"flex",justifyContent:"space-between",marginBottom:12}},React.createElement("b",{style:{fontSize:15}},"⚙️ Personnaliser mon fonctionnement"),React.createElement("button",{onClick:props.onClose,style:{border:"none",background:"transparent",cursor:"pointer",fontSize:16}},"✕")),
    React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:18}},
      React.createElement("div",null,React.createElement("div",{style:{fontWeight:600,fontSize:13.5,marginBottom:6}},"Prestations proposées (une par ligne)"),React.createElement("textarea",{rows:10,value:services,onChange:function(e){setServices(e.target.value);},style:Object.assign({},inp,{fontFamily:"inherit"})})),
      React.createElement("div",null,React.createElement("div",{style:{fontWeight:600,fontSize:13.5,marginBottom:6}},"Nom des étapes d'avancement"),
        PROJECT_STAGES.map(function(s,i){return React.createElement("div",{key:s[0],style:{display:"flex",gap:8,alignItems:"center",marginBottom:6}},React.createElement("span",{style:{width:22,color:"#6b7684",fontSize:12}},(i+1)+"."),React.createElement("input",{value:labels[s[0]]!==undefined?labels[s[0]]:s[1],onChange:function(e){var n=Object.assign({},labels);n[s[0]]=e.target.value;setLabels(n);},style:inp}));}))),
    React.createElement("div",{style:{marginTop:18,paddingTop:14,borderTop:"1px solid #eef1f6"}},
      React.createElement("div",{style:{fontWeight:600,fontSize:13.5,marginBottom:8}},"Logo et informations de la société (en-tête des rapports PDF)"),
      React.createElement("div",{style:{display:"flex",gap:14,alignItems:"center",marginBottom:12,flexWrap:"wrap"}},
        logo?React.createElement("img",{src:logo,style:{maxHeight:60,maxWidth:200,border:"1px solid #e3e8ef",borderRadius:8,padding:4,background:"#fff"}}):React.createElement("div",{style:{fontSize:12.5,color:"#9aa4b2"}},"Aucun logo"),
        React.createElement("label",{style:{padding:"8px 14px",borderRadius:9,border:"1px solid "+net.color,background:net.light,color:net.color,fontWeight:600,fontSize:12.5,cursor:"pointer"}},logo?"Changer le logo":"Ajouter le logo",React.createElement("input",{type:"file",accept:"image/*",onChange:onLogo,style:{display:"none"}})),
        logo&&React.createElement("button",{onClick:function(){setLogo("");},style:{border:"none",background:"transparent",color:"#9B2C2C",cursor:"pointer",fontSize:12.5}},"Retirer")),
      React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:10}},
        [["name","Nom (si différent)"],["address","Adresse"],["phone","N° de téléphone"],["email","E-mail"],["siret","SIRET"],["vat","N° TVA intracommunautaire"],["website","Site internet (URL)"],["relance_days","Relance auto après validation (jours)"]].map(function(f){return React.createElement("div",{key:f[0]},React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:3,textTransform:"uppercase"}},f[1]),React.createElement("input",{value:info[f[0]]||"",placeholder:f[0]==="name"?company.name:"",onChange:function(e){var n=Object.assign({},info);n[f[0]]=e.target.value;setInfo(n);},style:inp}));}))),
    m&&React.createElement("div",{style:{marginTop:10,fontSize:13,color:m.ok?"#1E6B35":"#9B2C2C"}},m.x),
    React.createElement("div",{style:{marginTop:12,display:"flex",gap:8}},React.createElement("button",{onClick:function(){setLabels({});setServices((DEFAULT_SERVICES[company.network]||[]).join("\n"));},style:{padding:"9px 16px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",cursor:"pointer"}},"Valeurs par défaut"),React.createElement("button",{onClick:save,disabled:busy,style:{padding:"9px 20px",borderRadius:10,border:"none",background:net.color,color:"#fff",fontWeight:600,cursor:"pointer"}},busy?"…":"Enregistrer")));
}

/* ---- Modèles de diagnostic dynamiques ---- */
// types : y = Oui/Non/Non vérifié (+commentaire) · n = nombre (unité) · s = liste · t = texte
var DIAG_TEMPLATES=[
 {"id":"mh_diag","network":"humidite","title":"Diagnostic humidité","accordion":true,"auto":true,"synthTitle":"9. Synthèse du diagnostic et préconisations","synthSecs":["syn"],"match":[],"sections":[{"id":"g1","title":"1. Informations générales de l'habitation","fields":[["type_de_batiment0","Type de bâtiment","s",["Maison individuelle","Maison mitoyenne","Appartement","Immeuble","Local professionnel","Autre"]],["annee_de_construction1","Année de construction","n",""],["nombre_de_niveaux2","Nombre de niveaux","n",""],["surface_habitable3","Surface habitable","n","m²"],["type_de_chauffage4","Type de chauffage","s",["Électrique","Gaz","Fioul","Bois","Pompe à chaleur","Autre"]],["mode_de_chauffage5","Mode de chauffage","o",["Permanent","Intermittent","Certaines pièces","Absence de chauffage"]]],"inner":"1.1. Caractéristiques générales du bâtiment","nophoto":true},{"id":"g2","title":"1.2. Structure du bâtiment et nature des murs","fields":[["nature_des_murs0","Nature des murs","s",["Pierre","Moellons","Brique pleine","Brique creuse","Parpaing","Béton","Terre crue","Ossature bois","Mixte","Autre"]],["configuration_du_plancher1","Configuration du plancher bas","o",["Terre-plein","Vide sanitaire","Sur cave ou sous-sol","Autre"]],["presence_d_une_cave_sous_s2","Présence d'une cave / sous-sol","o",["Cave","Sous-sol","Aucun","Non vérifié"]],["configuration_du_sous_sol3","Configuration du sous-sol","o",["Enterré","Semi-enterré","Non enterré"]],["presence_de_murs_enterres4","Présence de murs enterrés","y"],["presence_d_une_isolation5","Présence d'une isolation","o",["Intérieure","Extérieure","Les deux","Aucune","Non vérifié"]],["revetement_exterieur_princ6","Revêtement extérieur principal","s",["Enduit ciment","Enduit à la chaux","Crépi","Pierre apparente","Peinture","Bardage","Autre"]],["revetement_interieur_princ7","Revêtement intérieur principal","s",["Plâtre","Enduit","Peinture","Papier peint","Plaques de plâtre","Autre"]],["type_de_toiture8","Type de toiture","s",["2 pans","4 pans","Monopente","Toit-terrasse","Mixte","Autre"]],["antecedents_d_infiltration9","Antécédents d'infiltration de toiture","o",["Oui","Non","Inconnu"]]],"sub":true,"plain":true,"nophoto":true},{"id":"g3","title":"1.3. Configuration du terrain et environnement extérieur","fields":[["nature_du_sol_si_connue0","Nature du sol (si connue)","s",["Argileux","Sableux","Calcaire","Rocheux","Remblai","Autre","Inconnue"]],["presence_d_un_drain_periph1","Présence d'un drain périphérique","y"],["presence_d_une_etancheite2","Présence d'une étanchéité extérieure des murs enterrés","y"],["presence_d_une_membrane_de3","Présence d'une membrane de protection des murs enterrés","y"],["revetement_du_sol_en_perip4","Revêtement du sol en périphérie du bâtiment","s",["Terre","Gravier","Béton","Enrobé","Dallage","Mixte","Autre"]],["evacuation_des_eaux_pluvia5","Évacuation des eaux pluviales","s",["Réseau","Puisard","Noue paysagère","Récupérateur","Rejet au sol","Autre","Aucun","Non vérifié"]],["presence_connue_d_une_napp6","Présence connue d'une nappe phréatique proche","o",["Oui","Non","Inconnu"]]],"sub":true,"plain":true,"nophoto":true},{"id":"g4","title":"1.4. Ventilation et renouvellement de l'air","fields":[["type_de_ventilation_exista0","Type de ventilation existante","s",["Naturelle","VMC simple flux autoréglable","VMC simple flux hygroréglable","VMC double flux","VMI","Ventilation mécanique répartie","Absence de système identifié","Autre"]],["presence_d_entrees_d_air1","Présence d'entrées d'air","y"],["presence_de_bouches_d_extr2","Présence de bouches d'extraction","y"],["type_de_vitrage3","Type de vitrage","o",["Simple","Double","Triple","Mixte"]],["remplacement_recent_des_me4","Remplacement récent des menuiseries","o",["Oui","Non","Inconnu"]],["presence_d_une_climatisati5","Présence d'une climatisation","y"],["frequence_d_aeration_du_lo6","Fréquence d'aération du logement (déclarée par le client)","o",["Quotidienne","Occasionnelle","Rare","Inconnue"]],["sechage_du_linge_a_l_inter7","Séchage du linge à l'intérieur","o",["Régulier","Occasionnel","Non renseigné","Non"]]],"sub":true,"plain":true,"nophoto":true},{"id":"g5","title":"1.5. Historique des problèmes d'humidité","fields":[["anciennete_du_probleme0","Ancienneté du problème","o",["Moins de 6 mois","6 à 12 mois","1 à 5 ans","Plus de 5 ans","Inconnue"]],["frequence_du_probleme1","Fréquence du problème","o",["Permanent","Occasionnel","Saisonnier"]],["periode_d_apparition2","Période d'apparition","o",["Hiver","Printemps","Été","Automne","Toute l'année"]],["aggravation_apres_de_forte3","Aggravation après de fortes pluies","o",["Oui","Non","Inconnu"]],["evolution_du_probleme_selo4","Évolution du problème selon le client","o",["Stable","En aggravation","En amélioration","Inconnue"]],["zones_concernees5","Zones concernées","m",["Entrée","Salle à manger","Salon","Chambre","Salle de bain","WC","Buanderie","Cellier","Garage","Cave","Sous-sol","Cabanon","Atelier","Annexe"]],["degat_des_eaux_anterieur6","Dégât des eaux antérieur","o",["Oui","Non","Inconnu"]],["traitement_de_l_humidite_d7","Traitement de l'humidité déjà réalisé","o",["Oui","Non","Inconnu"]],["nature_du_traitement_prece8","Nature du traitement précédent","t",null,{"ml":true}],["date_du_precedent_traiteme9","Date du précédent traitement (date ou année)","t"],["resultat_du_precedent_trai10","Résultat du précédent traitement selon le client","o",["Satisfaisant","Partiellement efficace","Inefficace","Inconnu"]],["presence_d_un_rapport_d_ex11","Présence d'un rapport d'expertise antérieur","o",["Oui","Non"]],["informations_supplementair12","Informations supplémentaires","t",null,{"ml":true}]],"sub":true,"plain":true},{"id":"c","title":"2. Contraintes techniques et préparation du chantier","fields":[["acces_au_chantier0","Accès au chantier","o",["Facile","Moyen","Difficile"]],["acces_vehicule_utilitaire1","Accès véhicule utilitaire","o",["Oui","Non"]],["stationnement_disponible2","Stationnement disponible","o",["Oui","Non"]],["autorisation_d_occupation3","Autorisation d'occupation du domaine public nécessaire","o",["Oui","Non"]],["contraintes_d_installation4","Contraintes d'installation","t",null,{"ml":true}],["deplacement_du_mobilier_ne5","Déplacement du mobilier nécessaire à la charge de","o",["Client","Entreprise","Non nécessaire"]],["protection_du_mobilier6","Protection du mobilier","o",["Oui","Non"]],["presence_de_reseaux_electr7","Présence de réseaux électriques dans la zone d'intervention","y"],["presence_de_canalisations8","Présence de canalisations d'eau","y"],["presence_de_canalisations9","Présence de canalisations de gaz","y"],["presence_de_reseaux_enterr10","Présence de réseaux enterrés","y"],["presence_d_un_plan_des_res11","Présence d'un plan des réseaux","o",["Oui","Non"]],["suspicion_de_materiaux_con12","Suspicion de matériaux contenant de l'amiante","y"],["suspicion_de_revetements_c13","Suspicion de revêtements contenant du plomb","y"],["contraintes_liees_aux_espa14","Contraintes liées aux espaces","m",["Espace exigu","Espace confiné","Non ventilé","Aucune","À vérifier"]],["verification_ou_expertise15","Vérification ou expertise complémentaire nécessaire","o",["Oui","Non"],{"x":"txt:Précisions"}],["equipement_a_deposer_depla16","Équipement à déposer / déplacer","m",["Chaudière","Radiateurs","Ballon d'eau","Tableau électrique","Aucun","Autre","À vérifier"]],["evacuation_des_dechets17","Évacuation des déchets","o",["Oui","Non"]],["informations_supplementair18","Informations supplémentaires","t",null,{"ml":true}]],"inner":""},{"id":"m","title":"3. Relevés et mesures techniques","fields":[["precipitations_recentes0","Précipitations récentes","o",["Oui","Non","Inconnu"]],["temperature_exterieure1","Température extérieure","n","°C"],["humidite_relative_exterieu2","Humidité relative extérieure","n","% HR"],["chauffage_en_fonctionnemen3","Chauffage en fonctionnement","o",["Oui","Non"]],["ventilation_en_fonctionnem4","Ventilation en fonctionnement","y"],["nitrates5","Nitrates","n","mg/L"],["sulfates6","Sulfates","n","mg/L"],["chlorures7","Chlorures","n","mg/L"],["releves_de_l_air_ambiant8","Relevés de l'air ambiant","r",[["piece","Pièce","t"],["temp","Temp. °C","n"],["hr","HR %","n"],["rosee","Rosée °C","dew"]],{"add":"Ajouter un relevé","title":"Relevé"}],["releves_d_humidite_des_mat9","Relevés d'humidité des matériaux","r",[["piece","Pièce / Mur","t"],["support","Nature du support","s",["Pierre","Moellons","Brique pleine","Brique creuse","Parpaing","Béton","Terre crue","Mixte","Autre"]],["haut","Hauteur de mesure (cm)","n"],["val","Valeur relevée","n"],["unit","Unité de mesure","s",["%","Digits","% CM","% WME"]],["app","Appareil de mesure utilisé","t"]],{"add":"Ajouter un point de mesure","title":"Point de mesure"}],["observations_complementair10","Observations complémentaires","t",null,{"ml":true}]],"inner":""},{"id":"rc","title":"4. Remontées capillaires","fields":[["zones_concernees0","Zones concernées","m",["Entrée","Salle à manger","Salon","Chambre","Salle de bain","WC","Buanderie","Cellier","Garage","Cave","Sous-sol","Cabanon","Atelier","Annexe"]],["type_de_mur1","Type de mur","o",["Périphérique","Refend","Mitoyen"]],["nature_du_support2","Nature du support","s",["Pierre","Moellons","Brique pleine","Brique creuse","Parpaing","Béton","Terre crue","Mixte","Autre"]],["epaisseur_du_mur3","Épaisseur du mur","n","cm"],["longueur_du_mur_a_traiter4","Longueur du mur à traiter","n","ml"],["desordres_constates5","Désordres constatés","m",["Sels apparents / Efflorescences","Traces d'humidité en pied de mur","Auréoles d'humidité","Enduits et plâtres dégradés","Peinture écaillée ou cloquée","Décollement du papier peint","Délitement des joints","Faïençage de la maçonnerie","Dégradation BA13","Dégradation des plinthes","Moisissures","Autre","Aucun","Non vérifié"]],["hauteur_des_traces_d_humid6","Hauteur des traces d'humidité","n","cm"],["remontees_capillaires7","Remontées capillaires","o",["Confirmées","Suspectées","À approfondir","Non retenues"]],["traitement_preconise8","Traitement préconisé","o",["Injection de résine","Autre","Aucun","À confirmer"]],["face_d_injection9","Face d'injection","o",["Intérieure","Extérieure","Des deux côtés"]],["piquage_des_enduits_necess10","Piquage des enduits nécessaire","o",["Oui","Non"]],["surface_d_enduit_a_deposer11","Surface d'enduit à déposer","n","m²"],["refection_des_enduits_nece12","Réfection des enduits nécessaire","o",["Oui","Non"]],["surface_d_enduit_a_refaire13","Surface d'enduit à refaire","n","m²"],["informations_supplementair14","Informations supplémentaires","t",null,{"ml":true}]],"inner":"","short":"Remontées capillaires"},{"id":"in","title":"5. Infiltrations d'eau, murs enterrés et cuvelage","fields":[["zones_concernees0","Zones concernées","m",["Entrée","Salle à manger","Salon","Chambre","Salle de bain","WC","Buanderie","Cellier","Garage","Cave","Sous-sol","Cabanon","Atelier","Annexe"]],["support_concerne1","Support concerné","o",["Mur","Sol","Jonction mur-sol"]],["nature_du_support2","Nature du support","s",["Pierre","Moellons","Brique","Parpaing","Béton","Mixte","Autre"]],["configuration_du_mur3","Configuration du mur","o",["Enterré","Semi-enterré","Non enterré"]],["hauteur_enterree4","Hauteur enterrée","n","cm"],["type_d_infiltration_consta5","Type d'infiltration constatée","o",["Humidité diffuse","Suintement","Ruissellement","Arrivée d'eau localisée"]],["origine_suspectee6","Origine suspectée","m",["Infiltration latérale","Pression hydrostatique","Fissure","Défaut d'étanchéité","Jonction mur-sol","Indéterminée"]],["presence_de_fissures7","Présence de fissures","y"],["etancheite_existante8","Étanchéité existante","o",["Intérieure","Extérieure","Les deux","Aucune","Non vérifiée"]],["traitement_preconise9","Traitement préconisé","m",["Imperméabilisation des murs intérieurs","Étanchéité extérieure","Drainage","Traitement des fissures","Autre","Aucun","À confirmer"]],["surface_de_murs_a_traiter10","Surface de murs à traiter","n","m²"],["surface_de_sol_a_traiter11","Surface de sol à traiter","n","m²"],["informations_supplementair12","Informations supplémentaires","t",null,{"ml":true}]],"inner":"","short":"Infiltrations / murs enterrés"},{"id":"ve","title":"6. Ventilation, condensation et moisissures","fields":[["zones_concernees0","Zones concernées","m",["Entrée","Salle à manger","Salon","Chambre","Salle de bain","WC","Buanderie","Cellier","Garage","Cave","Sous-sol","Cabanon","Atelier","Annexe"]],["etat_de_la_ventilation_exi1","État de la ventilation existante","o",["Fonctionnelle","Insuffisante","Défectueuse","Non vérifiée","Absente"]],["circulation_de_l_air_entre2","Circulation de l'air entre les pièces (détalonnage des portes)","o",["Suffisante","Insuffisante","Non vérifiée"]],["desordres_constates3","Désordres constatés","m",["Moisissures murs","Moisissures plafond","Moisissures menuiseries","Champignons","Aspergillus","Condensation vitrage","Condensation murs","Condensation plafond","Odeur de renfermé","Décollement revêtements","Humidité derrière mobilier","Autre","Aucun","Non vérifié"]],["debit_d_air_mesure_par_bou4","Débit d'air mesuré (par bouche, si mesuré)","n","m³/h"],["surface_a_ventiler5","Surface à ventiler","n","m²"],["volume_a_ventiler6","Volume à ventiler","n","m³"],["origine_suspectee_des_deso7","Origine suspectée des désordres","m",["Ventilation insuffisante","Condensation","Pont thermique","Chauffage insuffisant","Production excessive de vapeur d'eau","Autre","Indéterminée"]],["solution_preconisee8","Solution préconisée","s",["Entretien","Réparation","Remplacement","Installation d'une ventilation","Autre","Aucune","À confirmer"]],["type_de_ventilation_precon9","Type de ventilation préconisé","o",["VMC simple flux","VMC double flux","Ventilation mécanique répartie","VMI","Autre"]],["emplacement_du_systeme_pre10","Emplacement du système préconisé","o",["Combles","Faux plafond","Mur","Local technique","Autre"]],["nombre_de_bouches_a_instal11","Nombre de bouches à installer","n",""],["informations_supplementair12","Informations supplémentaires","t",null,{"ml":true}]],"inner":"","short":"Ventilation / condensation"},{"id":"te","title":"7. Étanchéité des toits-terrasses et balcons","fields":[["type_de_surface_concernee0","Type de surface concernée","s",["Toit-terrasse","Terrasse","Balcon","Loggia","Coursive","Autre"]],["surface_totale1","Surface totale","n","m²"],["nature_du_support2","Nature du support","o",["Béton","Bois","Bac acier","Autre","Non identifié"]],["revetement_existant3","Revêtement existant","s",["Carrelage","Dalles sur plots","Gravillons","Béton apparent","Végétalisation","Autre","Aucun"]],["type_d_etancheite_existant4","Type d'étanchéité existante","s",["Membrane bitumineuse","EPDM","PVC","Système d'étanchéité liquide (SEL)","Autre","Non identifié"]],["etat_de_l_etancheite_exist5","État de l'étanchéité existante","o",["Bon","Dégradé","Très dégradé","Non vérifié"]],["pente6","Pente","n","%"],["desordres_constates7","Désordres constatés","m",["Fissures","Infiltrations d'eau","Stagnation d'eau","Cloques","Décollement de la membrane","Déchirures ou perforations","Joints dégradés","Dégradation des acrotères","Dégradation des évacuations d'eau","Décollement du carrelage","Mousse / Végétation","Autre","Aucun","Non vérifié"]],["etat_des_evacuations_d_eau8","État des évacuations d'eaux pluviales","o",["Bon","Dégradé","Obstrué","Insuffisant","Non vérifié"]],["origine_suspectee_des_infi9","Origine suspectée des infiltrations","m",["Défaut d'étanchéité","Fissures","Relevés d'étanchéité","Évacuations d'eau","Points singuliers","Autre","Indéterminée"]],["traitement_preconise10","Traitement préconisé","o",["Réparation localisée","Réfection partielle","Réfection complète","Autre","À confirmer"]],["depose_du_revetement_exist11","Dépose du revêtement existant nécessaire","o",["Oui","Non","À confirmer"]],["surface_a_traiter12","Surface à traiter","n","m²"],["systeme_d_etancheite_preco13","Système d'étanchéité préconisé","o",["Membrane bitumineuse","EPDM","PVC","Système d'étanchéité liquide (SEL)","Autre"]],["informations_supplementair14","Informations supplémentaires","t",null,{"ml":true}]],"inner":"","short":"Toit-terrasse / balcon"},{"id":"au","title":"8. Autres travaux complémentaires","fields":[["travaux_complementaires0","Travaux complémentaires","r",[["nat","Nature des travaux","t"],["zone","Zone concernée","t"],["qte","Quantité","n"],["unit","Unité","s",["m²","ml","m³","unité","forfait"]]],{"add":"Ajouter des travaux complémentaires","title":"Travaux complémentaires"}],["informations_supplementair1","Informations supplémentaires","t",null,{"ml":true}]],"inner":"","short":"Autres travaux"},{"id":"syn","title":"9. Synthèse du diagnostic et préconisations","fields":[["niveau_de_degradation_gene0","Niveau de dégradation général","o",["Faible","Modéré","Important","Très important"]],["priorite_d_intervention1","Priorité d'intervention","o",["Non urgente","À programmer","Prioritaire","Urgente"]],["recommandations_complement2","Recommandations complémentaires","t",{"ml":true}]],"inner":""}]},
 {id:"mh_humidite",legacy:true,network:"humidite",title:"Diagnostic humidité",match:["capillair","salp","humid","infiltr","étanch","etanch","ventil","moisis","drain","cuvel"],sections:[
  {id:"sels",title:"Sels, enduits et dégradations",fields:[["sels_apparents","Sels apparents","y"],["remontees_capillaires","Remontées capillaires suspectées","y"],["enduits_contamines","Enduits et plâtres contaminés","y"],["peinture_ecaillee","Peinture écaillée","y"],["delitement_joints","Délitement des joints","y"],["faiencage","Faïençage de la maçonnerie","y"],["ba13_contamine","BA13 contaminé","y"]]},
  {id:"humidite",title:"Humidité et eau",fields:[["presence_humidite","Présence d'humidité","y"],["humidite_min","Humidité mesurée – minimum","n","%"],["humidite_max","Humidité mesurée – maximum","n","%"],["humidite_surfacique","Humidité surfacique","y"],["condensation","Condensation","y"],["penetration_eau","Pénétration d'eau","y"],["infiltration_gravitaire","Infiltration gravitaire / pression hydrostatique","y"],["risque_inondation","Risque d'inondation","y"],["defaut_etancheite","Défaut d'étanchéité","y"],["diff_niveau_sol","Différence de niveau de sol","t"]]},
  {id:"moisissures",title:"Moisissures et ventilation",fields:[["moisissures","Présence de moisissures","y"],["champignons","Présence de champignons","y"],["aspergillus","Présence d'aspergillus","y"],["defaut_ventilation","Défaut de ventilation","y"],["vmc_inoperante","VMC inopérante","y"]]},
  {id:"structure",title:"Structure",fields:[["fissures_structurelles","Fissures structurelles visibles","y"],["microfissures","Microfissures","y"],["dalle_fissuree","Dalle fissurée","y"],["xylophages","Présence éventuelle de xylophages","y"]]},
  {id:"mesures",title:"Mesures de laboratoire (si réalisées)",fields:[["nitrates","Nitrates","n","mg/L"],["sulfates","Sulfates","n","mg/L"],["chlorures","Chlorures","n","mg/L"]]},
  {id:"depose",title:"Dépose préalable",fields:[["chaudiere","Chaudière à déposer","y"],["radiateurs","Radiateurs à déposer","y"],["ballon","Ballon à déposer","y"],["tableau_elec","Tableau électrique à déposer","y"]]},
  {id:"ampleur",title:"Ampleur du traitement",fields:[["type_traitement","Type de traitement","s",["Traitement complet","Traitement partiel"]]]}
 ]},
 {"id":"at_chantier","network":"renovation","title":"Diagnostic travaux","accordion":true,"match":["toiture","tuile","façade","facade","ravalement","combles","isolation","charpente","gouttière","gouttiere","ventilation","vmc","hydrofuge","démoussage","demoussage"],"sections":[{"id":"g","title":"1. Informations générales de l'habitation","fields":[["type_de_batiment0","Type de bâtiment","o",["Maison individuelle","Mitoyenne","Immeuble","Autre"]],["annee_de_construction_ou_per1","Année de construction","n",""],["annee_de_derniere_renovation2","Année de dernière rénovation","n",""],["historique_des_travaux_reali3","Historique des travaux réalisés","t"],["nombre_de_niveaux4","Nombre de niveaux","n",""],["surface_habitable5","Surface habitable","n","m²"],["hauteur_au_fa_tage6","Hauteur au faîtage","n","m"],["hauteur_a_l_egout_de_toiture7","Hauteur à l'égout de toiture","n","m"],["hauteur_de_fleche8","Hauteur de flèche","n","m"],["type_de_toiture9","Type de toiture","o",["2 pans","4 pans","Monopente","Toit terrasse","Fibrociment","Autre"]],["pente_de_toiture_ou_degres10","Pente de toiture (% ou degrés)","n",""],["surface_totale_de_toiture11","Surface totale de toiture","n","m²"],["type_de_couverture12","Type de couverture","s",["Terre cuite","Béton","Ardoise","Bac acier","Autre"]],["modele_de_tuiles13","Modèle de tuiles","t"],["couleur_des_tuiles14","Couleur des tuiles","t"],["type_de_charpente15","Type de charpente","s",["Traditionnelle","Fermettes industrielles","Autre"]],["type_de_plancher_des_combles16","Type de plancher des combles","s",["Dalle béton","Bois","Canisse","Autre"]],["type_de_combles17","Type de combles","o",["Perdus","Aménagés","Aménageables"]],["presence_d_un_ecran_sous_toi18","Présence d'un écran sous-toiture","y"],["presence_de_panneaux_photovo19","Présence de panneaux photovoltaïques","y"],["presence_de_fenetres_de_toit20","Présence de fenêtres de toit","y",null,{"x":"qté"}],["presence_de_cheminee_quantit21","Présence de cheminée","y",null,{"x":"qté"}],["presence_d_une_vmc22","Présence d'une VMC","y"],["presence_de_vegetation_a_pro23","Présence de végétation à proximité","y"],["informations_supplementaires24","Informations supplémentaires","t",null,{"ml":true}]]},{"id":"c","title":"2. Contraintes techniques et préparation du chantier","fields":[["acces_au_chantier0","Accès au chantier","o",["Facile","Moyen","Difficile"]],["acces_vehicule_utilitaire1","Accès véhicule utilitaire","o",["Oui","Non"]],["stationnement_disponible2","Stationnement disponible","o",["Oui","Non"]],["autorisation_d_occupation_du3","Autorisation d'occupation du domaine public nécessaire","o",["Oui","Non"]],["echafaudage_necessaire4","Échafaudage nécessaire","o",["Oui","Non"]],["echafaudage_longueur5","Échafaudage – longueur","n","m",{"dep":["echafaudage_necessaire4","Oui"]}],["echafaudage_largeur6","Échafaudage – largeur","n","m",{"dep":["echafaudage_necessaire4","Oui"]}],["echafaudage_hauteur7","Échafaudage – hauteur","n","m",{"dep":["echafaudage_necessaire4","Oui"]}],["contraintes_d_installation8","Contraintes d'installation","t"],["nacelle_necessaire9","Nacelle nécessaire","o",["Oui","Non"]],["bachage_m10","Bâchage","o",["Oui","Non"],{"x":"m²"}]]},{"id":"ch","title":"3. Charpente","fields":[["date_du_dernier_traitement0","Date du dernier traitement","d"],["essence_de_bois1","Essence de bois","s",["Résineux","Feuillus","Autre","Non identifiée"]],["surface_accessible_au_contr2","Surface accessible au contrôle","n","m²"],["etat_general_des_bois3","État général des bois","o",["Bon","Moyen","Dégradé","Très dégradé"]],["presence_de_trous_de_sortie4","Présence de trous de sortie","y"],["presence_de_vermoulure5","Présence de vermoulure","y"],["presence_de_galeries6","Présence de galeries","y"],["presence_d_insectes_ou_de_la7","Présence d'insectes ou de larves","y"],["presence_de_bois_friable8","Présence de bois friable","y"],["presence_de_fissures9","Présence de fissures","y"],["presence_de_deformations10","Présence de déformations","y"],["presence_de_traces_d_humidit11","Présence de traces d'humidité","y"],["presence_suspectee_de_champi12","Présence suspectée de champignons","y"],["taux_d_humidite_du_bois13","Taux d'humidité du bois","n","%"],["activite_des_insectes14","Activité des insectes","o",["Suspectée","Constatée","Non constatée","Indéterminée"]],["agents_de_degradation_suspec15","Agents de dégradation suspectés (capricorne, petite/grosse vrillette, lyctus, termites, champignons lignivores…)","t"],["traitement_anterieur16","Traitement antérieur","o",["Oui","Non","Inconnu"]],["accessibilite_des_bois17","Accessibilité des bois","o",["Totale","Partielle","Impossible"]],["sondage_mecanique_effectue18","Sondage mécanique effectué","o",["Oui","Non"]],["pannes_etat19","Pannes – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"]],["pannes_quantite_longueur_ml20","Pannes – quantité / longueur (ml) / section (mm)","t"],["chevrons_etat21","Chevrons – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"]],["chevrons_quantite_longueur_m22","Chevrons – quantité / longueur (ml) / section (mm)","t"],["solives_etat23","Solives – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"]],["solives_quantite_longueur_ml24","Solives – quantité / longueur (ml) / section (mm)","t"],["liteaux_etat25","Liteaux – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"]],["liteaux_quantite_longueur_ml26","Liteaux – quantité / longueur (ml) / section (mm)","t"]],"inner":"Contrôle de charpente"},{"id":"ct","title":"Travaux préconisés et traitement","fields":[["brossage0","Brossage","o",["Oui","Non"]],["depoussierage1","Dépoussiérage","o",["Oui","Non"]],["b_chage2","Bûchage","o",["Aucun","Léger","Moyen","Important"]],["renforcement_necessaire3","Renforcement nécessaire","o",["Oui","Non","Expertise nécessaire"],{"x":"txt:Éléments à renforcer"}],["remplacement_de_bois4","Remplacement de bois","o",["Oui","Non"],{"x":"txt:Éléments à remplacer"}],["detuilage_necessaire5","Détuilage nécessaire","o",["Oui","Non"]],["bachage_necessaire_m6","Bâchage nécessaire","o",["Oui","Non"],{"x":"m²"}],["deplacement_de_l_isolation7","Déplacement de l'isolation","o",["Oui","Non"]],["surface_a_traiter8","Surface à traiter","n","m²"],["longueur_a_traiter9","Longueur à traiter","n","ml"],["evacuation_des_dechets10","Évacuation des déchets","o",["Oui","Non"]],["traitement_preventif11","Traitement préventif","o",["Oui","Non","À confirmer"]],["preventif_pulverisation12","Préventif – pulvérisation","o",["Oui","Non"]],["preventif_gel13","Préventif – gel","o",["Oui","Non"]],["traitement_curatif14","Traitement curatif","o",["Oui","Non","À confirmer"]],["curatif_injection15","Curatif – injection","o",["Oui","Non"]],["curatif_pannes16","Curatif – pannes","o",["Oui","Non"]],["curatif_chevrons17","Curatif – chevrons","o",["Oui","Non"]],["curatif_solivage18","Curatif – solivage","o",["Oui","Non"]],["curatif_pulverisation19","Curatif – pulvérisation","o",["Oui","Non"]],["difficultes_particulieres20","Difficultés particulières","t",null,{"ml":true}],["etat_des_plafonds_avant_trav21","État des plafonds avant travaux","t",null,{"ml":true}]],"sub":true},{"id":"i","title":"4. Isolation des combles","fields":[["presence_d_une_isolation0","Présence d'une isolation","y"],["type_d_isolant1","Type d'isolant","s",["Laine de verre","Laine de roche","Ouate de cellulose","Chanvre","Autre"]],["nombre_de_couches2","Nombre de couches","n",""],["epaisseur_existante3","Épaisseur existante","n","mm"],["surface_actuellement_isolee4","Surface actuellement isolée","n","m²"],["annee_de_pose_estimee5","Année de pose estimée","t"],["resistance_thermique_existan6","Résistance thermique existante (si connue)","n","m².K/W"],["etat_general_de_l_isolant7","État général de l'isolant","o",["Bon","Moyen","Dégradé"]],["tassement_de_l_isolant8","Tassement de l'isolant","y"],["homogeneite_isolation","Homogénéité de l'isolation","o",["Homogène","Irrégulière","Présence de zones non isolées"]],["presence_de_traces_d_humidit11","Présence de traces d'humidité","y"],["presence_de_nuisibles12","Présence de nuisibles","y"],["presence_de_moisissures13","Présence de moisissures","y"],["presence_d_un_pare_vapeur14","Présence d'un pare-vapeur","y"],["ventilation_des_combles15","Ventilation des combles","o",["Satisfaisante","Insuffisante","Non vérifiée"]],["etat_du_plancher16","État du plancher","t"],["etat_des_plafonds17","État des plafonds","t"],["presence_de_bo_tiers_electri18","Présence de boîtiers électriques","y"],["presence_de_conduits_de_fume19","Présence de conduits de fumée","y"],["presence_de_gaines_de_vmc20","Présence de gaines de VMC","y"],["presence_d_un_chemin_de_circ21","Présence d'un chemin de circulation","y"],["presence_de_spots_encastres22","Présence de spots encastrés","y",null,{"x":"qté"}],["acces_aux_combles23","Accès aux combles","o",["Trappe intérieure","Extérieur","Détuilage"]],["dimensions_de_la_trappe_long24","Dimensions de la trappe (longueur × largeur)","t"],["hauteur_sous_combles25","Hauteur sous combles","n","m"],["distance_de_soufflage_estime26","Distance de soufflage estimée","n","m"],["accessibilite27","Accessibilité","o",["Facile","Moyenne","Difficile"]],["encombrement_des_combles28","Encombrement des combles","o",["Faible","Moyen","Important"]]],"inner":"Diagnostic isolation"},{"id":"it","title":"Travaux préconisés","fields":[["surface_a_isoler0","Surface à isoler","n","m²"],["depose_de_l_ancien_isolant_e1","Dépose de l'ancien isolant","o",["Oui","Non"],{"x":"mm"}],["volume_estime_a_evacuer2","Volume estimé à évacuer","n","m³"],["conservation_de_l_isolant_ex3","Conservation de l'isolant existant","o",["Oui","Non"]],["technique_d_isolation4","Technique d'isolation","s",["Soufflage","Rouleau","Panneaux","Autre"]],["marque5","Marque","s",["Rockwool","Knauf","Isover","URSA","Soprema","Recticel","Steico","Isonat","Isocell","Autre"]],["epaisseur_a_installer6","Épaisseur à installer","n","mm"],["nombre_de_couches7","Nombre de couches","o",["Simple","Double"]],["resistance_thermique_visee8","Résistance thermique visée","n","m².K/W"],["kit_rockwool9","Kit Rockwool","o",["Oui","Non"]],["thermo_sur_cadre_de_trappe10","Thermo sur cadre de trappe","o",["Oui","Non"]],["thermoreflexion_epaisseur_mm11","Thermoréflexion","o",["Oui","Non"],{"x":"mm"}],["minitec12","Minitec","o",["Oui","Non"]],["rehausse_de_trappe13","Rehausse de trappe","o",["Oui","Non"]],["isolation_de_la_trappe14","Isolation de la trappe","o",["Oui","Non"]],["traitement_des_ecarts_au_feu15","Traitement des écarts au feu","o",["Oui","Non"]],["pose_de_deflecteurs_ml16","Pose de déflecteurs","o",["Oui","Non"],{"x":"ml"}],["pose_de_piges_de_hauteur_qua17","Pose de piges de hauteur","o",["Oui","Non"],{"x":"qté"}],["creation_d_un_chemin_de_circ18","Création d'un chemin de circulation","o",["Oui","Non"],{"x":"ml"}],["protection_des_spots_encastr19","Protection des spots encastrés","o",["Oui","Non"],{"x":"qté"}],["evacuation_des_dechets20","Évacuation des déchets","o",["Oui","Non"]],["difficultes_particulieres21","Difficultés particulières","t",null,{"ml":true}]],"sub":true},{"id":"t","title":"5. Toiture — Nettoyage, démoussage et hydrofuge","fields":[["batiment_concerne0","Bâtiment concerné","s",["Maison","Garage","Carport","Pool house","Cabanon","Annexe"]],["age_estime_de_la_couverture1","Âge estimé de la couverture","n","ans"],["surface_de_toiture2","Surface de toiture","n","m²"],["etat_general_des_tuiles3","État général des tuiles","o",["Bon","Moyen","Dégradé","Très dégradé"]],["presence_d_un_ancien_hydrofu4","Présence d'un ancien hydrofuge","o",["Oui","Non","Inconnu"]],["date_du_dernier_entretien5","Date du dernier entretien","d"],["presence_de_mousses6","Présence de mousses","y"],["presence_de_lichens7","Présence de lichens","y"],["presence_d_algues8","Présence d'algues","y"],["presence_de_salissures_tache9","Présence de salissures / taches","y"],["niveau_d_encrassement10","Niveau d'encrassement","o",["Faible","Moyen","Important"]],["porosite_apparente_des_tuile11","Porosité apparente des tuiles","o",["Faible","Moyenne","Importante","Non évaluée"]],["presence_de_tuiles_fissurees12","Présence de tuiles fissurées","y"],["presence_de_tuiles_cassees13","Présence de tuiles cassées","y"],["presence_de_tuiles_deplacees14","Présence de tuiles déplacées","y"],["presence_de_tuiles_gelives_s15","Présence de tuiles gélives suspectées","y"],["presence_d_effritement16","Présence d'effritement","y"],["presence_de_traces_d_infiltr17","Présence de traces d'infiltration","y"],["etat_des_fixations18","État des fixations","o",["Bon","Moyen","Dégradé","Très dégradé"]],["etat_de_la_sous_face_de_couv19","État de la sous-face de couverture","o",["Bon","Moyen","Dégradé","Très dégradé"]],["materiaux_susceptibles_de_co20","Matériaux susceptibles de contenir de l'amiante","o",["Oui","Non","Suspectée","Non vérifiée"]],["plaque_sous_tuile_pst21","Plaque sous tuile (PST)","y"]],"inner":"Diagnostic toiture"},{"id":"tn","title":"Travaux préconisés : nettoyage et démoussage","fields":[["surface_a_nettoyer0","Surface à nettoyer","n","m²"],["nettoyage_de_toiture1","Nettoyage de toiture","o",["Oui","Non"]],["application_d_un_traitement2","Application d'un traitement antimousse","o",["Oui","Non"]],["reference_produit3","Référence produit","t"],["fourniture_de_nouvelles_tuil4","Fourniture de nouvelles tuiles","o",["Oui","Non"],{"x":"txt:Quantité, modèles"}],["protection_des_combles5","Protection des combles","o",["Oui","Non"]],["protection_des_panneaux_phot6","Protection des panneaux photovoltaïques","o",["Oui","Non"]],["protection_des_fa_ades_et_me7","Protection des façades et menuiseries","o",["Oui","Non"]],["protection_des_vegetaux8","Protection des végétaux","o",["Oui","Non"]],["gestion_des_eaux_de_nettoyag9","Gestion des eaux de nettoyage","t"],["evacuation_des_dechets10","Évacuation des déchets","o",["Oui","Non"]]],"sub":true},{"id":"th","title":"Travaux préconisés : hydrofuge","fields":[["surface_a_hydrofuger0","Surface à hydrofuger","n","m²"],["hydrofuge_incolore1","Hydrofuge incolore","o",["Oui","Non"]],["hydrofuge_colore2","Hydrofuge coloré","o",["Oui","Non"]],["couleur_souhaitee3","Couleur souhaitée","s",["RAL 8004 (brun cuivré / tuile)","RAL 8012 (rouge brun)","RAL 8014 (brun sépia / chocolat)","RAL 7016 (gris anthracite)","RAL 7021 (gris anthracite)","RAL 9004 (noir / ardoise)"]],["reference_produit4","Référence produit","s",["Techniclean","Techniroc Aqua 3/1","Technicide plus","Technisil Hydro","Aqua Duo"]],["nombre_de_couches5","Nombre de couches","n",""],["consommation_estimee6","Consommation estimée","n","L/m²"],["fourniture_de_nouvelles_tuil7","Fourniture de nouvelles tuiles","o",["Oui","Non"],{"x":"txt:Quantité, modèles"}],["reparations_prealables_neces8","Réparations préalables nécessaires","o",["Oui","Non"]],["evacuation_des_dechets9","Évacuation des déchets","o",["Oui","Non"]],["difficultes_particulieres10","Difficultés particulières","t",null,{"ml":true}]],"sub":true},{"id":"r","title":"6. Toiture — Réparation et rénovation","fields":[["mitoyennete_toiture","Mitoyenneté de la toiture","y",null,{"x":"txt:raccord à prévoir avec la toiture du voisin ?"}],["fa_tage_etat_ml0","Faîtage – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["aretiers_etat_ml1","Arêtiers – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["rives_etat_ml2","Rives – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["noues_etat_ml3","Noues – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["solins_etat_ml4","Solins – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["closoirs_etat_ml5","Closoirs – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["tuiles_de_couverture_etat_un6","Tuiles de couverture – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"unités"}],["tuiles_de_ventilation_etat_u7","Tuiles de ventilation – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"unités"}],["liteaux_etat_ml8","Liteaux – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["ecran_sous_toiture_etat_m9","Écran sous-toiture – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"m²"}],["etancheite_des_cheminees_eta10","Étanchéité des cheminées – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"unités"}],["etancheite_des_fenetres_de_t11","Étanchéité des fenêtres de toit – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"unités"}],["bandeaux_de_toiture_etat_ml12","Bandeaux de toiture – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"ml"}],["sous_faces_de_toiture_etat_m13","Sous-faces de toiture – état","o",["Bon","Moyen","Dégradé","Très dégradé","Non contrôlé"],{"x":"m²"}],["remarques14","Remarques","t",null,{"ml":true}],["difficultes_particulieres15","Difficultés particulières","t",null,{"ml":true}]],"inner":"Diagnostic toiture"},{"id":"rt","title":"Travaux préconisés : Rénovation toiture","fields":[["refection_de_fa_tage0","Réfection de faîtage","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, technique, matériaux"}],["refection_des_rives1","Réfection des rives","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, type de rive"}],["refection_des_solins2","Réfection des solins","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, matériau"}],["refection_des_noues3","Réfection des noues","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, matériau"}],["remplacement_de_closoirs4","Remplacement de closoirs","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, souple/rigide"}],["remplacement_de_tuiles5","Remplacement de tuiles","o",["Oui","Non","À confirmer"],{"x":"txt:Quantité, modèle, couleur"}],["remplacement_de_liteaux6","Remplacement de liteaux","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, section"}],["refection_partielle_de_couve7","Réfection partielle de couverture","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, matériaux"}],["refection_complete_de_couver8","Réfection complète de couverture","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, matériaux"}],["pose_d_ecran_sous_toiture9","Pose d'écran sous-toiture","o",["Oui","Non","À confirmer"],{"x":"txt:Surface"}],["reprise_d_etancheite10","Reprise d'étanchéité","o",["Oui","Non","À confirmer"],{"x":"txt:Localisation, surface ou longueur"}],["reparation_de_souche_de_chem11","Réparation de souche de cheminée","o",["Oui","Non","À confirmer"],{"x":"txt:Nature des travaux"}],["installation_de_tuiles_de_ve12","Installation de tuiles de ventilation","o",["Oui","Non","À confirmer"],{"x":"txt:Quantité"}],["remplacement_de_bandeaux13","Remplacement de bandeaux","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, matériau, couleur"}],["renovation_des_sous_faces14","Rénovation des sous-faces","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, matériau, couleur"}],["evacuation_des_dechets15","Évacuation des déchets","o",["Oui","Non"]],["remarques16","Remarques","t",null,{"ml":true}]],"sub":true},{"id":"f","title":"7. Façade — Nettoyage, hydrofuge et ravalement","fields":[["surface_totale_de_fa_ade0","Surface totale de façade","n","m²"],["surface_nette_a_traiter_sans1","Surface nette à traiter (sans ouvertures)","n","m²"],["nombre_de_fa_ades_concernees2","Nombre de façades concernées","n",""],["orientation3","Orientation","s",["Nord","Sud","Est","Ouest"]],["hauteur_de_fa_ade4","Hauteur de façade","n","m"],["ancien_traitement_hydrofuge5","Ancien traitement hydrofuge","o",["Oui","Non","Inconnu"]],["ancienne_peinture6","Ancienne peinture","o",["Oui","Non"]],["date_du_dernier_ravalement7","Date du dernier ravalement","d"],["type_de_support8","Type de support","s",["Crépi","Enduit","Pierre","Brique","Béton","Autre"]],["type_de_finition9","Type de finition","s",["Grattée","Talochée","Projetée","Lisse","Autre"]],["couleur_existante10","Couleur existante","t"],["etat_general11","État général","o",["Bon","Moyen","Dégradé"]],["presence_de_mousses_ou_d_alg12","Présence de mousses ou d'algues","y"],["presence_de_traces_noires13","Présence de traces noires","y"],["presence_d_algues_rouges14","Présence d'algues rouges","y"],["fissures15","Fissures","y"],["type_de_fissures16","Type de fissures","s",["Horizontales","Verticales","Obliques","En escalier","Faïençage","Autre"]],["localisation_des_fissures17","Localisation des fissures","t"],["largeur_des_fissures18","Largeur des fissures","n","mm"],["longueur_des_fissures19","Longueur des fissures","n","ml"],["presence_de_microfissures20","Présence de microfissures","y"],["presence_de_decollements_m21","Présence de décollements","y",null,{"x":"m²"}],["presence_de_cloques22","Présence de cloques","y"],["presence_d_efflorescences23","Présence d'efflorescences","y"],["presence_de_traces_d_humidit24","Présence de traces d'humidité","y"],["presence_de_remontees_capill25","Présence de remontées capillaires suspectées","y"],["etat_du_soubassement26","État du soubassement","o",["Bon","Moyen","Dégradé"]],["expertise_complementaire_nec27","Expertise complémentaire nécessaire","o",["Oui","Non"]],["recuperateur_d_eau_de_pluie28","Récupérateur d'eau de pluie présent","y"],["remarques29","Remarques","t",null,{"ml":true}],["difficultes_particulieres30","Difficultés particulières","t",null,{"ml":true}]],"inner":"Diagnostic façade"},{"id":"ft","title":"Travaux préconisés","fields":[["methode_de_nettoyage0","Méthode de nettoyage","t"],["nettoyage_de_fa_ade1","Nettoyage de façade","n","m²"],["traitement_antimousse2","Traitement antimousse","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, produit"}],["traitement_hydrofuge_incolor3","Traitement hydrofuge incolore","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, produit"}],["traitement_hydrofuge_colore4","Traitement hydrofuge coloré","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, produit"}],["couleur_hydrofuge5","Couleur hydrofuge","s",["Beige clair","Beige rosé","Beige sable","Blanc cassé","Crème","Grège","Gris clair","Gris moyen","Ivoire","Jaune sable","Ocre clair","Ocre provençal","Rose provençal","Terre cuite","Ton pierre"]],["mise_en_peinture6","Mise en peinture","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, couleur, nombre de couches"}],["reparation_de_fissures7","Réparation de fissures","o",["Oui","Non","À confirmer"],{"x":"txt:Longueur, technique"}],["reprise_d_enduit8","Reprise d'enduit","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, finition"}],["ravalement_complet9","Ravalement complet","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, finition"}],["refection_du_soubassement10","Réfection du soubassement","o",["Oui","Non","À confirmer"],{"x":"txt:Surface"}],["decapage11","Décapage","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, technique"}],["application_d_un_fixateur12","Application d'un fixateur","o",["Oui","Non","À confirmer"],{"x":"txt:Surface, produit"}],["deconnexion_du_recuperateur13","Déconnexion du récupérateur nécessaire","o",["Oui","Non"]],["evacuation_des_dechets14","Évacuation des déchets","o",["Oui","Non"]],["remarques15","Remarques","t",null,{"ml":true}]],"sub":true},{"id":"gu","title":"8. Gouttières, descentes pluviales et zinguerie","fields":[["type_de_gouttiere0","Type de gouttière","s",["Demi-ronde – pendantes","Carrée – pendantes","Anglaise – pendantes","Lyonnaise – pendantes","Moulurée – pendantes","Havraise – rampantes","Nantaise – rampantes","Lavalloise – rampantes","Chéneau"]],["etat_general1","État général","o",["Bon","Moyen","Dégradé"]],["materiau2","Matériau","s",["Zinc","PVC","Aluminium","Cuivre","Acier galvanisé","Autre"]],["dimensions3","Dimensions","n","mm"],["longueur_totale4","Longueur totale","n","ml"],["nombre_de_descentes5","Nombre de descentes","n",""],["longueur_des_descentes6","Longueur des descentes","n","ml"],["diametre_des_descentes7","Diamètre des descentes","n","mm"],["presence_de_fuites8","Présence de fuites","y"],["presence_de_corrosion9","Présence de corrosion","y"],["presence_de_perforations10","Présence de perforations","y"],["presence_de_deformations11","Présence de déformations","y"],["presence_d_obstructions12","Présence d'obstructions","y"],["etat_des_crochets13","État des crochets","o",["Bon","Moyen","Dégradé"]],["etat_des_raccords14","État des raccords","o",["Bon","Moyen","Dégradé"]],["pente_d_evacuation15","Pente d'évacuation","o",["Correcte","Insuffisante","Non vérifiée"]],["evacuation_des_eaux_pluviale16","Évacuation des eaux pluviales","s",["Réseau","Regard","Noue paysagère","Récupérateur","Autre"]],["recuperateur_d_eau_de_pluie17","Récupérateur d'eau de pluie présent","y"],["remarques18","Remarques","t",null,{"ml":true}],["difficultes_particulieres19","Difficultés particulières","t",null,{"ml":true}]],"inner":"Diagnostic gouttières"},{"id":"gt","title":"Travaux préconisés","fields":[["nettoyage_des_gouttieres_ml0","Nettoyage des gouttières","o",["Oui","Non"],{"x":"ml"}],["reparation_de_gouttieres_ml1","Réparation de gouttières","o",["Oui","Non"],{"x":"ml"}],["remplacement_de_gouttieres_m2","Remplacement de gouttières","o",["Oui","Non"],{"x":"ml"}],["depose_des_anciennes_gouttie3","Dépose des anciennes gouttières","o",["Oui","Non"],{"x":"ml"}],["installation_de_nouvelles_go4","Installation de nouvelles gouttières","o",["Oui","Non"],{"x":"ml"}],["remplacement_de_descentes_ml5","Remplacement de descentes","o",["Oui","Non"],{"x":"ml"}],["remplacement_de_crochets_uni6","Remplacement de crochets","o",["Oui","Non"],{"x":"unités"}],["remplacement_de_naissances_u7","Remplacement de naissances","o",["Oui","Non"],{"x":"unités"}],["remplacement_de_coudes_unite8","Remplacement de coudes","o",["Oui","Non"],{"x":"unités"}],["remplacement_de_fonds_de_gou9","Remplacement de fonds de gouttières","o",["Oui","Non"],{"x":"unités"}],["pose_de_crapaudines_unites10","Pose de crapaudines","o",["Oui","Non"],{"x":"unités"}],["pose_de_pare_feuilles_ml11","Pose de pare-feuilles","o",["Oui","Non"],{"x":"ml"}],["reparation_de_cheneaux_ml12","Réparation de chéneaux","o",["Oui","Non"],{"x":"ml"}],["reprise_de_zinguerie_ml13","Reprise de zinguerie","o",["Oui","Non"],{"x":"ml"}],["materiau14","Matériau","s",["Zinc","PVC","Aluminium","Cuivre","Acier galvanisé","Autre"]],["couleur15","Couleur","s",["RAL 3005 (Bordeaux)","RAL 6005 (Vert)","RAL 7016 (Gris anthracite)","RAL 9010 (Blanc)","RAL 1015 (Sable)","RAL 9006 (Gris Alu)","RAL 8017 (Marron)","RAL 7015 (Ardoise)","RAL 9005 (Noir)"]],["deconnexion_du_recuperateur16","Déconnexion du récupérateur nécessaire","o",["Oui","Non"]],["evacuation_des_dechets17","Évacuation des déchets","o",["Oui","Non"]],["remarques18","Remarques","t",null,{"ml":true}]],"sub":true},{"id":"v","title":"9. Ventilation et VMC","fields":[["systeme_existant0","Système existant","s",["Naturel","VMC simple flux","VMC double flux","VMI","Absence de système de ventilation","Autre"]],["annee_d_installation1","Année d'installation","d"],["marque_et_modele2","Marque et modèle","t"],["fonctionnement_constate3","Fonctionnement constaté","o",["Normal","Insuffisant","Hors service","Non vérifié"]],["nombre_de_bouches_d_extracti4","Nombre de bouches d'extraction","n",""],["etat_des_bouches5","État des bouches","o",["Bon","Moyen","Dégradé","Non vérifié"]],["etat_des_gaines6","État des gaines","o",["Bon","Moyen","Dégradé","Non vérifié"]],["etat_du_moteur7","État du moteur","o",["Bon","Moyen","Dégradé","Non vérifié"]],["presence_d_entrees_d_air8","Présence d'entrées d'air","y"],["presence_d_entrees_d_air_obs9","Présence d'entrées d'air obstruées","y"],["debit_d_air_mesure_par_bouch10","Débit d'air mesuré (par bouche)","n","m³/h"],["presence_de_condensation11","Présence de condensation","y"],["presence_de_moisissures12","Présence de moisissures","y"],["presence_de_nuisances_sonore13","Présence de nuisances sonores","y"],["remarques14","Remarques","t",null,{"ml":true}],["difficultes_particulieres15","Difficultés particulières","t",null,{"ml":true}]],"inner":"Diagnostic ventilation/VMC"},{"id":"vt","title":"Travaux préconisés","fields":[["nettoyage_preconise0","Nettoyage préconisé","o",["Oui","Non"]],["remplacement_des_gaines_ml1","Remplacement des gaines","o",["Oui","Non"],{"x":"ml"}],["remplacement_du_moteur2","Remplacement du moteur","o",["Oui","Non"]],["installation_d_un_nouveau_sy3","Installation d'un nouveau système","o",["Oui","Non"]],["type_de_nouveau_systeme_prec4","Type de nouveau système préconisé","s",["Naturel","VMC simple flux","VMC double flux","VMI","Absence de système de ventilation","Autre"]],["marque_et_reference_du_nouve5","Marque et référence du nouveau système","t"],["nombre_de_nouvelles_bouches6","Nombre de nouvelles bouches à installer","n",""],["creation_d_entrees_d_air_qua7","Création d'entrées d'air","o",["Oui","Non"],{"x":"qté"}],["evacuation_des_dechets8","Évacuation des déchets","o",["Oui","Non"]],["remarques9","Remarques","t",null,{"ml":true}]],"sub":true},{"id":"a","title":"10. Autres travaux","fields":[["autres_travaux_preconises0","Autres travaux préconisés","t",null,{"ml":true}]],"inner":"Autres travaux préconisés"},{"id":"l","title":"11. Limites du diagnostic","fields":[["limites_du_diagnostic0","Limites du diagnostic","t",null,{"ml":true}]]}]},
 {id:"general",legacy:true,network:"humidite",title:"Diagnostic général",match:[],sections:[{id:"constat",title:"Constat",fields:[["constat1","Désordre visible","y"],["constat2","Mesure réalisée","y"],["constat3","Cause identifiée","y"]]}]}
];
function templatesFor(company,project,all){
  var txt=((project&&(project.services||[]).join(" "))||(project&&project.service)||"").toLowerCase();
  var own=DIAG_TEMPLATES.filter(function(t){return !t.legacy&&(t.network===company.network||t.network==="*");});
  if(all)return own;
  var m=own.filter(function(t){return t.match.some(function(k){return txt.indexOf(k)>=0;});});
  return m.length?m:own.filter(function(t){return t.network===company.network});
}
function hasV(a){var v=a&&a.v;if(Array.isArray(v)){return v.some(function(r){return r&&typeof r==="object"?Object.keys(r).some(function(k){return r[k]!==""&&r[k]!=null;}):r!==""&&r!=null;});}return v!=null&&v!=="";}
function num(x){var n=parseFloat(String(x==null?"":x).replace(",","."));return isNaN(n)?null:n;}
function dewPoint(t,rh){t=num(t);rh=num(rh);if(t==null||rh==null||rh<=0||rh>100)return null;var a=17.62,b=243.12,g=Math.log(rh/100)+a*t/(b+t);return Math.round(b*g/(a-g)*10)/10;}
function fmtRow(cols,row){return cols.map(function(c){var v=c[2]==="dew"?dewPoint(row.temp,row.hr):row[c[0]];if(v==null||v==="")return "";return c[1]+" : "+(c[2]==="dew"?v.toFixed(1).replace(".",","):String(v));}).filter(Boolean).join(" · ");}
var MENTION_MH="Ce diagnostic est établi à partir des observations et des relevés effectués lors de la visite, dans les limites des zones accessibles et des moyens d'investigation utilisés. Il a pour objectif d'identifier les causes possibles des désordres liés à l'humidité et de proposer des solutions adaptées. Il ne constitue pas un diagnostic immobilier réglementaire ni une expertise exhaustive du bâtiment.";
function techList(tpl){return (tpl&&tpl.auto)?[["tech_rooms","Zones concernées"],["tech_causes","Causes identifiées ou suspectées"],["tech_conclusion","Conclusion du technicien"],["tech_works","Préconisations / travaux"]]:[["tech_observations","Observations générales"],["tech_rooms","Pièces / zones concernées"],["tech_causes","Causes identifiées"],["tech_conclusion","Conclusion du technicien"],["tech_works","Préconisations / travaux"]];}
function autoVals(tpl,ans){
  var zones=[],causes=[],works=[];
  (tpl.sections||[]).forEach(function(sec){sec.fields.forEach(function(f){var a=ans[sec.id+"."+f[0]]||{};if(!hasV(a)||!fieldVisible(sec,f,ans))return;
    var arr=Array.isArray(a.v)?a.v:[a.v],nm=sec.short||sec.title;
    if(f[1]==="Zones concernées")arr.forEach(function(z){if(zones.indexOf(z)<0)zones.push(z);});
    else if(f[1].indexOf("Origine suspectée")===0){var v=arr.filter(function(x){return x!=="Indéterminée";});if(v.length)causes.push("• "+nm+" : "+v.join(", "));}
    else if(f[1]==="Remontées capillaires"&&a.v!=="Non retenues")causes.push("• Remontées capillaires "+String(a.v).toLowerCase());
    else if(["Traitement préconisé","Solution préconisée","Type de ventilation préconisé","Système d'étanchéité préconisé"].indexOf(f[1])>=0){var w=arr.filter(function(x){return x!=="Aucun"&&x!=="Aucune";});if(w.length)works.push("• "+nm+" – "+f[1].replace(" préconisé","").replace("préconisée","")+" : "+w.join(", "));}
    else if(sec.id==="au"&&f[2]==="r"){a.v.forEach(function(r){var l=[r.nat,r.zone?"("+r.zone+")":"",r.qte?r.qte+" "+(r.unit||""):""].filter(Boolean).join(" ");if(l.trim())works.push("• Autres travaux : "+l);});}
  });});
  return {tech_rooms:zones.join(", "),tech_causes:causes.join("\n"),tech_works:works.join("\n")};
}
function fOpt(f){return f[4]||{};}
var BADYES_RE=/humidit|moisissure|fissure|infiltr|fuite|dégrad|degrad|nuisible|condensation|nuisance|obstru|tassement|mousse|lichen|décoll|decoll|cloqu|effritement|salpêtre|salpetre|corrosion|rouille|affaiss|écaill|ecaill|défaut|defaut|vétust|cassé|casse|manquant|encrass|colmat|trace|dégât|désordre|préconis|remplacement|installation|création|creation|nettoyage|réfection|renforcement|expertise|échafaudage|echafaudage|évacuation des déchets|nécessaire|necessaire|traitement|reprise/i;
var PROT_RE=/drain|étanchéité|etancheite|entrées? d'air|bouches? d'extraction|gouttière|gouttiere|descente|écran sous|ecran sous|pare-vapeur|solin|garde-corps|isolation|isolant|ventilation|vmc|regard|puisard/i;
/* Couleur au cas par cas : "bad" (rouge) = peut engendrer des travaux ; "good" (vert) = rien à faire. f[4].tone : "yb" (Oui=travaux) ou "ng" (Non=travaux) pour forcer. */
function yTone(f,v){if(f[2]!=="y"||(v!=="Oui"&&v!=="Non"))return "";var t=fOpt(f).tone;if(!t){var L=String(f[1]||"");if(BADYES_RE.test(L))t="yb";else if(/^(Présence|Existence)/i.test(L)&&PROT_RE.test(L))t="ng";}
  if(t==="yb")return v==="Oui"?"bad":"good";if(t==="ng")return v==="Non"?"bad":"good";return "";}

function extraOn(f,a){var o=fOpt(f);if(!o.x||Array.isArray(a.v)||a.v==null||a.v==="")return false;var opts=f[2]==="o"?f[3]:null;if(f[2]==="y"||(opts&&opts.indexOf("Oui")>=0))return a.v==="Oui";return String(a.v).indexOf("Non")!==0;}
function fieldVisible(sec,f,ans){var d=fOpt(f).dep;if(!d)return true;return ((ans[sec.id+"."+d[0]]||{}).v===d[1]);}
function fmtAns(f,a){var v=a.v;if(!hasV(a))return "";if(f[2]==="m")return v.join(", ");if(f[2]==="r")return v.map(function(r,i){return (i+1)+". "+fmtRow(f[3],r);}).filter(function(x){return /\S\s*$/.test(x.replace(/^\d+\.\s*/,""));}).join("\n");var out=f[2]==="n"?v+" "+(f[3]||""):(f[2]==="d"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):v);if(extraOn(f,a)&&a.x){var x=fOpt(f).x;out+=" — "+a.x+(x.indexOf("txt:")===0?"":" "+x);}return out;}
function AccBox(props){
  var [open,setOpen]=useState(false);
  return React.createElement("div",{style:{border:"1px solid #e3e8ef",borderRadius:12,marginBottom:10,background:"#fff"}},
    React.createElement("div",{onClick:function(){setOpen(!open);},style:{display:"flex",alignItems:"center",gap:10,padding:"13px 14px",cursor:"pointer"}},
      React.createElement("span",{style:{flex:1,fontWeight:700,fontSize:14}},props.title),
      props.count>0&&React.createElement("span",{style:{fontSize:11.5,background:"#E6F1FB",color:"#185FA5",padding:"2px 9px",borderRadius:99,fontWeight:600}},props.count+" renseigné"+(props.count>1?"s":"")),
      React.createElement("span",{style:{fontSize:20,color:"#9aa4b2",lineHeight:1,transform:open?"rotate(90deg)":"none",transition:"transform .15s"}},"›")),
    React.createElement("div",{style:{display:open?"block":"none",padding:"0 14px 12px",borderTop:"1px solid #eef1f6"}},props.children));
}
function SynthWrap(props){
  if(!props.acc)return React.createElement(React.Fragment,null,React.createElement("div",{style:{fontWeight:700,fontSize:13.5,margin:"6px 0 8px"}},"Synthèse du technicien"),props.children);
  var ids=props.tpl.synthSecs||["l"];
  var secs=props.tpl.sections.filter(function(x){return ids.indexOf(x.id)>=0;});
  return React.createElement(AccBox,{title:props.tpl.synthTitle||"11. Synthèse du diagnostic et préconisations",count:0},
    React.createElement("div",{style:{height:10}}),
    props.tpl.auto&&!props.locked&&React.createElement("div",{style:{marginBottom:10}},React.createElement("button",{onClick:props.onRecalc,style:{padding:"6px 12px",borderRadius:9,border:"1px solid #185FA5",background:"#EAF3FF",color:"#185FA5",fontSize:12.5,cursor:"pointer"}},"↻ Recalculer zones, causes et préconisations depuis le diagnostic")),
    props.children,
    secs.map(function(sc){return sc.fields.map(function(lf){return React.createElement("div",{key:sc.id+lf[0],style:fOpt(lf).ml?{}:{}},React.createElement(DiagField,{field:lf,locked:props.locked,value:props.answers[sc.id+"."+lf[0]],onChange:function(v){props.setAns(sc.id+"."+lf[0],v);}}));});}));
}
function MultiDrop(props){
  var st=useState(false),open=st[0],setOpen=st[1],ref=useRef(null),cur=props.value||[],opts=props.options||[];
  useEffect(function(){if(!open)return;function h(e){if(ref.current&&!ref.current.contains(e.target))setOpen(false);}document.addEventListener("mousedown",h);document.addEventListener("touchstart",h);return function(){document.removeEventListener("mousedown",h);document.removeEventListener("touchstart",h);};},[open]);
  function tog(o){props.onChange(cur.indexOf(o)>=0?cur.filter(function(x){return x!==o;}):cur.concat([o]));}
  var label=cur.length?cur.length+" sélectionné"+(cur.length>1?"s":"")+" : "+cur.join(", "):"— Sélectionner —";
  return React.createElement("div",{ref:ref,style:{position:"relative"}},
    React.createElement("button",{type:"button",disabled:props.disabled,onClick:function(){setOpen(!open);},style:{width:"100%",textAlign:"left",padding:"9px 32px 9px 11px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",color:cur.length?"#12263f":"#6b7684",fontSize:13.5,fontFamily:"inherit",cursor:props.disabled?"default":"pointer",position:"relative",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",boxSizing:"border-box"}},label,React.createElement("span",{style:{position:"absolute",right:11,top:"50%",transform:"translateY(-50%)",fontSize:10,color:"#6b7684"}},open?"▲":"▼")),
    open&&React.createElement("div",{style:{position:"absolute",left:0,right:0,top:"calc(100% + 4px)",zIndex:30,background:"#fff",border:"1px solid #d9e0ea",borderRadius:10,boxShadow:"0 8px 24px rgba(20,40,80,.16)",maxHeight:260,overflowY:"auto",padding:6}},
      opts.map(function(o){var on=cur.indexOf(o)>=0;return React.createElement("label",{key:o,style:{display:"flex",alignItems:"center",gap:9,padding:"8px 9px",borderRadius:8,cursor:"pointer",fontSize:13.5,background:on?"#EAF1FA":"transparent",fontWeight:on?600:400}},React.createElement("input",{type:"checkbox",checked:on,onChange:function(){tog(o);},style:{width:16,height:16,margin:0}}),o);})));
}
function DiagField(props){
  var f=props.field,a=props.value||{},locked=props.locked,type=f[2];
  var inp={padding:"8px 10px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:13.5,boxSizing:"border-box",background:locked?"#f5f7fa":"#fff"};
  function put(p){props.onChange(Object.assign({},a,p));}
  var body;
  var _mh=!DOC_F,_L=String(f[1]||""),_big=Array.isArray(f[3])&&f[3].length>4;
  var asSel=_mh&&type==="o"&&(_big||/état de la ventilation existante|emplacement du système/i.test(_L));
  var asDrop=_mh&&type==="m"&&(_big||/zones concern|équipement|désordres|origine|traitement|type de ventilation|emplacement/i.test(_L));
  if(asSel){
    body=React.createElement("select",{disabled:locked,value:a.v||"",onChange:function(e){put({v:e.target.value||null});},style:inp},React.createElement("option",{value:""},"— Sélectionner —"),f[3].map(function(o){return React.createElement("option",{key:o,value:o},o);}));
  }else if(asDrop){
    body=React.createElement(MultiDrop,{value:Array.isArray(a.v)?a.v:[],options:f[3],disabled:locked,onChange:function(n){put({v:n});}});
  }else if(type==="y"||type==="o"){
    body=React.createElement("div",{style:{display:"flex",gap:5,flexWrap:"wrap"}},(type==="o"?f[3]:["Oui","Non","Non vérifié"]).map(function(o){var on=a.v===o,tn=yTone(f,o),col=type==="o"?"#185FA5":tn==="bad"?"#B03A3A":tn==="good"?"#1E6B35":o==="Non vérifié"?"#6b7684":"#185FA5";return React.createElement("button",{key:o,disabled:locked,onClick:function(){put({v:on?null:o});},style:{padding:"5px 12px",borderRadius:999,border:"1px solid "+(on?col:"#d9e0ea"),background:on?col:"#fff",color:on?"#fff":"#4a5565",fontSize:12.5,fontWeight:on?700:500,cursor:locked?"default":"pointer"}},o);}));
  }else if(type==="n"){
    body=React.createElement("div",{style:{display:"flex",gap:6,alignItems:"center"}},React.createElement("input",{type:"number",step:"any",disabled:locked,value:a.v==null?"":a.v,onChange:function(e){put({v:e.target.value===""?null:e.target.value});},style:Object.assign({},inp,{width:120})}),React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},f[3]||""));
  }else if(type==="s"){
    body=React.createElement("select",{disabled:locked,value:a.v||"",onChange:function(e){put({v:e.target.value||null});},style:inp},React.createElement("option",{value:""},"—"),f[3].map(function(o){return React.createElement("option",{key:o,value:o},o);}));
  }else if(type==="m"){
    var cur=Array.isArray(a.v)?a.v:[];
    body=React.createElement("div",{style:{display:"flex",gap:5,flexWrap:"wrap"}},f[3].map(function(o){var on=cur.indexOf(o)>=0;return React.createElement("button",{key:o,disabled:locked,onClick:function(){var n=on?cur.filter(function(x){return x!==o;}):cur.concat([o]);put({v:n});},style:{padding:"5px 11px",borderRadius:999,border:"1px solid "+(on?"#185FA5":"#d9e0ea"),background:on?"#185FA5":"#fff",color:on?"#fff":"#4a5565",fontSize:12.5,fontWeight:on?700:500,cursor:locked?"default":"pointer"}},o);}));
  }else if(type==="r"){
    var rows=Array.isArray(a.v)?a.v:[],cols=f[3],ro=fOpt(f);
    function setRow(i,k,val){var n=rows.map(function(r,j){return j===i?Object.assign({},r,(function(){var o={};o[k]=val;return o;})()):r;});put({v:n});}
    body=React.createElement("div",null,
      rows.map(function(r,i){return React.createElement("div",{key:i,style:{border:"1px solid #e3e8ef",borderRadius:10,padding:"10px 12px",marginBottom:8,background:"#fafbfd"}},
        React.createElement("div",{style:{display:"flex",justifyContent:"space-between",marginBottom:6,fontSize:12.5,color:"#6b7684"}},React.createElement("span",null,(ro.title||"Ligne")+" "+(i+1)),!locked&&React.createElement("button",{onClick:function(){put({v:rows.filter(function(_,j){return j!==i;})});},style:{border:"none",background:"transparent",cursor:"pointer",fontSize:14}},"🗑️")),
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8}},cols.map(function(c){var lab=React.createElement("div",{style:{fontSize:11,color:"#6b7684",marginBottom:2}},c[1]);
          var inpEl;
          if(c[2]==="dew"){var dp=dewPoint(r.temp,r.hr);inpEl=React.createElement("div",{style:{padding:"8px 0",fontSize:13.5,fontWeight:600}},dp==null?"—":dp.toFixed(1).replace(".",",")+" °C");}
          else if(c[2]==="s")inpEl=React.createElement("select",{disabled:locked,value:r[c[0]]||"",onChange:function(e){setRow(i,c[0],e.target.value);},style:Object.assign({},inp,{width:"100%"})},React.createElement("option",{value:""},"Sélectionner"),c[3].map(function(o){return React.createElement("option",{key:o,value:o},o);}));
          else inpEl=React.createElement("input",{type:c[2]==="n"?"number":"text",step:"any",disabled:locked,value:r[c[0]]==null?"":r[c[0]],onChange:function(e){setRow(i,c[0],e.target.value);},style:Object.assign({},inp,{width:"100%"})});
          return React.createElement("div",{key:c[0]},lab,inpEl);})));}),
      !locked&&React.createElement("button",{onClick:function(){put({v:rows.concat([{}])});},style:{width:"100%",padding:"9px",borderRadius:10,border:"1px dashed #9aa4b2",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565"}},"+ "+(ro.add||"Ajouter")));
  }else if(type==="d"){
    body=React.createElement("input",{type:"date",disabled:locked,value:a.v||"",onChange:function(e){put({v:e.target.value||null});},style:Object.assign({},inp,{width:200})});
  }else if(fOpt(f).ml){
    body=React.createElement("textarea",{rows:2,disabled:locked,value:a.v||"",onChange:function(e){put({v:e.target.value});},style:Object.assign({},inp,{width:"100%",minHeight:56,resize:"vertical",fontFamily:"inherit",lineHeight:1.45})});
  }else{
    body=React.createElement("input",{disabled:locked,value:a.v||"",onChange:function(e){put({v:e.target.value});},style:Object.assign({},inp,{width:"100%"})});
  }
  var ex=null;
  if(extraOn(f,a)){var xo=fOpt(f).x,isT=xo.indexOf("txt:")===0;
    ex=isT?React.createElement("input",{disabled:locked,value:a.x||"",placeholder:xo.slice(4),onChange:function(e){put({x:e.target.value});},style:Object.assign({},inp,{width:"100%",marginTop:6,fontSize:13})})
    :React.createElement("div",{style:{display:"flex",gap:5,alignItems:"center",marginTop:6}},React.createElement("input",{type:"number",step:"any",disabled:locked,value:a.x==null?"":a.x,onChange:function(e){put({x:e.target.value===""?null:e.target.value});},style:Object.assign({},inp,{width:90,fontSize:13})}),React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},xo));}
  return React.createElement("div",{style:{padding:"8px 0",borderBottom:"1px solid #f3f5f9"}},
    React.createElement("div",{style:{fontSize:13,fontWeight:600,color:"#12263f",marginBottom:5}},f[1]),body,ex);
}
function StagePhotos(props){
  var p=props.project,[st,setSt]=useState(p.stage);
  return React.createElement("div",{style:{marginTop:12,paddingTop:10,borderTop:"1px solid #eef1f6"}},
    React.createElement("div",{style:{display:"flex",gap:5,flexWrap:"wrap",marginBottom:2}},PROJECT_STAGES.map(function(s){var on=st===s[0];return React.createElement("button",{key:s[0],onClick:function(){setSt(s[0]);},style:{padding:"3px 10px",borderRadius:999,border:"1px solid "+(on?props.net.color:"#e3e8ef"),background:on?props.net.light:"#fff",color:on?props.net.color:"#6b7684",fontSize:11.5,cursor:"pointer",fontWeight:on?700:500}},stageLabel(s[0]));})),
    React.createElement(PhotoGallery,{key:st,company:props.company,net:props.net,author:props.author,contactId:props.contactId,projectId:p.id,moment:st}));
}
function DiagSynthesis(props){setDocNet((props.company||{}).network);
  var d=props.diag,tpl=props.tpl,net=props.net,company=props.company;
  var [photos,setPhotos]=useState(null),[urls,setUrls]=useState({}),ref=useRef(null);
  useEffect(function(){dbSelect("project_photos","diagnostic_id=eq."+d.id+"&order=created_at.asc").then(async function(r){setPhotos(r);var m={};await Promise.all(r.map(async function(p){m[p.id]=await signedUrl(p.path);}));setUrls(m);}).catch(function(){setPhotos([]);});},[d.id]);
  var ans=d.answers||{};
  var alerts=[],blocks=[];
  (tpl?tpl.sections:[]).forEach(function(sec){
    var rows=[],missing=0;
    sec.fields.forEach(function(f){if(!fieldVisible(sec,f,ans))return;var a=ans[sec.id+"."+f[0]]||{};var has=hasV(a);
      if(!has&&!a.c){missing++;return;}
      var val=has?fmtAns(f,a):"—";
      if(yTone(f,a.v)==="bad")alerts.push(f[1]+(a.c?" ("+a.c+")":""));
      rows.push({label:f[1],val:val,c:a.c,type:f[2],v:a.v,tone:yTone(f,a.v)});});
    blocks.push({sec:sec,rows:rows,missing:missing});
  });
  var tech=techList(tpl).filter(function(t){return d[t[0]];});
  function print(){
    var w=window.open("","_blank");if(!w)return;
    w.document.write("<html><head><title>Synthèse "+dw("one")+"</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#12263f;font-size:13px}h2,h3,h4{margin:14px 0 6px}table{width:100%;border-collapse:collapse}td{padding:5px 8px;border-bottom:1px solid #e3e8ef;vertical-align:top}img{max-width:180px;max-height:140px;border-radius:6px;margin:4px}.noprint{display:none}</style></head><body>"+ref.current.innerHTML+"</body></html>");
    w.document.close();setTimeout(function(){w.focus();w.print();},600);
  }
  var th={fontSize:13,padding:"6px 8px",borderBottom:"1px solid #eef1f6",verticalAlign:"top"};
  return React.createElement("div",null,
    React.createElement("div",{ref:ref},
      React.createElement("div",{style:{margin:"0 0 4px",fontSize:15,fontWeight:700}},"Synthèse — "+(d.label||(tpl?tpl.title:dw("One")))),
      React.createElement("div",{style:{fontSize:12.5,color:"#6b7684",marginBottom:12}},[(tpl?tpl.title:""),(props.project?"Projet : "+props.project.title+(props.project.reference?" ("+props.project.reference+")":""):""),"Créé le "+fmtDT(d.created_at),d.tech_author?"Technicien : "+d.tech_author:"",d.status==="valide"?"✔ Validé le "+fmtDT(d.validated_at)+(d.validated_by?" par "+d.validated_by:""):"Brouillon (non validé)"].filter(Boolean).join(" · ")),
      blocks.every(function(b){return b.rows.length===0;})&&React.createElement("div",{style:{color:"#9aa4b2",fontSize:13,marginBottom:12}},"Aucune réponse saisie dans le formulaire."),
      blocks.filter(function(b){return b.rows.length>0;}).map(function(b){return React.createElement("div",{key:b.sec.id,style:{marginBottom:14}},
        React.createElement("h3",{style:{fontSize:14.5,margin:"0 0 4px",color:net.color}},b.sec.title),
        b.rows.length?React.createElement("table",{style:{width:"100%",borderCollapse:"collapse"}},React.createElement("tbody",null,b.rows.map(function(r,i){return React.createElement("tr",{key:i},React.createElement("td",{style:Object.assign({},th,{width:"48%",color:"#4a5565"})},r.label),React.createElement("td",{style:th},React.createElement("b",{style:{whiteSpace:"pre-wrap",color:r.tone==="bad"?"#B03A3A":r.tone==="good"?"#1E6B35":r.v==="Non vérifié"?"#6b7684":"#12263f"}},r.val),r.c?React.createElement("div",{style:{fontSize:12.5,color:"#4a5565",marginTop:2}},r.c):null));}))):React.createElement("div",{style:{fontSize:12.5,color:"#9aa4b2"}},"Aucune donnée saisie."),
        b.missing>0&&b.rows.length>0&&React.createElement("div",{style:{fontSize:11.5,color:"#9aa4b2",marginTop:3}},b.missing+" champ"+(b.missing>1?"s":"")+" non renseigné"+(b.missing>1?"s":"")),
        (photos||[]).filter(function(p){return p.moment==="diag:"+b.sec.id;}).length>0&&React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}},(photos||[]).filter(function(p){return p.moment==="diag:"+b.sec.id;}).map(function(p){return urls[p.id]?React.createElement("div",{key:p.id},React.createElement("img",{src:urls[p.id],style:{width:150,height:110,objectFit:"cover",borderRadius:8}}),p.caption&&React.createElement("div",{style:{fontSize:11,color:"#6b7684"}},p.caption)):null;})));}),
      tech.length>0&&React.createElement("div",{style:{marginBottom:14}},React.createElement("h3",{style:{fontSize:14.5,margin:"0 0 4px",color:net.color}},"Synthèse du technicien"),tech.map(function(t){return React.createElement("div",{key:t[0],style:{marginBottom:8}},React.createElement("div",{style:{fontSize:11.5,color:"#6b7684",textTransform:"uppercase"}},t[1]),React.createElement("div",{style:{fontSize:13.5,whiteSpace:"pre-wrap"}},d[t[0]]));})),
      d.ai_suggestion&&d.ai_status==="acceptee"&&React.createElement("div",{style:{marginBottom:14,padding:"10px 12px",border:"1px dashed #9aa4b2",borderRadius:10}},React.createElement("div",{style:{fontSize:11.5,color:"#5B50C9",fontWeight:700,marginBottom:4}},"Suggestion IA retenue par le technicien"),React.createElement("div",{style:{fontSize:13.5,whiteSpace:"pre-wrap"}},d.ai_suggestion)),
      (photos||[]).filter(function(p){return p.moment==="diag:general"||p.moment==="diagnostic";}).length>0&&React.createElement("div",null,React.createElement("h3",{style:{fontSize:14.5,margin:"0 0 6px",color:net.color}},"Photos de synthèse"),React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},(photos||[]).filter(function(p){return p.moment==="diag:general"||p.moment==="diagnostic";}).map(function(p){return urls[p.id]?React.createElement("img",{key:p.id,src:urls[p.id],style:{width:150,height:110,objectFit:"cover",borderRadius:8}}):null;})))));
}

function escH(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function imgToDataUrl(url,maxPx,q){return fetch(url).then(function(r){return r.blob();}).then(function(b){return new Promise(function(res){var im=new Image(),u=URL.createObjectURL(b);im.onload=function(){var r=Math.min(1,maxPx/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL("image/jpeg",q));};im.onerror=function(){res(null);};im.src=u;});}).catch(function(){return null;});}
async function buildDiagnosticHtml(d,tpl,project,contact,company,net,expSec,settings,inline){setDocNet(company.network);
  var photos=[];try{photos=await dbSelect("project_photos","diagnostic_id=eq."+d.id+"&order=created_at.asc");}catch(e){}
  var urls={};await Promise.all(photos.map(async function(p){var u=await signedUrl(p.path,expSec);urls[p.id]=(inline&&u)?(await imgToDataUrl(u,900,0.72)):u;}));
  var info=mergedInfo(settings,company),logo=(settings&&settings.logo)||DEFAULT_LOGOS[company.network];
  var ans=d.answers||{},col=net.color;
  function photosHtml(mom){var l=photos.filter(function(p){return mom.indexOf(p.moment)>=0&&urls[p.id];});if(!l.length)return "";return "<div class='ph'>"+l.map(function(p){return "<figure><img src='"+urls[p.id]+"'/>"+(p.caption?"<figcaption>"+escH(p.caption)+"</figcaption>":"")+"</figure>";}).join("")+"</div>";}
  var mainSec=null,mainShown=false;
  var secs=(tpl?tpl.sections:[]).map(function(sec){if(!sec.sub){mainSec=sec;mainShown=false;}
    var big=tpl.sections.reduce(function(n,x){return n+x.fields.length;},0)>60;
    var fl=(big?sec.fields.filter(function(f){var a=ans[sec.id+"."+f[0]]||{};return hasV(a)||a.c;}):sec.fields).filter(function(f){return fieldVisible(sec,f,ans);});
    if(big&&!fl.length&&!photosHtml(["diag:"+sec.id]))return "";
    var rows=fl.map(function(f){var a=ans[sec.id+"."+f[0]]||{};var v=fmtAns(f,a);
      var tn=yTone(f,a.v),cls=tn==="bad"?"oui":tn==="good"?"ok":a.v==="Non vérifié"?"nv":"";
      if(fOpt(f).ml||f[2]==='r'||f[2]==='m')return "<tr><td colspan='3' style='padding:6px 8px'><div style='color:#4a5565;margin-bottom:3px'>"+escH(f[1])+"</div><div style='font-weight:400;white-space:pre-wrap;word-break:break-word;border:1px solid #e3e8ef;border-radius:6px;padding:6px 8px'>"+escH(v)+"</div></td></tr>";
      return "<tr><td class='l'>"+escH(f[1])+"</td><td class='v "+cls+"'>"+escH(v)+"</td><td class='c'>"+escH(a.c||"")+"</td></tr>";}).join("");
    var pre=(sec.sub&&!mainShown&&mainSec)?"<h3>"+escH(mainSec.title)+"</h3>":"";mainShown=true;
    return pre+"<"+(sec.sub?"h4":"h3")+">"+escH(sec.title)+"</"+(sec.sub?"h4":"h3")+"><table>"+rows+"</table>"+photosHtml(["diag:"+sec.id]);
  }).join("");
  var tech=techList(tpl).map(function(t){return "<div class='tb'><div class='tl'>"+t[1]+"</div><div class='tv'>"+(escH(d[t[0]])||"&nbsp;")+"</div></div>";}).join("");
  var ai=(d.ai_suggestion&&d.ai_status==="acceptee")?"<h3>Suggestion IA retenue par le technicien</h3><div class='tb'><div class='tv'>"+escH(d.ai_suggestion)+"</div></div>":"";
  var css="@page{size:A4 portrait;margin:14mm}body{margin:0;background:#f3f5f9}.page{font-family:Arial,Helvetica,sans-serif;color:#12263f;font-size:13px;max-width:794px;margin:18px auto;background:#fff;padding:36px 42px;box-sizing:border-box;line-height:1.4}"
  +"@media print{body{background:#fff}.page{margin:0;max-width:none;padding:0}}"
  +".page .top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2px solid "+col+";padding-bottom:12px;margin-bottom:14px}.page .logo img{max-height:84px;max-width:240px;display:block}.page .logo .nologo{font-size:20px;font-weight:700;color:"+col+"}.page .co{text-align:right;font-size:12px;line-height:1.55}.page .co b{font-size:13px}"
  +".page h1{font-size:21px;margin:0 0 2px;color:"+col+"}.page .sub{font-size:13px;font-weight:700}.page .ed{color:#6b7684;margin-bottom:12px}"
  +".page .cl{border:1px solid #d9e0ea;border-radius:8px;padding:10px 14px;display:grid;grid-template-columns:1fr 1fr;gap:4px 22px;margin-bottom:6px}.page .cl b{color:#6b7684;font-weight:600}"
  +".page h4{font-size:13.5px;margin:10px 0 2px;padding:4px 8px;background:#EAF3FF;color:#185FA5}.page h3{font-size:14.5px;margin:16px 0 4px;padding:5px 8px;background:"+net.light+";color:"+col+";border-left:4px solid "+col+"}.page table{width:100%;border-collapse:collapse}.page td{padding:4px 8px;border-bottom:1px solid #e3e8ef;vertical-align:top}.page td.l{width:36%;color:#4a5565}.page td.v{width:34%;min-width:150px;font-weight:700}.page td.v.oui{color:#B03A3A}.ok{color:#1E6B35}.page td.v.nv{color:#6b7684;font-weight:400}.page td.c{color:#4a5565}"
  +".page .tb{margin:6px 0}.page .tl{font-size:11px;color:#6b7684;text-transform:uppercase}.page .tv,.page td.c{overflow-wrap:anywhere}.page .tv{min-height:34px;max-width:100%;box-sizing:border-box;border:1px solid #d9e0ea;border-radius:6px;padding:6px 8px;white-space:pre-wrap}.page .ph{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.page figure{margin:0;width:170px}.page figure img{width:170px;height:125px;object-fit:cover;border-radius:6px}.page figcaption{font-size:10px;color:#6b7684}.page .sig{display:flex;gap:30px;margin-top:28px}.page .sig div{flex:1;border-top:1px solid #12263f;padding-top:4px;font-size:10.5px;color:#4a5565}";
  var coLines=[info.address,info.phone?"Tél. : "+info.phone:"",info.email,info.siret?"SIRET : "+info.siret:"",info.vat?"N° TVA : "+info.vat:"",info.website].filter(Boolean).map(escH).join("<br/>");
  var cname=info.name||company.name;
  var clientName=(((contact.civility||"")+" "+contactName(contact)).trim());
  var cl=[["Client",clientName+(contact.is_b2b&&contact.company_name?" – "+contact.company_name:"")],["Adresse",[contact.address,contact.postal_code,contact.city].filter(Boolean).join(", ")],["Téléphone",contact.mobile||contact.phone||""],["E-mail",contact.email||""],(project?["Projet",(project.reference?project.reference+" – ":"")+project.title]:((contact.services&&contact.services.length)?["Prestations",contact.services.join(", ")]:["Diagnostic",d.label||""])),[d.commercial_name?"Commercial":"Technicien",d.commercial_name||d.tech_author||""],["Date et heure",fmtDT(d.created_at)]];
  if(contact.is_b2b){cl.push(["SIRET",contact.siret||""]);if(contact.vat_number)cl.push(["N° TVA",contact.vat_number]);}
  var html="<!doctype html><html><head><meta charset='utf-8'><title>"+dw("rapport")+" "+escH(d.label||"")+"</title><style>"+css+"</style></head><body><div class='page'>"
  +"<div class='top'><div class='logo'>"+(logo?"<img src='"+logo+"'/>":"<div class='nologo'>"+escH(cname)+"</div>")+"</div><div class='co'><b>"+escH(cname)+"</b><br/>"+coLines+"</div></div>"
  +"<h1>"+dw("rapport")+"</h1><div class='sub'>"+escH(d.label||(tpl?tpl.title:""))+(d.label&&tpl?" · "+escH(tpl.title):"")+"</div><div class='ed'>Édité le "+new Date().toLocaleDateString("fr-FR")+"</div>"
  +"<div class='cl'>"+cl.map(function(x){return "<div><b>"+x[0]+" : </b>"+escH(x[1])+"</div>";}).join("")+"</div>"
  +secs+"<h3>"+(tpl&&tpl.auto?"Synthèse et préconisations":"Synthèse du technicien")+"</h3>"+tech+photosHtml(["diag:general","diagnostic"])+ai+(company.network==="humidite"?"<div class='tb' style='margin-top:12px'><div class='tv' style='min-height:0;font-size:10.5px;color:#4a5565;border-style:dashed'>"+escH(MENTION_MH)+"</div></div>":"")
  +"<div class='sig'><div>Technicien (nom, date, signature)</div><div>Client (« lu et pris connaissance »)</div></div></div></body></html>";
  return html;
}
function loadHtml2PdfIn(win){return win.html2pdf?Promise.resolve(win.html2pdf):new Promise(function(res,rej){var sc=win.document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";sc.onload=function(){res(win.html2pdf);};sc.onerror=function(){rej(new Error("Impossible de charger le générateur de PDF."));};win.document.head.appendChild(sc);});}
async function htmlToPdfBase64(html){
  // Rendu dans une iframe isolée (sans le CSS de l'application) pour un PDF fidèle
  var fr=document.createElement("iframe");fr.style.cssText="position:fixed;left:-10000px;top:0;width:703px;height:1000px;border:0;visibility:hidden";
  document.body.appendChild(fr);
  try{
    var d=fr.contentDocument;d.open();d.write(html);d.close();
    var st=d.createElement("style");st.textContent=".page{margin:0!important;max-width:none!important;padding:0!important;width:703px!important;box-sizing:border-box}body{background:#fff!important;margin:0}";d.head.appendChild(st);
    var lib=await loadHtml2PdfIn(fr.contentWindow);
    var opt=fr.contentWindow.JSON.parse(JSON.stringify({margin:[12,12,14,12],image:{type:"jpeg",quality:0.85},html2canvas:{scale:1.6,useCORS:true,backgroundColor:"#ffffff"},jsPDF:{unit:"mm",format:"a4",orientation:"portrait"},pagebreak:{mode:["css","legacy"],avoid:["tr","figure",".tb","h3",".sig",".cl"]}}));
    var uri=await lib().set(opt).from(d.querySelector(".page")).outputPdf("datauristring");
    return String(uri).split("base64,")[1];
  }finally{document.body.removeChild(fr);}
}
async function printDiagnostic(d,tpl,project,contact,company,net,settings){
  var w=window.open("","_blank");if(!w){alert("Autorisez l'ouverture de fenêtres pour imprimer.");return;}
  w.document.write("<p style='font-family:Arial;padding:30px'>Préparation du document…</p>");
  var html=await buildDiagnosticHtml(d,tpl,project,contact,company,net,3600,settings,false);
  w.document.open();w.document.write(html);w.document.close();
  var imgs=Array.prototype.slice.call(w.document.images),pending=imgs.length,done=false;
  function go(){if(done)return;done=true;w.focus();w.print();}
  if(!pending)setTimeout(go,300);else{imgs.forEach(function(im){if(im.complete){if(--pending===0)go();}else{im.onload=im.onerror=function(){if(--pending===0)go();};}});setTimeout(go,6000);}
}

/* ===================== FIN PHASE 2 ===================== */

function CompanyView(props){
  var company=props.company,leads=props.leads,setLeads=props.setLeads,onLogout=props.onLogout,companies=props.companies||INIT_COMPANIES;
  var net=NETWORKS[company.network],statuses=getStatuses(company.id);
  var [activeTab,setActiveTab]=useState("dashboard"),[navOpen,setNavOpen]=useState(false),[openContact,setOpenContact]=useState(null);
  async function convertLead(l){try{var r=await ensureContactFromLead(company,l,company.name);setPanel(null);setOpenContact(r.contact.id);setActiveTab("contacts");}catch(e){alert("Erreur : "+e.message);}}
  var [filter,setFilter]=useState("tous"),[search,setSearch]=useState("");
  var [dateFrom,setDateFrom]=useState(""),[dateTo,setDateTo]=useState("");
  var [panel,setPanel]=useState(null),[groupByDept,setGroupByDept]=useState(false);
  var [sortDesc,setSortDesc]=useState(true),[page,setPage]=useState(1);
  var myLeads=useMemo(function(){return leads.filter(function(l){return l.companyId===company.id;});},[leads,company.id]);
  var shown=useMemo(function(){
    var filtered=myLeads.filter(function(l){
      var matchStatus=filter==="spam"?l.status==="spam":filter==="tous"?l.status!=="spam":l.status===filter;
      var q=search.toLowerCase();
      var matchSearch=!q||[l.firstName,l.lastName,l.email,l.phone,l.city,l.zip,l.message,l.campaign].some(function(v){return(v||"").toLowerCase().includes(q);});
      var lDate=parseLeadDate(l.importedAt);
      var matchFrom=!dateFrom||!lDate||lDate>=new Date(dateFrom);
      var matchTo=!dateTo||!lDate||lDate<=new Date(dateTo+"T23:59:59");
      return matchStatus&&matchSearch&&matchFrom&&matchTo;
    });
    filtered.sort(function(a,b){var da=parseLeadDate(a.importedAt)||new Date(0),db=parseLeadDate(b.importedAt)||new Date(0);return sortDesc?db-da:da-db;});
    return filtered;
  },[myLeads,filter,search,dateFrom,dateTo,sortDesc]);
  useEffect(function(){setPage(1);},[filter,search,dateFrom,dateTo,sortDesc,groupByDept]);
  var totalPages=Math.max(1,Math.ceil(shown.length/PAGE_SIZE));
  var paginated=shown.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
  var counts=useMemo(function(){var r={tous:myLeads.filter(function(l){return l.status!=="spam";}).length};statuses.forEach(function(s){r[s.key]=myLeads.filter(function(l){return l.status===s.key;}).length;});return r;},[myLeads,statuses]);
  async function saveLeadUpdate(id,status,note){await dbUpdate("leads","id=eq."+id,{status:status,note:note});setLeads(function(prev){return prev.map(function(l){return l.id===id?Object.assign({},l,{status:status,note:note}):l;});});}
  function changePage(p){if(p>=1&&p<=totalPages){setPage(p);window.scrollTo(0,0);}}
  var kpi=useMemo(function(){
    var now=new Date(),m0=new Date(now.getFullYear(),now.getMonth(),1),m1=new Date(now.getFullYear(),now.getMonth()-1,1);
    var d30=new Date(now.getTime()-30*864e5),d60=new Date(now.getTime()-60*864e5);
    var valid=myLeads.filter(function(l){return l.status!=="spam";});
    var cMonth=0,cPrev=0,c30=0,c60=0,nouveaux=0,signes=0;
    valid.forEach(function(l){var d=parseLeadDate(l.importedAt);if(l.status==="nouveau")nouveaux++;if(l.status==="signe")signes++;if(!d)return;if(d>=m0)cMonth++;else if(d>=m1)cPrev++;if(d>=d30)c30++;else if(d>=d60)c60++;});
    function delta(a,b){return b>0?Math.round((a-b)/b*100):null;}
    return{month:cMonth,monthD:delta(cMonth,cPrev),d30:c30,d30D:delta(c30,c60),nouveaux:nouveaux,rate:valid.length?Math.round(signes/valid.length*100):0,signes:signes};
  },[myLeads]);
  var card={background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6"};
  function kpiCard(icon,bg,label,value,d,suffix){
    return React.createElement("div",{key:label,style:Object.assign({},card,{padding:"16px 18px",display:"flex",alignItems:"center",gap:14,flex:"1 1 200px",minWidth:190})},
      React.createElement("div",{style:{width:46,height:46,borderRadius:"50%",background:bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:21,flexShrink:0}},icon),
      React.createElement("div",{style:{minWidth:0}},
        React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},label),
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}},
          React.createElement("span",{style:{fontSize:26,fontWeight:700,color:"#12263f",lineHeight:1.2}},value+(suffix||"")),
          d!==null&&d!==undefined&&React.createElement("span",{style:{fontSize:11.5,fontWeight:600,padding:"2px 8px",borderRadius:8,background:d>=0?"#E3F6E8":"#FDECEC",color:d>=0?"#1E7B3A":"#B03A3A"}},(d>=0?"↑ +":"↓ ")+d+" %"))));
  }
  var pill=function(active,color,bg){return{padding:"7px 15px",borderRadius:999,border:"1px solid "+(active?color:"#e3e8ef"),background:active?bg:"#fff",color:active?color:"#5b6573",fontSize:13,cursor:"pointer",fontWeight:active?600:400,transition:"all .15s"};};
  var ghost={padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500};
  var initials=company.name.replace(/[^A-Za-z0-9]/g,"").slice(0,2).toUpperCase();
  var navItems=[["dashboard","🏠","Tableau de bord"],["leads","👥","Leads"],["ca","💶","CA Facturé"],["contacts","🩺","Contacts & diagnostics"],["stats","📊","Source de contacts"]];
  var curNav=navItems.find(function(t){return t[0]===activeTab;})||navItems[0];
  var ghost2={padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"};
  return React.createElement("div",{style:{minHeight:"100vh",display:"flex",background:"linear-gradient(180deg,#eef3fa 0%,#f7f9fc 40%)",fontSize:14,color:"#1a2433"}},
    React.createElement("style",null,MOBILE_CSS+DOFE_CSS+ADMIN_THEME_CSS+SIDEBAR_CSS+".dl-row{transition:background .12s}.dl-row:hover{background:#f6f9fd}.dl-act:hover{filter:brightness(.95)}"),
    React.createElement(SideNav,{items:navItems,active:activeTab,onChange:setActiveTab,open:navOpen,onClose:function(){setNavOpen(false);}}),
    React.createElement("div",{style:{flex:1,minWidth:0}},
      React.createElement("div",{className:"dl-hdr",style:{background:"rgba(255,255,255,.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid #e9edf3",padding:"12px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50,gap:10,flexWrap:"wrap"}},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:12}},
          React.createElement("button",{className:"dl-burger",onClick:function(){setNavOpen(true);},style:{border:"1px solid #e3e8ef",background:"#fff",borderRadius:9,padding:"6px 11px",fontSize:16,cursor:"pointer"}},"☰"),
          React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"7px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff"}},React.createElement("span",{style:{width:9,height:9,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:600}},company.name),React.createElement("span",{style:{fontSize:11.5,background:net.light,color:net.color,padding:"2px 9px",borderRadius:999}},net.label))),
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},
          React.createElement("button",{onClick:onLogout,style:ghost2},"Déconnexion"),
          React.createElement("div",{className:"dl-hav",title:company.name,style:{width:38,height:38,borderRadius:"50%",background:net.color,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13}},initials))),
      React.createElement("div",{className:"dl-admin",style:{maxWidth:1500,margin:"0 auto",padding:"22px 24px 40px"}},
      activeTab==="dashboard"&&React.createElement(CompanyDashboard,{company:company,net:net,myLeads:myLeads,go:setActiveTab,onOpen:function(l){setPanel(l);}}),
      activeTab==="contacts"&&React.createElement(ContactsModule,{canEdit:true,company:company,author:company.name,openId:openContact,onOpened:function(){setOpenContact(null);}}),
      React.createElement("div",{style:{display:activeTab==="ca"?"block":"none"}},React.createElement(CAView,{company:company,companies:companies})),
      React.createElement("div",{style:{display:activeTab==="stats"?"block":"none"}},React.createElement(LeadsStatsView,{company:company,net:net})),
      activeTab==="leads"&&React.createElement("div",null,
        React.createElement("div",{style:Object.assign({},card,{padding:16,marginBottom:16})},
          React.createElement("div",{style:{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",marginBottom:14}},
            React.createElement("input",{value:search,onChange:function(e){setSearch(e.target.value);},placeholder:"🔍  Rechercher un lead (nom, téléphone, e-mail, ville, CP…)",style:Object.assign({},inp,{flex:"2 1 260px",padding:"11px 14px",borderRadius:10,fontSize:14,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
            React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6,flex:"1 1 280px"}},
              React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},"Du"),
              React.createElement("input",{type:"date",value:dateFrom,onChange:function(e){setDateFrom(e.target.value);},style:Object.assign({},inp,{flex:1,padding:"10px 10px",borderRadius:10,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
              React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},"au"),
              React.createElement("input",{type:"date",value:dateTo,onChange:function(e){setDateTo(e.target.value);},style:Object.assign({},inp,{flex:1,padding:"10px 10px",borderRadius:10,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
              (dateFrom||dateTo)&&React.createElement("button",{onClick:function(){setDateFrom("");setDateTo("");},style:Object.assign({},ghost,{padding:"8px 10px"})},"✕")),
            React.createElement("button",{onClick:function(){setGroupByDept(function(v){return!v;});},style:Object.assign({},ghost,{borderColor:groupByDept?net.color:"#e3e8ef",background:groupByDept?net.light:"#fff",color:groupByDept?net.color:"#4a5565",whiteSpace:"nowrap"})},"📍 "+(groupByDept?"Groupé par dpt":"Grouper par dpt"))),
          React.createElement("div",{style:{display:"flex",justifyContent:"flex-end",marginBottom:10}},React.createElement("button",{onClick:function(){exportCSV(myLeads,company.name);},style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"⬇ Exporter")),
          mobFilterSel(filter,setFilter,statuses,typeof counts!=="undefined"?counts:null,net),React.createElement("div",{className:"dl-chips",style:{display:"flex",gap:8,flexWrap:"wrap"}},
            React.createElement("button",{onClick:function(){setFilter("tous");},style:pill(filter==="tous",net.color,net.light)},"Tous ("+counts.tous+")"),
            statuses.map(function(s){return React.createElement("button",{key:s.key,onClick:function(){setFilter(s.key);},style:pill(filter===s.key,s.color,s.bg)},s.label+" ("+(counts[s.key]||0)+")");}))),
        myLeads.length===0
          ? React.createElement("div",{style:Object.assign({},card,{textAlign:"center",padding:60,color:"#6b7684"})},React.createElement("div",{style:{fontSize:34,marginBottom:10}},"📭"),React.createElement("div",{style:{fontWeight:600,marginBottom:4,color:"#12263f"}},"Aucun lead pour le moment"),React.createElement("div",{style:{fontSize:13}},"Les nouveaux leads apparaîtront ici dès leur arrivée."))
          : React.createElement(React.Fragment,null,React.createElement(LeadsTable,{leads:paginated,net:net,companyId:company.id,onPanel:function(l){setPanel(l);},groupByDept:groupByDept,sortDesc:sortDesc,onToggleSort:function(){setSortDesc(function(v){return!v;});}}),React.createElement(Pagination,{page:page,total:shown.length,pageSize:PAGE_SIZE,onChange:changePage,color:net.color}))
      )
      )
    ),
    panel&&React.createElement(LeadPanel,{lead:panel,color:net.color,companyId:company.id,onConvert:convertLead,onClose:function(){setPanel(null);},onSave:saveLeadUpdate})
  );
}

function GSheetSyncPanel(props){
  var leads=props.leads,setLeads=props.setLeads,companies=props.companies,grouped=props.grouped,setMsg=props.setMsg;
  var [syncing,setSyncing]=useState(false);
  var [progress,setProgress]=useState(null);
  var [selTabs,setSelTabs]=useState(Object.keys(GSHEET_TAB_MAP));

  async function syncAll(){
    setSyncing(true);setProgress("Connexion au Google Sheet…");
    var totalNew=0,errors=[];
    for(var i=0;i<selTabs.length;i++){
      var tabName=selTabs[i];
      var coId=GSHEET_TAB_MAP[tabName];
      var co=companies.find(function(c){return c.id===coId;});
      if(!co)continue;
      setProgress("Lecture onglet '"+tabName+"'… ("+(i+1)+"/"+selTabs.length+")");
      try{
        var rows=await fetchGSheetTab(tabName);
        var parsed=parseGSheetRows(rows);
        if(!parsed.length)continue;
        var existing=leads.filter(function(l){return l.companyId===coId;}),existingKeys={};
        existing.forEach(function(l){if(l.phone)existingKeys[l.phone.replace(/\s/g,"")]=true;if(l.email)existingKeys[l.email.toLowerCase().trim()]=true;});
        var newLeads=parsed.filter(function(l){var phone=(l.phone||"").replace(/\s/g,""),email=(l.email||"").toLowerCase().trim();if(phone&&existingKeys[phone])return false;if(email&&existingKeys[email])return false;return true;});
        if(!newLeads.length)continue;
        var importId="imp_gs_"+Date.now()+"_"+coId;
        var importLabel=co.name+" — Google Sheets Facebook — "+new Date().toLocaleString("fr-FR");
        var withCo=newLeads.map(function(l){return Object.assign({},l,{companyId:coId,importId:importId,importLabel:importLabel,source:"Facebook"});});
        await dbInsert("leads",withCo.map(leadToRow));
        setLeads(function(prev){return withCo.concat(prev);});
        totalNew+=newLeads.length;
        if(co.email){fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({companyName:co.name,companyEmail:co.email,count:newLeads.length,source:"Facebook"})}).catch(function(){});}
      }catch(e){errors.push(tabName+" : "+e.message);}
    }
    setSyncing(false);setProgress(null);
    if(errors.length){setMsg({type:"error",text:"Erreurs : "+errors.join(" | ")});}
    else{setMsg({type:"ok",text:"✓ "+totalNew+" nouveau"+(totalNew>1?"x":"")+" lead"+(totalNew>1?"s":"")+" importé"+(totalNew>1?"s":"")+" depuis Google Sheets (Facebook)"+(totalNew===0?" — aucun nouveau lead trouvé":"")+"."});}
  }

  return React.createElement("div",null,
    React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)",marginBottom:10}},"Sélectionnez les onglets à synchroniser :"),
    React.createElement("div",{style:{display:"flex",gap:4,flexWrap:"wrap",marginBottom:14}},
      Object.keys(GSHEET_TAB_MAP).map(function(tab){
        var active=selTabs.indexOf(tab)>=0;
        var co=companies.find(function(c){return c.id===GSHEET_TAB_MAP[tab];});
        var nk=co?co.network:"renovation";
        return React.createElement("button",{key:tab,onClick:function(){setSelTabs(function(prev){return active?prev.filter(function(t){return t!==tab;}):prev.concat(tab);});},style:{padding:"6px 14px",borderRadius:999,border:"1px solid "+(active?NETWORKS[nk].color:"var(--color-border-secondary)"),background:active?NETWORKS[nk].light:"#fff",color:active?NETWORKS[nk].color:"#4a5565",fontSize:13,cursor:"pointer",fontWeight:active?600:400}},(active?"✓ ":"")+tab);
      })
    ),
    progress&&React.createElement("div",{style:{fontSize:12,color:"#1877F2",marginBottom:10,padding:"8px 12px",background:"#E7F0FF",borderRadius:8}},progress),
    React.createElement("button",{onClick:syncAll,disabled:syncing||selTabs.length===0,style:{padding:"9px 20px",borderRadius:8,border:"none",background:syncing?"#888":"#1877F2",color:"#fff",fontWeight:500,fontSize:14,cursor:syncing?"not-allowed":"pointer",opacity:syncing?0.7:1}},syncing?"Synchronisation…":"🔄 Synchroniser maintenant")
  );
}

function ManualLeadPanel(props){
  var leads=props.leads,setLeads=props.setLeads,companies=props.companies,setMsg=props.setMsg;
  var empty={coId:"",firstName:"",lastName:"",phone:"",email:"",zip:"",city:"",message:"",campaign:"",source:"Google Ads"};
  var [f,setF]=useState(empty);
  var [saving,setSaving]=useState(false);
  function upd(k,v){setF(function(p){var o=Object.assign({},p);o[k]=v;return o;});}
  var sorted=companies.slice().sort(function(a,b){var na=parseInt((a.name.match(/\d+/)||[999])[0],10),nb=parseInt((b.name.match(/\d+/)||[999])[0],10);return na-nb||a.name.localeCompare(b.name);});
  async function submit(){
    if(!f.coId){setMsg({type:"error",text:"Choisissez une société."});return;}
    if(!f.firstName.trim()&&!f.lastName.trim()){setMsg({type:"error",text:"Indiquez au moins un nom ou prénom."});return;}
    if(!f.phone.trim()&&!f.email.trim()){setMsg({type:"error",text:"Indiquez un téléphone ou un e-mail."});return;}
    var co=companies.find(function(c){return c.id===f.coId;});
    var ph=f.phone.replace(/\s/g,""),em=f.email.toLowerCase().trim();
    var dup=leads.some(function(l){if(l.companyId!==f.coId)return false;return (ph&&(l.phone||"").replace(/\s/g,"")===ph)||(em&&(l.email||"").toLowerCase().trim()===em);});
    if(dup){setMsg({type:"error",text:"Doublon : un lead avec ce téléphone ou e-mail existe déjà pour "+co.name+"."});return;}
    setSaving(true);
    var now=new Date().toLocaleString("fr-FR");
    var lead={id:"l_man_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),companyId:f.coId,firstName:f.firstName.trim()||"—",lastName:f.lastName.trim(),email:f.email.trim(),phone:f.phone.trim(),address:"",city:f.city.trim(),zip:f.zip.trim(),message:f.message.trim(),campaign:f.campaign.trim()||f.source,importedAt:now,importId:"imp_man_"+Date.now(),importLabel:co.name+" — Saisie manuelle — "+now,status:"nouveau",note:"",source:f.source,assignedTo:null};
    try{
      await dbInsert("leads",[leadToRow(lead)]);
      setLeads(function(prev){return [lead].concat(prev);});
      var alertTxt=" — ⚠ aucune alerte e-mail (pas d'adresse pour cette société)";
      if(co.email){
        try{var r=await fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({companyName:co.name,companyEmail:co.email,count:1,source:f.source})});alertTxt=r.ok?" — 📧 alerte envoyée à "+co.email:" — ⚠ échec de l'alerte e-mail";}
        catch(e2){alertTxt=" — ⚠ échec de l'alerte e-mail";}
      }
      setMsg({type:"ok",text:"✓ Lead ajouté pour "+co.name+alertTxt+"."});
      setF(Object.assign({},empty,{coId:f.coId,source:f.source}));
    }catch(e){setMsg({type:"error",text:"Erreur : "+e.message});}
    setSaving(false);
  }
  function field(label,k,ph,w){return React.createElement("div",{style:{flex:"1 1 "+(w||170)+"px"}},React.createElement("div",{style:{fontSize:11,color:"var(--color-text-secondary)",marginBottom:3}},label),React.createElement("input",{value:f[k],placeholder:ph||"",onChange:function(e){upd(k,e.target.value);},style:Object.assign({},inp,{width:"100%",boxSizing:"border-box"})}));}
  var row={display:"flex",gap:10,flexWrap:"wrap",marginBottom:10};
  return React.createElement("div",null,
    React.createElement("div",{style:row},
      React.createElement("div",{style:{flex:"1 1 200px"}},React.createElement("div",{style:{fontSize:11,color:"var(--color-text-secondary)",marginBottom:3}},"Société *"),
        React.createElement("select",{value:f.coId,onChange:function(e){upd("coId",e.target.value);},style:Object.assign({},inp,{width:"100%",boxSizing:"border-box"})},
          [React.createElement("option",{key:"",value:""},"— Choisir —")].concat(sorted.map(function(c){return React.createElement("option",{key:c.id,value:c.id},c.name);})))),
      React.createElement("div",{style:{flex:"1 1 200px"}},React.createElement("div",{style:{fontSize:11,color:"var(--color-text-secondary)",marginBottom:3}},"Origine *"),
        React.createElement("select",{value:f.source,onChange:function(e){upd("source",e.target.value);},style:Object.assign({},inp,{width:"100%",boxSizing:"border-box"})},
          ["Google Ads","Facebook","WhatsApp","Tchatbot","Autre"].map(function(s){return React.createElement("option",{key:s,value:s},s);})))
    ),
    React.createElement("div",{style:row},field("Prénom","firstName"),field("Nom","lastName"),field("Téléphone","phone","06 00 00 00 00"),field("E-mail","email","nom@mail.fr",200)),
    React.createElement("div",{style:row},field("Code postal","zip","",100),field("Ville","city"),field("Campagne (optionnel)","campaign")),
    React.createElement("div",{style:{marginBottom:12}},React.createElement("div",{style:{fontSize:11,color:"var(--color-text-secondary)",marginBottom:3}},"Message / besoin"),
      React.createElement("textarea",{value:f.message,onChange:function(e){upd("message",e.target.value);},rows:2,style:Object.assign({},inp,{width:"100%",boxSizing:"border-box",fontFamily:"inherit"})})),
    React.createElement("button",{onClick:submit,disabled:saving,style:{padding:"9px 20px",borderRadius:8,border:"none",background:saving?"#888":"#185FA5",color:"#fff",fontWeight:500,fontSize:14,cursor:saving?"not-allowed":"pointer"}},saving?"Enregistrement…":"➕ Ajouter le lead")
  );
}

function OverviewMonthlyTable(props){
  var leads=props.leads,companies=props.companies,grouped=props.grouped;
  var months=getMoisList(6);
  function getMonth(l){var d=parseLeadDate(l.importedAt);if(!d)return null;return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");}
  return React.createElement("div",{style:{marginBottom:20}},
    React.createElement("div",{style:{fontWeight:500,fontSize:14,marginBottom:12}},"Leads par société par mois"),
    React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",overflowX:"auto"}},
      React.createElement("table",{className:"dl-stk",style:{width:"100%",borderCollapse:"collapse",minWidth:500}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",fontSize:11,color:"var(--color-text-secondary)"}},
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Société"),
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Réseau"),
          months.map(function(m){return React.createElement("th",{key:m,style:{padding:"8px 14px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)",whiteSpace:"nowrap",textTransform:"capitalize"}},fmtMois(m));}),
          React.createElement("th",{style:{padding:"8px 14px",textAlign:"center",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},"Total")
        )),
        React.createElement("tbody",null,
          companies.slice().sort(function(a,b){return a.name.localeCompare(b.name,undefined,{numeric:true});}).map(function(c,ci){
            var net=NETWORKS[c.network],cl=grouped[c.id]||[];
            var mc=months.map(function(m){return cl.filter(function(l){return getMonth(l)===m;}).length;});
            return React.createElement("tr",{key:c.id,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:ci%2===0?"transparent":"var(--color-background-secondary)"}},
              React.createElement("td",{style:{padding:"9px 14px",fontWeight:500,fontSize:13}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6}},React.createElement("div",{style:{width:7,height:7,borderRadius:"50%",background:net.color}}),c.name)),
              React.createElement("td",{style:{padding:"9px 14px"}},React.createElement("span",{style:{fontSize:11,background:net.light,color:net.color,padding:"1px 7px",borderRadius:9}},net.label)),
              mc.map(function(count,mi){return React.createElement("td",{key:months[mi],style:{padding:"9px 14px",textAlign:"center",fontSize:13,fontWeight:count>0?500:400,color:count>0?net.color:"var(--color-text-tertiary)"}},count>0?count:"—");}),
              React.createElement("td",{style:{padding:"9px 14px",textAlign:"center",fontWeight:500,color:"#185FA5",fontSize:13}},cl.length||"—")
            );
          }),
          React.createElement("tr",{style:{background:"var(--color-background-secondary)",fontWeight:500,borderTop:"2px solid var(--color-border-secondary)"}},
            React.createElement("td",{style:{padding:"9px 14px",fontSize:13,fontWeight:500}},"TOTAL"),
            React.createElement("td",{style:{padding:"9px 14px"}}),
            months.map(function(m){var t=leads.filter(function(l){var d=parseLeadDate(l.importedAt);if(!d)return false;return(d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"))===m;}).length;return React.createElement("td",{key:m,style:{padding:"9px 14px",textAlign:"center",fontSize:13,fontWeight:500,color:"#185FA5"}},t||"—");}),
            React.createElement("td",{style:{padding:"9px 14px",textAlign:"center",fontSize:13,fontWeight:500,color:"#185FA5"}},leads.length||"—")
          )
        )
      )
    )
  );
}

function resolvePeriod(v){
  var now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),start,days;
  function pd(x){var p=(x||"").split("-");return p.length===3?new Date(+p[0],+p[1]-1,+p[2]):null;}
  if(v.mode==="year"){start=new Date(now.getFullYear(),0,1);days=Math.round((today-start)/864e5)+1;}
  else if(v.mode==="custom"){var a=pd(v.from),b=pd(v.to)||today;if(!a)a=new Date(b.getTime()-29*864e5);if(a>b){var t=a;a=b;b=t;}start=a;days=Math.round((b-a)/864e5)+1;}
  else{days=parseInt(v.mode,10)||30;start=new Date(today.getTime()-(days-1)*864e5);}
  var bk=days<=92?1:days<=370?7:30;
  return{start:start,days:days,bk:bk,nb:Math.ceil(days/bk)};
}

function PeriodPicker(props){
  var v=props.value,sel=Object.assign({},inp,{padding:"10px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",fontWeight:500});
  function set(o){props.onChange(Object.assign({},v,o));}
  return React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}},
    v.mode==="custom"&&React.createElement(React.Fragment,null,
      React.createElement("span",{style:{fontSize:13,color:"#6b7684"}},"Du"),React.createElement("input",{type:"date",value:v.from,onChange:function(e){set({from:e.target.value});},style:sel}),
      React.createElement("span",{style:{fontSize:13,color:"#6b7684"}},"au"),React.createElement("input",{type:"date",value:v.to,onChange:function(e){set({to:e.target.value});},style:sel})),
    React.createElement("select",{value:v.mode,onChange:function(e){var m=e.target.value;if(m==="custom"&&!v.from){var t=new Date(),f=new Date(t.getTime()-29*864e5),fm=function(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};set({mode:m,from:fm(f),to:fm(t)});}else set({mode:m});},style:sel},
      [["7","7 derniers jours"],["30","30 derniers jours"],["90","90 derniers jours"],["year","Cette année"],["custom","Personnalisé…"]].map(function(o){return React.createElement("option",{key:o[0],value:o[0]},o[1]);})));
}

function LineChart(props){
  var data=props.data,data2=props.data2,labels=props.labels,color=props.color||"#185FA5";
  var [hov,setHov]=useState(null);
  var W=600,H=220,pl=34,pr=10,pt=16,pb=26;
  var max=Math.max.apply(null,data.concat(data2||[],[4])),top=Math.ceil(max/4)*4;
  var n=data.length,step=n>1?(W-pl-pr)/(n-1):0;
  function X(i){return pl+i*step;}function Y(v){return pt+(H-pt-pb)*(1-v/top);}
  var d="";data.forEach(function(v,i){if(i===0){d="M"+X(0)+","+Y(v);}else{var cx=(X(i-1)+X(i))/2;d+=" C"+cx+","+Y(data[i-1])+" "+cx+","+Y(v)+" "+X(i)+","+Y(v);}});
  function smooth(arr){var q="";arr.forEach(function(v,i){if(i===0){q="M"+X(0)+","+Y(v);}else{var cx=(X(i-1)+X(i))/2;q+=" C"+cx+","+Y(arr[i-1])+" "+cx+","+Y(v)+" "+X(i)+","+Y(v);}});return q;}
  var area=d+" L"+X(n-1)+","+(H-pb)+" L"+X(0)+","+(H-pb)+" Z";
  var grid=[0,1,2,3,4].map(function(k){var v=top*k/4;return React.createElement("g",{key:k},React.createElement("line",{x1:pl,x2:W-pr,y1:Y(v),y2:Y(v),stroke:"#eef1f6"}),React.createElement("text",{x:pl-6,y:Y(v)+4,fontSize:10,fill:"#9aa4b2",textAnchor:"end"},Math.round(v)));});
  var every=Math.max(1,Math.ceil(n/6));
  var xl=labels.map(function(t,i){return(i%every===0)?React.createElement("text",{key:i,x:X(i),y:H-8,fontSize:10,fill:"#9aa4b2",textAnchor:"middle"},t):null;});
  return React.createElement("svg",{viewBox:"0 0 "+W+" "+H,style:{width:"100%",height:"auto",display:"block"},onMouseLeave:function(){setHov(null);}},
    React.createElement("defs",null,React.createElement("linearGradient",{id:"lcg",x1:0,y1:0,x2:0,y2:1},React.createElement("stop",{offset:"0%",stopColor:color,stopOpacity:.25}),React.createElement("stop",{offset:"100%",stopColor:color,stopOpacity:0}))),
    grid,React.createElement("path",{d:area,fill:"url(#lcg)"}),data2&&React.createElement("path",{d:smooth(data2),fill:"none",stroke:color,strokeWidth:2,strokeDasharray:"5 5",opacity:.45}),React.createElement("path",{d:d,fill:"none",stroke:color,strokeWidth:2.5,strokeLinecap:"round"}),xl,
    data.map(function(v,i){return React.createElement("rect",{key:"h"+i,x:X(i)-Math.max(step/2,4),y:0,width:Math.max(step,8),height:H,fill:"transparent",onMouseEnter:function(){setHov(i);}});}),
    hov!==null&&React.createElement("g",null,React.createElement("line",{x1:X(hov),x2:X(hov),y1:pt,y2:H-pb,stroke:color,strokeDasharray:"3 3",opacity:.5}),React.createElement("circle",{cx:X(hov),cy:Y(data[hov]),r:5,fill:"#fff",stroke:color,strokeWidth:2.5}),
      React.createElement("g",{transform:"translate("+Math.min(Math.max(X(hov)-48,pl),W-pr-96)+","+Math.max(Y(data[hov])-40,2)+")"},React.createElement("rect",{width:96,height:28,rx:7,fill:"#12263f"}),React.createElement("text",{x:48,y:18,fontSize:11,fill:"#fff",textAnchor:"middle"},data[hov]+" lead"+(data[hov]>1?"s":"")+" · "+labels[hov]))));
}

function DonutChart(props){
  var items=props.items,total=props.total,R=70,C=2*Math.PI*R,off=0;
  return React.createElement("svg",{viewBox:"0 0 180 180",style:{width:170,height:170,flexShrink:0}},
    React.createElement("circle",{cx:90,cy:90,r:R,fill:"none",stroke:"#eef1f6",strokeWidth:22}),
    items.map(function(it,i){var len=total?it.value/total*C:0;var el=React.createElement("circle",{key:i,cx:90,cy:90,r:R,fill:"none",stroke:it.color,strokeWidth:22,strokeDasharray:len+" "+(C-len),strokeDashoffset:-off,transform:"rotate(-90 90 90)"});off+=len;return el;}),
    React.createElement("text",{x:90,y:92,textAnchor:"middle",fontSize:26,fontWeight:700,fill:"#12263f"},total),
    React.createElement("text",{x:90,y:110,textAnchor:"middle",fontSize:12,fill:"#6b7684"},"leads"));
}

function AdminDashboard(props){
  var leads=props.leads,companies=props.companies,importGroups=props.importGroups,go=props.go;
  var [per,setPer]=useState({mode:"30",from:"",to:""});
  var P=resolvePeriod(per),days=P.days;
  var st=useMemo(function(){
    var start=P.start,prevStart=new Date(start.getTime()-days*864e5),bk=P.bk;
    var counts=[],labels=[];for(var i=0;i<P.nb;i++){counts.push(0);var dd=new Date(start.getTime()+i*bk*864e5);labels.push(dd.getDate()+"/"+(dd.getMonth()+1));}
    var impCur=0,impPrev=0;
    importGroups.forEach(function(g){var m=(g.id||"").match(/\d{12,}/);if(!m)return;var t=parseInt(m[0],10);if(t>=start.getTime())impCur++;else if(t>=prevStart.getTime())impPrev++;});
    var cur=0,prev=0,byCo={};
    leads.forEach(function(l){var d=parseLeadDate(l.importedAt);if(!d)return;if(d>=start){var idx=Math.floor((new Date(d.getFullYear(),d.getMonth(),d.getDate())-start)/864e5);if(idx>=0&&idx<days){counts[Math.floor(idx/bk)]++;cur++;byCo[l.companyId]=(byCo[l.companyId]||0)+1;}}else if(d>=prevStart)prev++;});
    var rows=Object.keys(byCo).map(function(id){var c=companies.find(function(x){return x.id===id;});return{name:c?c.name:id,value:byCo[id]};}).sort(function(a,b){return b.value-a.value;});
    var pal=["#185FA5","#12A5A0","#3B9B3B","#7B5BD6","#E8A33D","#C8CED6"];
    var top=rows.slice(0,5),rest=rows.slice(5).reduce(function(a,r){return a+r.value;},0);
    var items=top.map(function(r,i){return Object.assign({},r,{color:pal[i]});});if(rest>0)items.push({name:"Autres",value:rest,color:pal[5]});
    return{imp:impCur,impD:impPrev>0?Math.round((impCur-impPrev)/impPrev*100):null,counts:counts,labels:labels,cur:cur,delta:prev>0?Math.round((cur-prev)/prev*100):null,items:items};
  },[leads,companies,importGroups,per.mode,per.from,per.to]);
  var contacts=useMemo(function(){return leads.filter(function(l){return l.source==="Contacts";}).length;},[leads]);
  var card={background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6"};
  function kpi(icon,bg,label,value,d,target){
    return React.createElement("div",{key:label,onClick:target?function(){go(target);}:undefined,style:Object.assign({},card,{padding:"16px 18px",display:"flex",alignItems:"center",gap:14,flex:"1 1 200px",minWidth:190,cursor:target?"pointer":"default"})},
      React.createElement("div",{style:{width:46,height:46,borderRadius:12,background:bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:21}},icon),
      React.createElement("div",null,React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},label),
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8}},React.createElement("span",{style:{fontSize:26,fontWeight:700,color:"#12263f",lineHeight:1.2}},value),
          d!==null&&d!==undefined&&React.createElement("span",{style:{fontSize:11.5,fontWeight:600,padding:"2px 8px",borderRadius:8,background:d>=0?"#E3F6E8":"#FDECEC",color:d>=0?"#1E7B3A":"#B03A3A"}},(d>=0?"+":"")+d+" %"))));
  }
  var total=st.items.reduce(function(a,i){return a+i.value;},0);
  return React.createElement("div",{className:"dofe-in"},
    React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12,marginBottom:20}},
      React.createElement("div",null,React.createElement("div",{style:{fontSize:26,fontWeight:700,color:"#12263f"}},"Bonjour Guillaume 👋"),React.createElement("div",{style:{fontSize:14,color:"#6b7684"}},"Voici la vue d'ensemble de votre activité.")),
      React.createElement(PeriodPicker,{value:per,onChange:setPer})),
    React.createElement("div",{style:{display:"flex",gap:14,flexWrap:"wrap",marginBottom:18}},
      kpi("⬆️","#E6F1FB","Imports ("+days+" j)",st.imp,st.impD,"imports"),
      kpi("👥","#E3F6E8","Leads ("+days+" j)",st.cur,st.delta,"overview"),
      kpi("🎯","#EEEDFE","Contacts",contacts,null,"stats"),
      kpi("🏢","#FAEEDA","Sociétés",companies.length,null,"companies")),
    React.createElement("div",{style:{display:"flex",gap:16,flexWrap:"wrap"}},
      React.createElement("div",{style:Object.assign({},card,{padding:20,flex:"3 1 420px",minWidth:300})},React.createElement("div",{style:{fontWeight:600,marginBottom:10,color:"#12263f"}},"Évolution des leads"),React.createElement(LineChart,{data:st.counts,labels:st.labels})),
      React.createElement("div",{style:Object.assign({},card,{padding:20,flex:"2 1 320px",minWidth:280})},React.createElement("div",{style:{fontWeight:600,marginBottom:10,color:"#12263f"}},"Répartition par société"),
        total===0?React.createElement("div",{style:{color:"#9aa4b2",padding:30,textAlign:"center"}},"Aucun lead sur la période."):
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:18,flexWrap:"wrap"}},React.createElement(DonutChart,{items:st.items,total:total}),
          React.createElement("div",{style:{flex:1,minWidth:140}},st.items.map(function(it){return React.createElement("div",{key:it.name,style:{display:"flex",alignItems:"center",gap:8,padding:"5px 0",fontSize:13}},React.createElement("span",{style:{width:9,height:9,borderRadius:"50%",background:it.color}}),React.createElement("span",{style:{flex:1}},it.name),React.createElement("span",{style:{color:"#6b7684"}},Math.round(it.value/total*100)+" %"));}))))));
}

function CardHead(props){
  return React.createElement("div",{style:{display:"flex",alignItems:"center",gap:14,marginBottom:props.mb===undefined?16:props.mb}},
    React.createElement("div",{style:{width:44,height:44,borderRadius:12,background:props.bg||"#E6F1FB",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}},props.icon),
    React.createElement("div",{style:{flex:1,minWidth:0}},
      React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},React.createElement("div",{style:{fontWeight:700,fontSize:16,color:"#12263f"}},props.title),props.badge&&React.createElement("span",{style:{fontSize:11.5,background:"#E7F0FF",color:"#1877F2",padding:"3px 10px",borderRadius:999,fontWeight:600}},props.badge)),
      props.sub&&React.createElement("div",{style:{fontSize:13,color:"#6b7684",marginTop:2}},props.sub)),
    props.right||null);
}

function KpiRow(props){
  return React.createElement("div",{style:{display:"flex",gap:14,flexWrap:"wrap",marginBottom:18}},props.items.map(function(it){
    return React.createElement("div",{key:it.label,style:{background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6",padding:"14px 18px",display:"flex",alignItems:"center",gap:14,flex:"1 1 200px",minWidth:190}},
      React.createElement("div",{style:{width:44,height:44,borderRadius:12,background:it.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}},it.icon),
      React.createElement("div",null,React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},it.label),React.createElement("div",{style:{fontSize:22,fontWeight:700,color:"#12263f",lineHeight:1.25}},it.value)));
  }));
}

var TAB_DESC={import:"Importez des leads par fichier CSV, synchronisez Google Sheets ou saisissez-les à la main.",imports:"Retrouvez chaque import effectué et gérez-le.",overview:"Répartition des leads par statut et par société, mois par mois.",ca:"Suivi du chiffre d'affaires facturé par société.",stats:"Statistiques de leads par canal d'acquisition.",connexions:"Qui s'est connecté, quand, et à quelle fréquence.",companies:"Gérez les sociétés et leurs mots de passe."};

function impTime(g){var m=(g.id||"").match(/\d{12,}/);if(m)return parseInt(m[0],10);var mx=0;g.leads.forEach(function(l){var d=new Date(l.importedAt||0).getTime();if(d>mx)mx=d;});return mx;}
function ImportsHistory(props){
  var groups=props.importGroups,companies=props.companies,onDelete=props.onDelete;
  var [coF,setCoF]=useState("");
  var [mode,setMode]=useState("co");
  var [open,setOpen]=useState({});
  var rows=useMemo(function(){return groups.map(function(g){var srcs={};g.leads.forEach(function(l){if(l.source)srcs[l.source]=(srcs[l.source]||0)+1;});return {g:g,t:impTime(g),srcs:srcs};}).filter(function(r){return !coF||r.g.companyId===coF;}).sort(function(a,b){return b.t-a.t;});},[groups,coF]);
  var byCo=useMemo(function(){var m={};rows.forEach(function(r){var k=r.g.companyId;if(!m[k])m[k]={id:k,rows:[],total:0,last:0};m[k].rows.push(r);m[k].total+=r.g.leads.length;if(r.t>m[k].last)m[k].last=r.t;});return Object.values(m).sort(function(a,b){return b.last-a.last;});},[rows]);
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",overflow:"hidden",marginBottom:16};
  function fmt(t){if(!t)return "—";var d=new Date(t);return d.toLocaleDateString("fr-FR")+" · "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});}
  function row(r,showCo){
    var g=r.g,co=companies.find(function(c){return c.id===g.companyId;}),net=co?NETWORKS[co.network]:NETWORKS.renovation;
    var isOpen=!!open[g.id];
    return React.createElement(React.Fragment,{key:g.id},
      React.createElement("tr",{style:{borderTop:"1px solid #eef1f6"}},
        React.createElement("td",{style:{padding:"12px 16px",whiteSpace:"nowrap",fontSize:13,color:"#1a2433"}},fmt(r.t)),
        showCo&&React.createElement("td",{style:{padding:"12px 10px"}},React.createElement("span",{style:{display:"inline-flex",alignItems:"center",gap:7,fontWeight:600,fontSize:13}},React.createElement("span",{style:{width:8,height:8,borderRadius:"50%",background:net.color}}),co?co.name:"Société inconnue")),
        React.createElement("td",{style:{padding:"12px 10px"}},Object.keys(r.srcs).map(function(s){return React.createElement("span",{key:s,style:{marginRight:5}},React.createElement(SourceBadge,{source:s}));})),
        React.createElement("td",{style:{padding:"12px 10px",fontSize:12,color:"#6b7684",maxWidth:260}},g.label),
        React.createElement("td",{style:{padding:"12px 10px",fontWeight:700,fontSize:14,textAlign:"center"}},g.leads.length),
        React.createElement("td",{style:{padding:"12px 10px"}},React.createElement("div",{style:{display:"flex",gap:4,flexWrap:"wrap"}},STATUSES.filter(function(s){return g.leads.some(function(l){return l.status===s.key;});}).map(function(s){return React.createElement("span",{key:s.key,style:{fontSize:11,padding:"2px 8px",borderRadius:8,background:s.bg,color:s.color,whiteSpace:"nowrap"}},g.leads.filter(function(l){return l.status===s.key;}).length+" "+s.label);}))),
        React.createElement("td",{style:{padding:"12px 16px",whiteSpace:"nowrap",textAlign:"right"}},
          React.createElement("button",{onClick:function(){setOpen(function(o){var n=Object.assign({},o);n[g.id]=!n[g.id];return n;});},style:{padding:"6px 12px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:12,marginRight:6}},isOpen?"Masquer":"Détail"),
          React.createElement("button",{onClick:function(){onDelete(g.id,g.leads.length);},style:{padding:"6px 12px",borderRadius:10,border:"1px solid #F7C1C1",background:"#fff",color:"#A32D2D",fontSize:12,cursor:"pointer",fontWeight:500}},"🗑"))),
      isOpen&&React.createElement("tr",{style:{background:"#f8fafc"}},React.createElement("td",{colSpan:showCo?7:6,style:{padding:"10px 16px 14px"}},
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(230px,1fr))",gap:6}},g.leads.slice(0,60).map(function(l){return React.createElement("div",{key:l.id,style:{fontSize:12,background:"#fff",border:"1px solid #eef1f6",borderRadius:8,padding:"6px 10px"}},React.createElement("b",null,(l.firstName+" "+l.lastName).trim()||"—"),React.createElement("div",{style:{color:"#6b7684"}},(l.phone||l.email||"—")+(fmtVille(l)&&fmtVille(l)!=="—"?" · "+fmtVille(l):"")));})),
        g.leads.length>60&&React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginTop:6}},"… et "+(g.leads.length-60)+" autres")))
    );
  }
  function table(rs,showCo){
    return React.createElement("div",{style:{overflowX:"auto"}},React.createElement("table",{style:{width:"100%",borderCollapse:"collapse"}},
      React.createElement("thead",null,React.createElement("tr",null,["Date et heure"].concat(showCo?["Société"]:[]).concat(["Origine","Fichier / source","Leads","Statuts",""]).map(function(h,i){return React.createElement("th",{key:i,style:{padding:"10px 16px",textAlign:i===(showCo?4:3)?"center":"left",fontSize:11}},h);}))),
      React.createElement("tbody",null,rs.map(function(r){return row(r,showCo);}))));
  }
  var totalLeads=rows.reduce(function(a,r){return a+r.g.leads.length;},0);
  var sel={padding:"9px 12px",borderRadius:10,border:"1px solid #d9e0ea",background:"#fff",fontSize:13};
  var pill=function(on){return {padding:"7px 14px",borderRadius:999,border:"1px solid "+(on?"#185FA5":"#e3e8ef"),background:on?"#E6F1FB":"#fff",color:on?"#185FA5":"#4a5565",fontWeight:on?600:500,fontSize:13,cursor:"pointer"};};
  return React.createElement("div",null,
    React.createElement(KpiRow,{items:[{icon:"🗂️",bg:"#E6F1FB",label:"Imports",value:rows.length},{icon:"👥",bg:"#E3F6E8",label:"Leads importés",value:totalLeads},{icon:"🏢",bg:"#FAEEDA",label:"Sociétés concernées",value:byCo.length}]}),
    React.createElement("div",{style:Object.assign({},card,{padding:14,overflow:"visible",display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"})},
      React.createElement("select",{value:coF,onChange:function(e){setCoF(e.target.value);},style:sel},React.createElement("option",{value:""},"Toutes les sociétés"),companies.slice().sort(function(a,b){return a.name.localeCompare(b.name);}).map(function(c){return React.createElement("option",{key:c.id,value:c.id},c.name);})),
      React.createElement("button",{onClick:function(){setMode("co");},style:pill(mode==="co")},"Par société"),
      React.createElement("button",{onClick:function(){setMode("date");},style:pill(mode==="date")},"Chronologique"),
      React.createElement("span",{style:{fontSize:12,color:"#6b7684"}},"Du plus récent au plus ancien")),
    rows.length===0&&React.createElement("div",{style:Object.assign({},card,{padding:40,textAlign:"center",color:"#6b7684"})},"Aucun import."),
    mode==="date"?(rows.length>0&&React.createElement("div",{style:card},table(rows,true)))
    :byCo.map(function(c){var co=companies.find(function(x){return x.id===c.id;}),net=co?NETWORKS[co.network]:NETWORKS.renovation;
      return React.createElement("div",{key:c.id,style:card},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,padding:"14px 16px",flexWrap:"wrap"}},
          React.createElement("span",{style:{width:10,height:10,borderRadius:"50%",background:net.color}}),
          React.createElement("span",{style:{fontWeight:700,fontSize:15,color:"#12263f"}},co?co.name:"Société inconnue"),
          React.createElement("span",{style:{fontSize:11,background:net.light,color:net.color,padding:"2px 9px",borderRadius:9,fontWeight:600}},c.rows.length+" import"+(c.rows.length>1?"s":"")+" · "+c.total+" leads"),
          React.createElement("span",{style:{marginLeft:"auto",fontSize:12,color:"#6b7684"}},"Dernier : "+fmt(c.last))),
        table(c.rows,false));})
  );
}

function AdminView(props){
  var leads=props.leads,setLeads=props.setLeads,companies=props.companies,setCompanies=props.setCompanies,onLogout=props.onLogout;
  var fileRef=useRef();
  var [selId,setSelId]=useState(companies[0]?companies[0].id:"");
  var [msg,setMsg]=useState(null),[tab,setTab]=useState("dashboard"),[navOpen,setNavOpen]=useState(false);
  var [caRefreshKey,setCaRefreshKey]=useState(0);
  var [sourceOverride,setSourceOverride]=useState("");
  var [editId,setEditId]=useState(null),[editPwd,setEditPwd]=useState("");
  var [uploading,setUploading]=useState(false),[loginHistory,setLoginHistory]=useState([]);
  useEffect(function(){dbSelect("login_history","order=login_at.desc&limit=200").then(function(rows){if(Array.isArray(rows))setLoginHistory(rows);}).catch(function(){});},[]);
  var selCo=companies.find(function(c){return c.id===selId;});
  async function handleFile(e){
    var f=e.target.files[0];if(!f||!selId)return;
    var importId="imp_"+Date.now(),importLabel=(selCo?selCo.name:"")+" — "+f.name+" — "+new Date().toLocaleString("fr-FR");
    function readWithEncoding(enc){return new Promise(function(resolve,reject){var r=new FileReader();r.onload=function(ev){resolve(ev.target.result);};r.onerror=reject;r.readAsText(f,enc);});}
    try{
      var text=await readWithEncoding("UTF-8");
      if(text.includes("\uFFFD"))text=await readWithEncoding("windows-1252");
      var result=parseAutoCSV(text),parsed=result.leads,detectedSource=result.source||"Google Ads";
      var finalSource=sourceOverride||detectedSource;
      if(!parsed.length){setMsg({type:"error",text:"Fichier invalide ou vide."});return;}
      var existing=leads.filter(function(l){return l.companyId===selId;}),existingKeys={};
      existing.forEach(function(l){if(l.phone)existingKeys[l.phone.replace(/\s/g,"")]=true;if(l.email)existingKeys[l.email.toLowerCase().trim()]=true;});
      var newLeads=parsed.filter(function(l){var phone=(l.phone||"").replace(/\s/g,""),email=(l.email||"").toLowerCase().trim();if(phone&&existingKeys[phone])return false;if(email&&existingKeys[email])return false;return true;});
      var skipped=parsed.length-newLeads.length;
      if(!newLeads.length){setMsg({type:"ok",text:"✓ Aucun nouveau lead ("+skipped+" déjà présent"+(skipped>1?"s":"")+" en base)."});e.target.value="";return;}
      setUploading(true);
      var withCo=newLeads.map(function(l){return Object.assign({},l,{companyId:selId,importId:importId,importLabel:importLabel,source:finalSource});});
      try{
        await dbInsert("leads",withCo.map(leadToRow));
        setLeads(function(prev){return withCo.concat(prev);});
        var txt="✓ "+newLeads.length+" lead"+(newLeads.length>1?"s":"")+" importé"+(newLeads.length>1?"s":"")+" ("+finalSource+") pour "+(selCo?selCo.name:"");
        if(skipped>0)txt+=" · "+skipped+" doublon"+(skipped>1?"s":"")+" ignoré"+(skipped>1?"s":"");
        setMsg({type:"ok",text:txt+"."});
        if(selCo&&selCo.email){fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({companyName:selCo.name,companyEmail:selCo.email,count:newLeads.length,source:finalSource})}).catch(function(){});}
      }catch(err){setMsg({type:"error",text:"Erreur import : "+err.message});}
      setUploading(false);e.target.value="";
    }catch(err){setMsg({type:"error",text:"Erreur lecture : "+err.message});}
  }
  async function savePassword(coId,pwd){
    if(!pwd||pwd.length<4){setMsg({type:"error",text:"Mot de passe : 4 caractères minimum."});return;}
    try{await apiPost("/api/admin-users",{action:"set_password",kind:"company",companyId:coId,password:pwd});setEditId(null);setMsg({type:"ok",text:"✓ Mot de passe mis à jour."});}
    catch(e){setMsg({type:"error",text:"Erreur : "+e.message});}
  }
  async function deleteImport(importId,count){if(!window.confirm("Supprimer les "+count+" leads de cet import ?"))return;try{await dbDelete("leads","import_id=eq."+importId);setLeads(function(prev){return prev.filter(function(l){return l.importId!==importId;});});setMsg({type:"ok",text:"✓ Import supprimé."});}catch(err){setMsg({type:"error",text:"Erreur : "+err.message});}}
  var grouped=useMemo(function(){var r={};companies.forEach(function(c){r[c.id]=leads.filter(function(l){return l.companyId===c.id;});});return r;},[leads,companies]);
  var importGroups=useMemo(function(){var g={};leads.forEach(function(l){if(!l.importId)return;if(!g[l.importId])g[l.importId]={id:l.importId,label:l.importLabel,companyId:l.companyId,leads:[]};g[l.importId].leads.push(l);});return Object.values(g).sort(function(a,b){return b.id.localeCompare(a.id);});},[leads]);
  var allStats=useMemo(function(){return{total:leads.length,byStatus:STATUSES.map(function(s){return Object.assign({},s,{count:leads.filter(function(l){return l.status===s.key;}).length});})};},[leads]);
  var tabs=[["dashboard","🏠","Tableau de bord"],["import","⬆️","Importer CSV"],["imports","🗂️","Historique imports"],["overview","🧭","Vue d'ensemble"],["ca","💶","CA Facturé"],["stats","📊","Source de contacts"],["connexions","🔐","Connexions"],["companies","🏢","Sociétés"],["legal","⚖️","Documents légaux"]];
  var curTab=tabs.find(function(t){return t[0]===tab;})||tabs[0];
  var sideCss=".dl-side{position:sticky;top:0;height:100vh;width:240px;flex-shrink:0;background:linear-gradient(180deg,#0d2c4d 0%,#0a2038 100%);display:flex;flex-direction:column;padding:18px 14px;box-sizing:border-box;z-index:60}.dl-nav{display:flex;align-items:center;gap:12px;width:100%;padding:11px 14px;border:none;border-radius:11px;background:transparent;color:#c5d3e6;font-size:14px;cursor:pointer;text-align:left;margin-bottom:3px;transition:all .15s}.dl-nav:hover{background:rgba(255,255,255,.08);color:#fff}.dl-nav.on{background:#185FA5;color:#fff;font-weight:600;box-shadow:0 6px 16px rgba(0,0,0,.25)}.dl-admin{--color-background-primary:#fff;--color-background-secondary:#f6f8fb;--color-background-tertiary:#eef3fa;--color-border-tertiary:#e9edf3;--color-border-secondary:#d9e0ea;--color-text-secondary:#5b6573;--color-text-tertiary:#8a95a5;--color-text-primary:#1a2433}.dl-admin div[style*='border-radius: 10px'][style*='solid'],.dl-admin div[style*='border-radius: 12px'][style*='solid'],.dl-admin div[style*='border-radius: 14px'][style*='solid']{border-radius:16px!important;box-shadow:0 2px 12px rgba(20,40,80,.06);border-color:#eef1f6!important}.dl-admin table{border-collapse:collapse}.dl-admin th{text-transform:uppercase;letter-spacing:.4px;font-size:11px!important;font-weight:600!important;color:#6b7684!important;background:#f6f8fb!important}.dl-admin tbody tr{transition:background .12s}.dl-admin tbody tr:hover{background:#f6f9fd!important}.dl-admin button[style*='border-radius: 8px'],.dl-admin button[style*='border-radius: 7px'],.dl-admin button[style*='border-radius: 9px']{border-radius:10px!important}.dl-admin input:not([type=checkbox]):not([type=file]),.dl-admin select,.dl-admin textarea{border-radius:10px!important;border-color:#d9e0ea!important;background-color:#fff}.dl-admin input:focus,.dl-admin select:focus,.dl-admin textarea:focus{outline:none;border-color:#185FA5!important;box-shadow:0 0 0 3px rgba(24,95,165,.15)}.dl-admin h2,.dl-admin h3{color:#12263f}.dl-burger{display:none}@media(max-width:860px){.dl-side{position:fixed;left:0;top:0;transform:translateX(-100%);transition:transform .25s}.dl-side.open{transform:none}.dl-burger{display:inline-flex}.dl-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:55}}";
  return React.createElement("div",{style:{minHeight:"100vh",display:"flex",background:"linear-gradient(180deg,#eef3fa 0%,#f7f9fc 40%)",fontSize:14,color:"#1a2433"}},
    React.createElement("style",null,MOBILE_CSS+DOFE_CSS+sideCss),
    navOpen&&React.createElement("div",{className:"dl-ov",onClick:function(){setNavOpen(false);}}),
    React.createElement("aside",{className:"dl-side"+(navOpen?" open":"")},
      React.createElement("div",{style:{background:"#fff",borderRadius:12,padding:"8px 12px",marginBottom:22,textAlign:"center"}},React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{height:56,maxWidth:"100%"}})),
      React.createElement("div",{style:{flex:1,overflowY:"auto"}},tabs.map(function(t){return React.createElement("button",{key:t[0],className:"dl-nav"+(tab===t[0]?" on":""),onClick:function(){setTab(t[0]);setNavOpen(false);}},React.createElement("span",{style:{fontSize:16,width:20,textAlign:"center"}},t[1]),t[2]);})),React.createElement(LegalLinks,{top:10})),
    React.createElement("div",{style:{flex:1,minWidth:0}},
      React.createElement("div",{className:"dl-hdr",style:{background:"rgba(255,255,255,.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid #e9edf3",padding:"14px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50}},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:12}},React.createElement("button",{className:"dl-burger",onClick:function(){setNavOpen(true);},style:{border:"1px solid #e3e8ef",background:"#fff",borderRadius:9,padding:"6px 11px",fontSize:16,cursor:"pointer"}},"☰"),React.createElement("div",{style:{fontSize:18,fontWeight:700,color:"#12263f"}},tab==="dashboard"?"Administration":curTab[2])),
        React.createElement("button",{onClick:onLogout,style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"Déconnexion")),
      React.createElement("div",{className:"dl-admin",style:{padding:"22px 24px 40px",maxWidth:1500,margin:"0 auto"}},
      tab!=="dashboard"&&TAB_DESC[tab]&&React.createElement("div",{style:{fontSize:14,color:"#6b7684",marginBottom:18}},TAB_DESC[tab]),
      msg&&React.createElement("div",{style:{padding:"12px 16px",borderRadius:12,background:msg.type==="ok"?"#E8F6EC":"#FDECEC",color:msg.type==="ok"?"#1E6B35":"#9B2C2C",marginBottom:16,fontSize:13.5,display:"flex",justifyContent:"space-between",alignItems:"center",border:"1px solid "+(msg.type==="ok"?"#CDEBD6":"#F6CFCF")}},React.createElement("span",null,(msg.type==="ok"?"✅ ":"⚠️ ")+msg.text),React.createElement("button",{onClick:function(){setMsg(null);},style:{background:"none",border:"none",cursor:"pointer",color:"inherit",fontSize:15}},"✕")),

      tab==="dashboard"&&React.createElement(AdminDashboard,{leads:leads,companies:companies,importGroups:importGroups,go:setTab}),

      tab==="import"&&React.createElement("div",null,
        React.createElement("div",{style:{background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:22,marginBottom:16}},
          React.createElement(CardHead,{icon:"⬆️",bg:"#E6F1FB",title:"Importer un fichier CSV",sub:"Choisissez la société destinataire et l'origine des contacts."}),
          React.createElement("div",{style:{display:"flex",gap:22,flexWrap:"wrap"}},
          React.createElement("div",{style:{flex:"3 1 460px",minWidth:0}},
          React.createElement("div",{style:{marginBottom:14}},
            React.createElement("div",{style:{fontSize:12,color:"#6b7684",fontWeight:600,marginBottom:8,textTransform:"uppercase",letterSpacing:.4}},"Société destinataire"),
            ["renovation","humidite"].map(function(nk){return React.createElement("div",{key:nk,style:{marginBottom:12}},React.createElement("div",{style:{fontSize:12,color:NETWORKS[nk].color,fontWeight:600,marginBottom:6}},NETWORKS[nk].label),React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap"}},companies.filter(function(c){return c.network===nk;}).slice().sort(function(a,b){return a.name.localeCompare(b.name,undefined,{numeric:true});}).map(function(c){var on=selId===c.id;return React.createElement("button",{key:c.id,onClick:function(){setSelId(c.id);},style:{padding:"6px 14px",borderRadius:999,border:"1px solid "+(on?NETWORKS[nk].color:"#e3e8ef"),background:on?NETWORKS[nk].light:"#fff",color:on?NETWORKS[nk].color:"#4a5565",fontSize:13,cursor:"pointer",fontWeight:on?600:400,boxShadow:on?"0 2px 8px rgba(0,0,0,.08)":"none"}},(on?"✓ ":"")+c.name);})));})
          ),
          selCo&&React.createElement("div",{style:{background:"#f6f8fb",borderRadius:12,padding:"11px 16px",marginBottom:16,fontSize:13,color:"#4a5565"}},"🏢 Société : ",React.createElement("b",{style:{color:NETWORKS[selCo.network].color}},selCo.name)," · "+(grouped[selCo.id]||[]).length+" lead(s) en base"),
          React.createElement("div",{style:{marginBottom:16}},
            React.createElement("div",{style:{fontSize:12,color:"#6b7684",fontWeight:600,marginBottom:8,textTransform:"uppercase",letterSpacing:.4}},"Origine (auto-détection si non sélectionnée)"),
            React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},
              ["","Google Ads","Facebook","WhatsApp","Tchatbot","Contacts"].map(function(s2){
                var active=sourceOverride===s2;
                var cfg={"Google Ads":{bg:"#E8F0FE",color:"#1A73E8",ic:"🔎"},"Facebook":{bg:"#E7F0FF",color:"#1877F2",ic:"📘"},"Contacts":{bg:"#F3F4F6",color:"#555",ic:"📇"},"WhatsApp":{bg:"#E3F8EA",color:"#128C7E",ic:"💬"},"Tchatbot":{bg:"#F1E8FB",color:"#7B3FC4",ic:"🤖"},"":{ic:"✨"}};
                var c=cfg[s2]||{};
                return React.createElement("button",{key:s2,onClick:function(){setSourceOverride(s2);},style:{padding:"7px 15px",borderRadius:999,border:"1px solid "+(active?(c.color||"#185FA5"):"#e3e8ef"),background:active?(c.bg||"#E6F1FB"):"#fff",color:active?(c.color||"#185FA5"):"#4a5565",fontSize:13,cursor:"pointer",fontWeight:active?600:400,display:"inline-flex",alignItems:"center",gap:6}},React.createElement("span",null,c.ic),s2||"Auto-détection");
              })
            )
          )),
          React.createElement("input",{type:"file",accept:".csv",ref:fileRef,onChange:handleFile,style:{display:"none"}}),
          React.createElement("div",{onClick:function(){if(selId&&!uploading)fileRef.current.click();},onDragOver:function(e){e.preventDefault();},onDrop:function(e){e.preventDefault();if(selId&&!uploading&&e.dataTransfer.files&&e.dataTransfer.files.length)handleFile({target:{files:e.dataTransfer.files,value:""}});},style:{flex:"1 1 260px",minHeight:190,border:"2px dashed "+(selCo?NETWORKS[selCo.network].color:"#c9d2de"),borderRadius:16,background:selCo?NETWORKS[selCo.network].light:"#f6f8fb",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,textAlign:"center",padding:20,cursor:selCo&&!uploading?"pointer":"not-allowed",opacity:uploading?0.7:1}},
            React.createElement("div",{style:{fontSize:38}},uploading?"⏳":"☁️"),
            React.createElement("div",{style:{fontWeight:600,color:"#12263f"}},uploading?"Import en cours…":"Glissez-déposez votre fichier CSV"),
            React.createElement("div",{style:{fontSize:13,color:"#6b7684"}},"ou cliquez pour le sélectionner"),
            React.createElement("div",{style:{marginTop:6,padding:"9px 20px",borderRadius:10,background:selCo?NETWORKS[selCo.network].color:"#888",color:"#fff",fontWeight:600,fontSize:14}},"⬆ Choisir le fichier CSV")))
        ),

        React.createElement("div",{style:{background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:22}},
          React.createElement(CardHead,{icon:"🔄",bg:"#E3F6E8",title:"Synchroniser depuis Google Sheets",badge:"Facebook",sub:"Importe automatiquement les nouveaux leads Facebook depuis le Google Sheet partagé. Les doublons sont ignorés."}),
          React.createElement(GSheetSyncPanel,{leads:leads,setLeads:setLeads,companies:companies,grouped:grouped,setMsg:setMsg})
        ),
        React.createElement("div",{style:{background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:22,marginTop:16}},
          React.createElement(CardHead,{icon:"✍️",bg:"#FAEEDA",title:"Saisie manuelle d'un lead",sub:"Ajoutez un lead à la main (Google Ads, WhatsApp, tchatbot…). Les doublons téléphone / e-mail sont bloqués."}),
          React.createElement(ManualLeadPanel,{leads:leads,setLeads:setLeads,companies:companies,setMsg:setMsg})
        )
      ),

      tab==="imports"&&React.createElement(ImportsHistory,{importGroups:importGroups,companies:companies,onDelete:deleteImport}),

      tab==="overview"&&React.createElement("div",null,
        React.createElement("div",{style:{display:"flex",gap:10,marginBottom:20,flexWrap:"wrap"}},
          React.createElement("div",{style:{flex:1,minWidth:120,background:"var(--color-background-primary)",borderRadius:8,padding:"12px 16px",border:"1px solid var(--color-border-tertiary)"}},React.createElement("div",{style:{fontSize:26,fontWeight:500,color:"#185FA5"}},allStats.total),React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"Total leads")),
          allStats.byStatus.map(function(s){return React.createElement("div",{key:s.key,style:{flex:1,minWidth:100,background:s.bg,borderRadius:8,padding:"12px 16px",border:"1px solid "+s.color+"33"}},React.createElement("div",{style:{fontSize:22,fontWeight:500,color:s.color}},s.count),React.createElement("div",{style:{fontSize:12,color:s.color}},s.label));})
        ),
        React.createElement(OverviewMonthlyTable,{leads:leads,companies:companies,grouped:grouped}),
        ["renovation","humidite"].map(function(nk){return React.createElement("div",{key:nk,style:{marginBottom:16}},React.createElement("div",{style:{fontSize:12,fontWeight:500,color:NETWORKS[nk].color,marginBottom:6}},NETWORKS[nk].label),React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:8}},companies.filter(function(c){return c.network===nk;}).slice().sort(function(a,b){return a.name.localeCompare(b.name,undefined,{numeric:true});}).map(function(c){var cl=grouped[c.id]||[],nw=cl.filter(function(l){return l.status==="nouveau";}).length,treated=cl.filter(function(l){return l.status!=="nouveau";}).length,pct=cl.length>0?Math.round(treated/cl.length*100):0,cSt=getStatuses(c.id);return React.createElement("div",{key:c.id,style:{background:"var(--color-background-primary)",borderRadius:9,border:"1px solid var(--color-border-tertiary)",padding:"11px 14px"}},React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}},React.createElement("span",{style:{fontWeight:500,fontSize:13}},c.name),nw>0&&React.createElement("span",{style:{fontSize:10,background:NETWORKS[nk].light,color:NETWORKS[nk].color,borderRadius:9,padding:"1px 7px",fontWeight:500}},nw+" new")),React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)",marginBottom:8}},cl.length+" lead"+(cl.length>1?"s":"")+" · "+pct+"% traités"),cl.length>0&&React.createElement("div",{style:{height:6,borderRadius:3,background:"var(--color-border-tertiary)",marginBottom:8,overflow:"hidden"}},React.createElement("div",{style:{height:"100%",width:pct+"%",background:NETWORKS[nk].color,borderRadius:3}})),React.createElement("div",{style:{display:"flex",gap:3,flexWrap:"wrap"}},cSt.filter(function(s){return cl.some(function(l){return l.status===s.key;});}).map(function(s){return React.createElement("span",{key:s.key,style:{fontSize:10,padding:"1px 6px",borderRadius:6,background:s.bg,color:s.color}},cl.filter(function(l){return l.status===s.key;}).length+" "+s.label);})));})
          ));})
      ),

      tab==="ca"&&React.createElement(CAAdminView,{key:"ca-admin-"+caRefreshKey,companies:companies,onRefresh:function(){setCaRefreshKey(function(k){return k+1;});}}),

      tab==="stats"&&React.createElement(LeadsStatsAdminView,{companies:companies}),

      tab==="connexions"&&React.createElement("div",null,
        React.createElement(KpiRow,{items:[{icon:"🔐",bg:"#E6F1FB",label:"Connexions (200 dernières)",value:loginHistory.length},{icon:"📅",bg:"#E3F6E8",label:"Aujourd'hui",value:loginHistory.filter(function(h){return h.login_at&&new Date(h.login_at).toDateString()===new Date().toDateString();}).length},{icon:"👤",bg:"#EEEDFE",label:"Utilisateurs distincts",value:Object.keys(loginHistory.reduce(function(a,h){a[(h.company_id||"")+"|"+(h.user_name||"")]=1;return a;},{})).length}]}),
        React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:8,marginBottom:20}},
          companies.map(function(c){var net=NETWORKS[c.network],history=loginHistory.filter(function(h){return h.company_id===c.id;}),last=history[0],lastDate=last?new Date(last.login_at):null,daysSince=lastDate?Math.floor((Date.now()-lastDate)/86400000):null;var col=daysSince===null?"#9c9a94":daysSince===0?"#27500A":daysSince<=3?"#633806":"#A32D2D";var bg=daysSince===null?"#f5f5f3":daysSince===0?"#EAF3DE":daysSince<=3?"#FAEEDA":"#FCEBEB";var label=daysSince===null?"Jamais connecté":daysSince===0?"Connecté aujourd'hui":daysSince===1?"Il y a 1 jour":"Il y a "+daysSince+" jours";return React.createElement("div",{key:c.id,style:{background:"var(--color-background-primary)",borderRadius:9,border:"1px solid var(--color-border-tertiary)",padding:"10px 14px"}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6,marginBottom:6}},React.createElement("div",{style:{width:7,height:7,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:500,fontSize:13}},c.name)),React.createElement("div",{style:{fontSize:11,padding:"2px 8px",borderRadius:8,background:bg,color:col,display:"inline-block",marginBottom:4,fontWeight:500}},label),React.createElement("div",{style:{fontSize:11,color:"var(--color-text-tertiary)"}},history.length+" connexion"+(history.length>1?"s":"")+(lastDate?" · "+lastDate.toLocaleDateString("fr-FR")+" "+lastDate.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):"")));})
        ),
        React.createElement("div",{style:{fontWeight:500,fontSize:13,marginBottom:10}},"Journal détaillé"),
        loginHistory.length===0&&React.createElement("div",{style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)",background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)"}},"Aucune connexion."),
        loginHistory.length>0&&React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",overflow:"hidden"}},
          React.createElement("table",{style:{width:"100%",borderCollapse:"collapse"}},
            React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",fontSize:11,color:"var(--color-text-secondary)"}},
              ["Société","Utilisateur","Rôle","Date et heure"].map(function(h){return React.createElement("th",{key:h,style:{padding:"8px 14px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},h);})
            )),
            React.createElement("tbody",null,loginHistory.map(function(h,i){
              var co=companies.find(function(c){return c.id===h.company_id;})||{name:h.company_name||"—",network:"renovation"};
              var net=NETWORKS[co.network]||NETWORKS.renovation;
              var d=new Date(h.login_at);
              var roleLabel=h.role==="admin"?"🔧 Admin":h.role==="subadmin"?"⚙️ Admin local":h.role==="commercial"?"👤 Commercial":"🏢 Société";
              var roleBg=h.role==="admin"?"#F3E8FF":h.role==="subadmin"?"#E8F0FE":h.role==="commercial"?"#E1F5EE":"var(--color-background-secondary)";
              var roleColor=h.role==="admin"?"#6B21A8":h.role==="subadmin"?"#1A73E8":h.role==="commercial"?"#0F6E56":"var(--color-text-secondary)";
              return React.createElement("tr",{key:h.id,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:i%2===0?"transparent":"var(--color-background-secondary)"}},
                React.createElement("td",{style:{padding:"9px 14px",fontWeight:500}},
                  React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8}},
                    React.createElement("div",{style:{width:7,height:7,borderRadius:"50%",background:net.color}}),
                    h.company_name||co.name||"—"
                  )
                ),
                React.createElement("td",{style:{padding:"9px 14px",fontWeight:500}},h.user_name||"—"),
                React.createElement("td",{style:{padding:"9px 14px"}},
                  React.createElement("span",{style:{fontSize:11,background:roleBg,color:roleColor,padding:"2px 8px",borderRadius:9,fontWeight:500}},roleLabel)
                ),
                React.createElement("td",{style:{padding:"9px 14px",fontSize:13,color:"var(--color-text-secondary)"}},
                  d.toLocaleDateString("fr-FR",{weekday:"long",day:"2-digit",month:"long",year:"numeric"})+" à "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})
                )
              );
            }))
          )
        )
      ),

      tab==="legal"&&React.createElement(LegalAdmin,{companies:companies}),
      tab==="companies"&&React.createElement("div",null,
        React.createElement(KpiRow,{items:[{icon:"🏢",bg:"#FAEEDA",label:"Sociétés",value:companies.length},{icon:"🏠",bg:"#E6F1FB",label:"Atriome",value:companies.filter(function(c){return c.network==="renovation";}).length},{icon:"💧",bg:"#E3F6E8",label:"MurHumide",value:companies.filter(function(c){return c.network==="humidite";}).length}]}),
        React.createElement("div",{style:{fontSize:13,color:"#6b7684",marginBottom:12}},"Cliquez sur \"Modifier\" pour changer le mot de passe."),
        React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:8}},
          companies.map(function(c){var net=NETWORKS[c.network],isEdit=editId===c.id;return React.createElement("div",{key:c.id,style:{background:"var(--color-background-primary)",borderRadius:9,border:"1px solid "+(isEdit?net.color:"var(--color-border-tertiary)"),padding:"12px 16px"}},React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},React.createElement("div",{style:{width:8,height:8,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:500,fontSize:14}},c.name),React.createElement("span",{style:{fontSize:11,background:net.light,color:net.color,padding:"1px 7px",borderRadius:9}},net.label),React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},"Login : ",React.createElement("b",null,c.login))),React.createElement("div",{style:{display:"flex",gap:6,alignItems:"center"}},React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)"}},(grouped[c.id]||[]).length+" leads"),isEdit?React.createElement("button",{onClick:function(){setEditId(null);},style:{padding:"5px 12px",borderRadius:7,border:"1px solid var(--color-border-secondary)",background:"transparent",fontSize:12,cursor:"pointer",color:"var(--color-text-secondary)"}},"Annuler"):React.createElement("button",{onClick:function(){setEditId(c.id);setEditPwd("");},style:{padding:"5px 12px",borderRadius:7,border:"1px solid "+net.color,background:net.light,color:net.color,fontSize:12,cursor:"pointer",fontWeight:500}},"✏ Modifier mdp"))),isEdit&&React.createElement("div",{style:{marginTop:12,padding:"12px 14px",background:"var(--color-background-secondary)",borderRadius:8,display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)",whiteSpace:"nowrap"}},"Saisissez un nouveau mot de passe"),React.createElement("span",{style:{fontSize:12,color:"var(--color-text-secondary)",whiteSpace:"nowrap"}},"Nouveau :"),React.createElement("input",{value:editPwd,onChange:function(e){setEditPwd(e.target.value);},onKeyDown:function(e){if(e.key==="Enter"&&editPwd)savePassword(c.id,editPwd);},placeholder:"Nouveau mot de passe",autoFocus:true,style:{padding:"6px 10px",borderRadius:7,border:"1px solid "+net.color,fontSize:13,background:"var(--color-background-primary)",color:"var(--color-text-primary)",flex:1,minWidth:180,outline:"none"}}),React.createElement("button",{onClick:function(){if(editPwd)savePassword(c.id,editPwd);},disabled:!editPwd,style:{padding:"6px 16px",borderRadius:7,border:"none",background:editPwd?net.color:"#ccc",color:"#fff",fontWeight:500,fontSize:13,cursor:editPwd?"pointer":"not-allowed"}},"✓ Enregistrer")));})
        )
      )
    )
    )
  );
}

function makeSubAdminTable(paginated,shown,page,net,selected,toggleAll,toggleSelect,commerciaux,setPanel,groupByDept,filter,counts,setFilter,search,setSearch,dateFrom,setDateFrom,dateTo,setDateTo,setGroupByDept,assignTarget,setAssignTarget,selectedCount,assign,assigning,setSelected,PAGE_SIZE,companyId){
  function renderRow(l,i){
    var comm=l.assignedTo?commerciaux.find(function(c){return c.id===l.assignedTo;}):null;
    return React.createElement("tr",{key:l.id,className:"dl-row",style:{borderBottom:"1px solid #eef1f6",background:selected[l.id]?net.light:"transparent"}},
      React.createElement("td",{style:{padding:"13px 14px",width:34}},React.createElement("input",{type:"checkbox",checked:!!selected[l.id],onChange:function(){toggleSelect(l.id);},style:{cursor:"pointer",width:16,height:16}})),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,color:"var(--color-text-secondary)",whiteSpace:"nowrap"}},React.createElement("span",{className:"dl-dfull"},fmtDate(l.importedAt)),React.createElement("span",{className:"dl-dshort"},fmtDate(l.importedAt).replace(/\/(\d{2})(\d{2})$/,"/$2"))),
      React.createElement("td",{style:{padding:"13px 14px",minWidth:150}},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},React.createElement("div",{style:{fontWeight:600,color:"#1a2433"}},l.firstName+" "+l.lastName))),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:13,whiteSpace:"nowrap"}},l.phone?React.createElement("a",{href:"tel:"+l.phone,style:{color:net.color,textDecoration:"none",fontWeight:500}},l.phone):"—"),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,minWidth:160}},l.email?React.createElement("a",{href:"mailto:"+l.email,style:{color:"#3b4757",textDecoration:"none",wordBreak:"break-all"}},l.email):React.createElement("span",{style:{color:"var(--color-text-tertiary)"}},"—")),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:13}},React.createElement("div",{style:{whiteSpace:"nowrap"}},fmtVille(l))),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement(SourceBadge,{source:l.source})),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement(Badge,{statusKey:l.status,companyId:companyId})),
      React.createElement("td",{style:{padding:"13px 14px"}},comm?React.createElement("span",{style:{fontSize:11.5,background:net.light,color:net.color,padding:"3px 10px",borderRadius:999,fontWeight:600}},comm.nom):React.createElement("span",{style:{fontSize:12,color:"var(--color-text-tertiary)"}},"Non assigné")),
      React.createElement("td",{style:{padding:"13px 14px",fontSize:12,color:"var(--color-text-secondary)",maxWidth:140}},l.note?l.note.slice(0,50)+(l.note.length>50?"…":""):React.createElement("span",{style:{color:"var(--color-text-tertiary)"}},"—")),
      React.createElement("td",{style:{padding:"13px 14px"}},React.createElement("button",{onClick:function(){setPanel(l);},className:"dl-act",style:{padding:"6px 14px",borderRadius:9,border:"none",background:net.light,color:net.color,fontSize:12.5,cursor:"pointer",fontWeight:600}},"Gérer"))
    );
  }
  function renderTable(rows){
    return React.createElement("div",{style:{background:"#fff",borderRadius:14,border:"1px solid #e9edf3",overflowX:"auto",boxShadow:"0 2px 10px rgba(20,40,80,.05)"}},
      React.createElement("table",{className:"dl-stk3",style:{width:"100%",borderCollapse:"collapse",minWidth:900,"--w1":"34px","--w2":"60px"}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"#f6f8fb",fontSize:11,color:"#6b7684",textTransform:"uppercase",letterSpacing:.4}},
          React.createElement("th",{style:{padding:"11px 14px",borderBottom:"1px solid #e9edf3",width:34}},React.createElement("input",{type:"checkbox",onChange:function(){toggleAll();},style:{cursor:"pointer",width:16,height:16}})),
          ["Date","Contact","Téléphone","Email","CP / Ville","Origine","Statut","Assigné à","Note","Action"].map(function(h){return React.createElement("th",{key:h,style:{padding:"11px 14px",textAlign:"left",fontWeight:600,borderBottom:"1px solid #e9edf3",whiteSpace:"nowrap"}},h);})
        )),
        React.createElement("tbody",null,rows.map(function(l,i){return renderRow(l,i);}),rows.length===0&&React.createElement("tr",null,React.createElement("td",{colSpan:11,style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)",fontSize:13}},"Aucun lead ne correspond.")))
      )
    );
  }
  if(!groupByDept)return renderTable(paginated);
  var groups={};shown.forEach(function(l){var d=(l.zip||"00").slice(0,2).toUpperCase();if(!groups[d])groups[d]=[];groups[d].push(l);});
  var depts=Object.keys(groups).sort();
  return React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:16}},
    depts.length===0&&React.createElement("div",{style:{padding:24,textAlign:"center",color:"var(--color-text-secondary)"}},"Aucun lead."),
    depts.map(function(dept){var dl=groups[dept];return React.createElement("div",{key:dept},React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,marginBottom:8}},React.createElement("span",{style:{fontWeight:500,color:net.color,fontSize:14}},"📍 Département "+dept),React.createElement("span",{style:{fontSize:12,background:net.color,color:"#fff",borderRadius:9,padding:"1px 8px"}},dl.length+" lead"+(dl.length>1?"s":""))),renderTable(dl));})
  );
}

var ADMIN_THEME_CSS=".dl-admin{--color-background-primary:#fff;--color-background-secondary:#f6f8fb;--color-background-tertiary:#eef3fa;--color-border-tertiary:#e9edf3;--color-border-secondary:#d9e0ea;--color-text-secondary:#5b6573;--color-text-tertiary:#8a95a5;--color-text-primary:#1a2433}.dl-admin div[style*='border-radius: 10px'][style*='solid'],.dl-admin div[style*='border-radius: 12px'][style*='solid'],.dl-admin div[style*='border-radius: 14px'][style*='solid']{border-radius:16px!important;box-shadow:0 2px 12px rgba(20,40,80,.06);border-color:#eef1f6!important}.dl-admin table{border-collapse:collapse}.dl-admin th{text-transform:uppercase;letter-spacing:.4px;font-size:11px!important;font-weight:600!important;color:#6b7684!important;background:#f6f8fb!important}.dl-admin tbody tr{transition:background .12s}.dl-admin tbody tr:hover{background:#f6f9fd!important}.dl-admin button[style*='border-radius: 8px'],.dl-admin button[style*='border-radius: 7px'],.dl-admin button[style*='border-radius: 9px']{border-radius:10px!important}.dl-admin input:not([type=checkbox]):not([type=file]),.dl-admin select,.dl-admin textarea{border-radius:10px!important;border-color:#d9e0ea!important;background-color:#fff}.dl-admin input:focus,.dl-admin select:focus,.dl-admin textarea:focus{outline:none;border-color:#185FA5!important;box-shadow:0 0 0 3px rgba(24,95,165,.15)}.dl-admin h2,.dl-admin h3{color:#12263f}";

function SubHeader(props){
  var net=props.net,ini=(props.title||"").replace(/[^A-Za-z0-9]/g,"").slice(0,2).toUpperCase();
  return React.createElement("div",{className:"dl-hdr",style:{background:"rgba(255,255,255,.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid #e9edf3",padding:"12px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50,flexWrap:"wrap",gap:10}},
    React.createElement("div",{style:{display:"flex",alignItems:"center",gap:16}},
      React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{height:38}}),
      React.createElement("div",{style:{width:1,height:30,background:"#e3e8ef"}}),
      React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"7px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff"}},React.createElement("span",{style:{width:9,height:9,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:600}},props.title),React.createElement("span",{style:{fontSize:11.5,background:net.light,color:net.color,padding:"2px 9px",borderRadius:999}},net.label))),
    React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},
      React.createElement("button",{onClick:props.onLogout,style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"Déconnexion"),
      React.createElement("div",{className:"dl-hav",style:{width:38,height:38,borderRadius:"50%",background:net.color,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13}},ini)));
}

function Pills(props){
  return React.createElement("div",{style:{display:"inline-flex",gap:4,padding:5,borderRadius:14,background:"#fff",border:"1px solid #eef1f6",boxShadow:"0 2px 8px rgba(20,40,80,.04)",marginBottom:18,flexWrap:"wrap"}},
    props.items.map(function(it){var on=props.active===it[0];return React.createElement("button",{key:it[0],onClick:function(){props.onChange(it[0]);},style:{padding:"9px 20px",border:"none",borderRadius:10,background:on?props.net.color:"transparent",color:on?"#fff":"#5b6573",fontWeight:on?600:500,fontSize:14,cursor:"pointer",boxShadow:on?"0 4px 12px rgba(24,95,165,.25)":"none",transition:"all .15s"}},it[1]);}));
}

function LeadKpis(props){
  var myLeads=props.leads;
  var k=useMemo(function(){
    var now=new Date(),m0=new Date(now.getFullYear(),now.getMonth(),1),m1=new Date(now.getFullYear(),now.getMonth()-1,1),d30=new Date(now.getTime()-30*864e5),d60=new Date(now.getTime()-60*864e5);
    var cM=0,cP=0,c30=0,c60=0,nw=0,sg=0,valid=myLeads.filter(function(l){return l.status!=="spam";});
    valid.forEach(function(l){var d=parseLeadDate(l.importedAt);if(l.status==="nouveau")nw++;if(l.status==="signe")sg++;if(!d)return;if(d>=m0)cM++;else if(d>=m1)cP++;if(d>=d30)c30++;else if(d>=d60)c60++;});
    function dl(a,b){return b>0?Math.round((a-b)/b*100):null;}
    return{m:cM,mD:dl(cM,cP),d:c30,dD:dl(c30,c60),nw:nw,rate:valid.length?Math.round(sg/valid.length*100):0};
  },[myLeads]);
  function chip(d){return d!==null&&React.createElement("span",{style:{fontSize:11.5,fontWeight:600,padding:"2px 8px",borderRadius:8,background:d>=0?"#E3F6E8":"#FDECEC",color:d>=0?"#1E7B3A":"#B03A3A"}},(d>=0?"↑ +":"↓ ")+d+" %");}
  function card(icon,bg,label,val,d){return React.createElement("div",{key:label,style:{background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6",padding:"14px 18px",display:"flex",alignItems:"center",gap:14,flex:"1 1 200px",minWidth:190}},
    React.createElement("div",{style:{width:44,height:44,borderRadius:"50%",background:bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}},icon),
    React.createElement("div",null,React.createElement("div",{style:{fontSize:12.5,color:"#6b7684"}},label),React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8}},React.createElement("span",{style:{fontSize:24,fontWeight:700,color:"#12263f"}},val),d!==undefined&&chip(d))));}
  return React.createElement("div",{style:{display:"flex",gap:14,flexWrap:"wrap",marginBottom:18}},card("👥","#E6F1FB","Leads du mois",k.m,k.mD),card("📅","#E3F6E8","Leads (30 jours)",k.d,k.dD),card("🔔","#FAEEDA","Leads à traiter",k.nw),card("🎯","#EEEDFE","Taux de signature",k.rate+" %"));
}

function makeSubAdminView(companyId,companyName,network,tableName,dbTable){
  return function(props){
    var leads=props.leads,setLeads=props.setLeads,companies=props.companies,onLogout=props.onLogout;
    var net=NETWORKS[network];
    var [commerciaux,setCommerciaux]=useState([]);var [loading,setLoading]=useState(true);
    var [tab,setTab]=useState("dashboard"),[navOpen,setNavOpen]=useState(false);
    var [selected,setSelected]=useState({});var [assignTarget,setAssignTarget]=useState("");var [assigning,setAssigning]=useState(false);
    var [msg,setMsg]=useState(null);var [panel,setPanel]=useState(null);var [openContact,setOpenContact]=useState(null);
    var [filter,setFilter]=useState("tous");var [search,setSearch]=useState("");
    var [sortDesc,setSortDesc]=useState(true);var [page,setPage]=useState(1);
    var [dateFrom,setDateFrom]=useState("");var [dateTo,setDateTo]=useState("");var [groupByDept,setGroupByDept]=useState(false);
    var [newLogin,setNewLogin]=useState("");var [newPwd,setNewPwd]=useState("");var [newNom,setNewNom]=useState("");var [creating,setCreating]=useState(false);
    var myLeads=useMemo(function(){return leads.filter(function(l){return l.companyId===companyId;});},[leads]);
    useEffect(function(){dbSelect(dbTable,"order=created_at.asc").then(function(rows){setCommerciaux(rows||[]);setLoading(false);}).catch(function(){setLoading(false);});},[] );
    var shown=useMemo(function(){
      var filtered=myLeads.filter(function(l){
        var matchStatus=filter==="spam"?l.status==="spam":filter==="tous"?l.status!=="spam":l.status===filter;
        var q=search.toLowerCase();var matchSearch=!q||[l.firstName,l.lastName,l.email,l.phone,l.city,l.campaign].some(function(v){return(v||"").toLowerCase().includes(q);});
        var lDate=parseLeadDate(l.importedAt);var matchFrom=!dateFrom||!lDate||lDate>=new Date(dateFrom);var matchTo=!dateTo||!lDate||lDate<=new Date(dateTo+"T23:59:59");
        return matchStatus&&matchSearch&&matchFrom&&matchTo;
      });
      filtered.sort(function(a,b){var da=parseLeadDate(a.importedAt)||new Date(0),db=parseLeadDate(b.importedAt)||new Date(0);return sortDesc?db-da:da-db;});
      return filtered;
    },[myLeads,filter,search,sortDesc,dateFrom,dateTo]);
    var paginated=shown.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    var selectedCount=Object.values(selected).filter(Boolean).length;
    var counts=useMemo(function(){var r={tous:myLeads.filter(function(l){return l.status!=="spam";}).length};STATUSES.forEach(function(s){r[s.key]=myLeads.filter(function(l){return l.status===s.key;}).length;});return r;},[myLeads]);
    function toggleSelect(id){setSelected(function(prev){var r=Object.assign({},prev);r[id]=!r[id];return r;});}
    function toggleAll(){var allSel=paginated.every(function(l){return selected[l.id];});setSelected(function(prev){var r=Object.assign({},prev);paginated.forEach(function(l){r[l.id]=!allSel;});return r;});}
    async function assign(){
      if(!assignTarget||selectedCount===0)return;
      var ids=Object.keys(selected).filter(function(id){return selected[id];});
      var none=assignTarget==="__none",comm=none?{nom:""}:commerciaux.find(function(c){return c.id===assignTarget;});if(!comm)return;
      setAssigning(true);
      try{for(var i=0;i<ids.length;i++){await dbUpdate("leads","id=eq."+ids[i],{assigned_to:none?null:assignTarget});}setLeads(function(prev){return prev.map(function(l){return ids.indexOf(l.id)>=0?Object.assign({},l,{assignedTo:none?null:assignTarget}):l;});});setSelected({});setAssignTarget("");setMsg({type:"ok",text:"✓ "+ids.length+" lead"+(ids.length>1?"s":"")+(none?" : attribution retirée":" assigné"+(ids.length>1?"s":"")+" à "+comm.nom)});}
      catch(e){setMsg({type:"error",text:"Erreur : "+e.message});}
      setAssigning(false);
    }
    async function createCommercial(){
      if(!newLogin.trim()||!newPwd.trim()||!newNom.trim())return;setCreating(true);
      var prefix=dbTable.replace("_commerciaux","")+"c_";
      var row={id:prefix+Date.now()+"_"+Math.random().toString(36).slice(2,6),nom:newNom.trim(),login:newLogin.trim()};
      try{
        await dbInsertOne(dbTable,row);
        try{await apiPost("/api/admin-users",{action:"create_commercial",table:dbTable,commercialId:row.id,login:row.login,password:newPwd.trim()});}
        catch(e2){try{await dbDelete(dbTable,"id=eq."+row.id);}catch(x){}throw e2;}
        setCommerciaux(function(prev){return prev.concat(row);});setNewLogin("");setNewPwd("");setNewNom("");setMsg({type:"ok",text:"✓ Commercial "+row.nom+" créé."});
      }catch(e){setMsg({type:"error",text:"Erreur : "+e.message});}
      setCreating(false);
    }
    async function deleteCommercial(id){
      if(!window.confirm("Supprimer ce commercial ?"))return;
      try{await apiPost("/api/admin-users",{action:"delete_commercial",table:dbTable,commercialId:id});}catch(e3){alert("Suppression impossible : "+e3.message);return;}
      await dbDelete(dbTable,"id=eq."+id);
      var al=myLeads.filter(function(l){return l.assignedTo===id;});
      for(var i=0;i<al.length;i++){await dbUpdate("leads","id=eq."+al[i].id,{assigned_to:null});}
      setLeads(function(prev){return prev.map(function(l){return l.assignedTo===id?Object.assign({},l,{assignedTo:null}):l;});});
      setCommerciaux(function(prev){return prev.filter(function(c){return c.id!==id;});});
    }
    async function saveLeadUpdate(id,status,note){await dbUpdate("leads","id=eq."+id,{status:status,note:note});setLeads(function(prev){return prev.map(function(l){return l.id===id?Object.assign({},l,{status:status,note:note}):l;});});}
    if(loading)return React.createElement("div",{style:{padding:40,textAlign:"center"}},"Chargement…");
    var navItems=[["dashboard","🏠","Tableau de bord"],["leads","👥","Leads"],["ca","💶","CA Facturé"],["contacts","🩺","Contacts & diagnostics"],["stats","📊","Source de contacts"],["commerciaux","🧑‍💼","Commerciaux"]];
    var coObj={id:companyId,name:companyName,network:network};
    async function convertLead(l){try{var r=await ensureContactFromLead(coObj,l,companyName+" (admin)");setPanel(null);setOpenContact(r.contact.id);setTab("contacts");}catch(e){alert("Erreur : "+e.message);}}
    var ghost2={padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"};
    return React.createElement("div",{style:{minHeight:"100vh",display:"flex",background:"linear-gradient(180deg,#eef3fa 0%,#f7f9fc 40%)",fontSize:14,color:"#1a2433"}},
      React.createElement("style",null,MOBILE_CSS+DOFE_CSS+ADMIN_THEME_CSS+SIDEBAR_CSS),
      React.createElement(SideNav,{items:navItems,active:tab,onChange:setTab,open:navOpen,onClose:function(){setNavOpen(false);}}),
      React.createElement("div",{style:{flex:1,minWidth:0}},
      React.createElement("div",{className:"dl-hdr",style:{background:"rgba(255,255,255,.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid #e9edf3",padding:"12px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50,gap:10,flexWrap:"wrap"}},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:12}},
          React.createElement("button",{className:"dl-burger",onClick:function(){setNavOpen(true);},style:{border:"1px solid #e3e8ef",background:"#fff",borderRadius:9,padding:"6px 11px",fontSize:16,cursor:"pointer"}},"☰"),
          React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"7px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff"}},React.createElement("span",{style:{width:9,height:9,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:600}},companyName),React.createElement("span",{style:{fontSize:11.5,background:net.light,color:net.color,padding:"2px 9px",borderRadius:999}},net.label))),
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},
          React.createElement("button",{onClick:onLogout,style:ghost2},"Déconnexion"),
          React.createElement("div",{className:"dl-hav",style:{width:38,height:38,borderRadius:"50%",background:net.color,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13}},companyName.replace(/[^A-Za-z0-9]/g,"").slice(0,2).toUpperCase()))),
      React.createElement("div",{className:"dl-admin",style:{padding:"22px 24px 40px",maxWidth:1500,margin:"0 auto"}},
        tab==="dashboard"&&React.createElement(CompanyDashboard,{company:coObj,net:net,myLeads:myLeads,go:setTab,onOpen:function(l){setPanel(l);}}),
        msg&&React.createElement("div",{style:{padding:"10px 14px",borderRadius:8,background:msg.type==="ok"?"#EAF3DE":"#FCEBEB",color:msg.type==="ok"?"#27500A":"#791F1F",marginBottom:14,fontSize:13,display:"flex",justifyContent:"space-between"}},msg.text,React.createElement("button",{onClick:function(){setMsg(null);},style:{background:"none",border:"none",cursor:"pointer",color:"inherit"}},"✕")),
        tab==="leads"&&React.createElement("div",null,
          selectedCount>0&&React.createElement("div",{style:{background:net.light,border:"1px solid "+net.color,borderRadius:10,padding:"12px 16px",marginBottom:14,display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}},
            React.createElement("span",{style:{fontWeight:500,color:net.color,fontSize:13}},selectedCount+" lead"+(selectedCount>1?"s":"")+" sélectionné"+(selectedCount>1?"s":"")),
            React.createElement("select",{value:assignTarget,onChange:function(e){setAssignTarget(e.target.value);},style:Object.assign({},inp,{flex:1,minWidth:160})},React.createElement("option",{value:""},"— Choisir un commercial —"),React.createElement("option",{value:"__none"},"✕ Retirer l'attribution"),commerciaux.map(function(c){return React.createElement("option",{key:c.id,value:c.id},c.nom);})),
            React.createElement("button",{onClick:assign,disabled:!assignTarget||assigning,style:{padding:"7px 16px",borderRadius:8,border:"none",background:assignTarget?net.color:"#ccc",color:"#fff",fontWeight:500,fontSize:13,cursor:assignTarget?"pointer":"not-allowed"}},assigning?"…":assignTarget==="__none"?"✓ Retirer":"✓ Assigner"),
            React.createElement("button",{onClick:function(){setSelected({});},style:{padding:"7px 12px",borderRadius:8,border:"1px solid var(--color-border-secondary)",background:"transparent",fontSize:12,cursor:"pointer",color:"var(--color-text-secondary)"}},"Annuler")
          ),
          React.createElement("div",{style:{background:"#fff",borderRadius:16,boxShadow:"0 2px 12px rgba(20,40,80,.06)",border:"1px solid #eef1f6",padding:16,marginBottom:16}},
          React.createElement("div",{style:{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",marginBottom:14}},
            React.createElement("input",{value:search,onChange:function(e){setSearch(e.target.value);},placeholder:"🔍  Rechercher un lead (nom, téléphone, e-mail, ville, CP…)",style:Object.assign({},inp,{flex:"2 1 260px",padding:"11px 14px",borderRadius:10,fontSize:14,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
            React.createElement("div",{style:{display:"flex",alignItems:"center",gap:6,flex:"1 1 280px"}},
              React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},"Du"),
              React.createElement("input",{type:"date",value:dateFrom,onChange:function(e){setDateFrom(e.target.value);},style:Object.assign({},inp,{flex:1,padding:"10px 10px",borderRadius:10,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
              React.createElement("span",{style:{fontSize:12.5,color:"#6b7684"}},"au"),
              React.createElement("input",{type:"date",value:dateTo,onChange:function(e){setDateTo(e.target.value);},style:Object.assign({},inp,{flex:1,padding:"10px 10px",borderRadius:10,border:"1px solid #e3e8ef",background:"#f8fafc"})}),
              (dateFrom||dateTo)&&React.createElement("button",{onClick:function(){setDateFrom("");setDateTo("");},style:Object.assign({},ghost2,{padding:"8px 10px"})},"✕")),
            React.createElement("button",{onClick:function(){setGroupByDept(function(v){return!v;});},style:Object.assign({},ghost2,{borderColor:groupByDept?net.color:"#e3e8ef",background:groupByDept?net.light:"#fff",color:groupByDept?net.color:"#4a5565",whiteSpace:"nowrap"})},"📍 "+(groupByDept?"Groupé par dpt":"Grouper par dpt"))),
          React.createElement("div",{style:{display:"flex",justifyContent:"flex-end",marginBottom:10}},React.createElement("button",{onClick:function(){exportCSV(myLeads,companyName);},style:ghost2},"⬇ Exporter")),
          mobFilterSel(filter,setFilter,getStatuses(companyId),typeof counts!=="undefined"?counts:null,net),
          React.createElement("div",{className:"dl-chips",style:{display:"flex",gap:8,flexWrap:"wrap"}},
            React.createElement("button",{onClick:function(){setFilter("tous");},style:pillM(filter==="tous",net.color,net.light)},"Tous ("+counts.tous+")"),
            getStatuses(companyId).filter(function(x){return x.key!=="spam";}).map(function(x){return React.createElement("button",{key:x.key,onClick:function(){setFilter(x.key);},style:pillM(filter===x.key,x.color,x.bg)},x.label+" ("+(counts[x.key]||0)+")");}))),
          makeSubAdminTable(paginated,shown,page,net,selected,toggleAll,toggleSelect,commerciaux,setPanel,groupByDept,filter,counts,setFilter,search,setSearch,dateFrom,setDateFrom,dateTo,setDateTo,setGroupByDept,assignTarget,setAssignTarget,selectedCount,assign,assigning,setSelected,PAGE_SIZE,companyId),
          !groupByDept&&React.createElement(Pagination,{page:page,total:shown.length,pageSize:PAGE_SIZE,onChange:function(p){setPage(p);window.scrollTo(0,0);},color:net.color})
        ),
        React.createElement("div",{style:{display:tab==="ca"?"block":"none"}},React.createElement(CAView,{company:{id:companyId,name:companyName,network:network},companies:companies||INIT_COMPANIES})),
        tab==="contacts"&&React.createElement(ContactsModule,{canEdit:true,company:coObj,author:companyName+" (admin)",openId:openContact,onOpened:function(){setOpenContact(null);}}),
        tab==="stats"&&React.createElement(LeadsStatsView,{company:{id:companyId,name:companyName,network:network},net:net}),
        tab==="commerciaux"&&React.createElement("div",null,
          React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",padding:20,marginBottom:16}},
            React.createElement("div",{style:{fontWeight:500,marginBottom:14}},"Créer un accès à un commercial"),
            React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},
              React.createElement("input",{value:newNom,onChange:function(e){setNewNom(e.target.value);},placeholder:"Nom complet",style:Object.assign({},inp,{flex:2,minWidth:160})}),
              React.createElement("input",{value:newLogin,onChange:function(e){setNewLogin(e.target.value);},placeholder:"Login",style:Object.assign({},inp,{flex:1,minWidth:120})}),
              React.createElement("input",{value:newPwd,onChange:function(e){setNewPwd(e.target.value);},placeholder:"Mot de passe",style:Object.assign({},inp,{flex:1,minWidth:120})}),
              React.createElement("button",{onClick:createCommercial,disabled:creating||!newLogin||!newPwd||!newNom,style:{padding:"7px 16px",borderRadius:8,border:"none",background:net.color,color:"#fff",fontWeight:500,fontSize:13,cursor:"pointer",whiteSpace:"nowrap",opacity:creating?0.7:1}},creating?"…":"+ Créer")
            )
          ),
          commerciaux.length===0
            ? React.createElement("div",{style:{padding:32,textAlign:"center",color:"var(--color-text-secondary)",background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)"}},"Aucun commercial créé.")
            : React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:8}},
                commerciaux.map(function(c){var assignedCount=myLeads.filter(function(l){return l.assignedTo===c.id;}).length;return React.createElement("div",{key:c.id,style:{background:"var(--color-background-primary)",borderRadius:9,border:"1px solid var(--color-border-tertiary)",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}},React.createElement("div",null,React.createElement("div",{style:{fontWeight:500,fontSize:14}},c.nom),React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)",marginTop:2}},"Login : ",React.createElement("b",null,c.login)," · ",assignedCount," lead"+(assignedCount>1?"s":"")+" assigné"+(assignedCount>1?"s":""))),React.createElement("button",{onClick:function(){deleteCommercial(c.id);},style:{padding:"5px 12px",borderRadius:7,border:"1px solid #F7C1C1",background:"transparent",color:"#A32D2D",fontSize:12,cursor:"pointer"}},"🗑 Supprimer"));})
              )
        )
      )
      ),
      panel&&React.createElement(LeadPanel,{lead:panel,color:net.color,companyId:companyId,onConvert:convertLead,onClose:function(){setPanel(null);},onSave:saveLeadUpdate})
    );
  };
}

var MH76AdminView=makeSubAdminView("c19","76 MH","humidite","mh76_commerciaux","mh76_commerciaux");
var MH30AdminView=makeSubAdminView("c14","30 MH","humidite","mh30_commerciaux","mh30_commerciaux");
var MH83AdminView=makeSubAdminView("c20","83 MH","humidite","mh83_commerciaux","mh83_commerciaux");
var ATM52AdminView=makeSubAdminView("c5","52 ATM","renovation","atm52_commerciaux","atm52_commerciaux");

function makeSubCommercialView(companyId,companyName,network,dbTable){
  return function(props){
    var commercial=props.commercial,leads=props.leads,setLeads=props.setLeads,onLogout=props.onLogout;
    var net=NETWORKS[network];
    var [openContact,setOpenContact]=useState(null);var [panel,setPanel]=useState(null);var [ctab,setCtab]=useState("dashboard"),[cnav,setCnav]=useState(false);var [filter,setFilter]=useState("tous");var [search,setSearch]=useState("");var [sortDesc,setSortDesc]=useState(true);var [page,setPage]=useState(1);
    var myLeads=useMemo(function(){return leads.filter(function(l){return l.companyId===companyId&&l.assignedTo===commercial.id;});},[leads,commercial.id]);
    var shown=useMemo(function(){var filtered=myLeads.filter(function(l){var matchStatus=filter==="spam"?l.status==="spam":filter==="tous"?l.status!=="spam":l.status===filter;var q=search.toLowerCase();var matchSearch=!q||[l.firstName,l.lastName,l.email,l.phone,l.city,l.campaign].some(function(v){return(v||"").toLowerCase().includes(q);});return matchStatus&&matchSearch;});filtered.sort(function(a,b){var da=parseLeadDate(a.importedAt)||new Date(0),db=parseLeadDate(b.importedAt)||new Date(0);return sortDesc?db-da:da-db;});return filtered;},[myLeads,filter,search,sortDesc]);
    var counts=useMemo(function(){var r={tous:myLeads.filter(function(l){return l.status!=="spam";}).length};STATUSES.forEach(function(s){r[s.key]=myLeads.filter(function(l){return l.status===s.key;}).length;});return r;},[myLeads]);
    var paginated=shown.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    async function saveLeadUpdate(id,status,note){await dbUpdate("leads","id=eq."+id,{status:status,note:note});setLeads(function(prev){return prev.map(function(l){return l.id===id?Object.assign({},l,{status:status,note:note}):l;});});}
    var navItems=[["dashboard","🏠","Tableau de bord"],["leads","👥","Leads"],["contacts","🩺","Contacts & diagnostics"]];
    var coObj={id:companyId,name:companyName,network:network};
    async function convertLead(l){try{var r=await ensureContactFromLead(coObj,l,commercial.nom);setPanel(null);setOpenContact(r.contact.id);setCtab("contacts");}catch(e){alert("Erreur : "+e.message);}}
    var ghost2={padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"};
    return React.createElement("div",{style:{minHeight:"100vh",display:"flex",background:"linear-gradient(180deg,#eef3fa 0%,#f7f9fc 40%)",fontSize:14,color:"#1a2433"}},
      React.createElement("style",null,MOBILE_CSS+DOFE_CSS+ADMIN_THEME_CSS+SIDEBAR_CSS),
      React.createElement(SideNav,{items:navItems,active:ctab,onChange:setCtab,open:cnav,onClose:function(){setCnav(false);}}),
      React.createElement("div",{style:{flex:1,minWidth:0}},
      React.createElement("div",{className:"dl-hdr",style:{background:"rgba(255,255,255,.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid #e9edf3",padding:"12px 24px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50,gap:10,flexWrap:"wrap"}},
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:12}},
          React.createElement("button",{className:"dl-burger",onClick:function(){setCnav(true);},style:{border:"1px solid #e3e8ef",background:"#fff",borderRadius:9,padding:"6px 11px",fontSize:16,cursor:"pointer"}},"☰"),
          React.createElement("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"7px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff"}},React.createElement("span",{style:{width:9,height:9,borderRadius:"50%",background:net.color}}),React.createElement("span",{style:{fontWeight:600}},commercial.nom+" · "+companyName),React.createElement("span",{style:{fontSize:11.5,background:net.light,color:net.color,padding:"2px 9px",borderRadius:999}},net.label))),
        React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10}},
          React.createElement("button",{onClick:onLogout,style:ghost2},"Déconnexion"),
          React.createElement("div",{className:"dl-hav",style:{width:38,height:38,borderRadius:"50%",background:net.color,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13}},commercial.nom.replace(/[^A-Za-z0-9]/g,"").slice(0,2).toUpperCase()))),
      React.createElement("div",{className:"dl-admin",style:{padding:"22px 24px 40px",maxWidth:1500,margin:"0 auto"}},
        ctab==="dashboard"&&React.createElement(CompanyDashboard,{company:coObj,net:net,myLeads:myLeads,hideCa:true,go:setCtab,onOpen:function(l){setPanel(l);}}),
        ctab==="contacts"&&React.createElement(ContactsModule,{company:coObj,author:commercial.nom,openId:openContact,onOpened:function(){setOpenContact(null);}}),
        ctab==="leads"&&React.createElement("div",null,
        React.createElement("div",{style:{display:"flex",justifyContent:"flex-end",marginBottom:10}},React.createElement("button",{onClick:function(){exportCSV(myLeads,companyName);},style:{padding:"8px 14px",borderRadius:10,border:"1px solid #e3e8ef",background:"#fff",cursor:"pointer",fontSize:13,color:"#4a5565",fontWeight:500,whiteSpace:"nowrap"}},"⬇ Exporter")),
          mobFilterSel(filter,setFilter,STATUSES,typeof counts!=="undefined"?counts:null,net),React.createElement("div",{className:"dl-chips",style:{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}},
          React.createElement("button",{onClick:function(){setFilter("tous");},style:{padding:"6px 14px",borderRadius:8,border:"1px solid "+(filter==="tous"?net.color:"var(--color-border-secondary)"),background:filter==="tous"?net.light:"transparent",color:filter==="tous"?net.color:"var(--color-text-secondary)",fontSize:13,cursor:"pointer",fontWeight:filter==="tous"?500:400}},"Tous ("+counts.tous+")"),
          STATUSES.filter(function(s){return s.key!=="spam";}).map(function(s){return React.createElement("button",{key:s.key,onClick:function(){setFilter(s.key);},style:{padding:"6px 14px",borderRadius:8,border:"1px solid "+(filter===s.key?s.color:"var(--color-border-secondary)"),background:filter===s.key?s.bg:"transparent",color:filter===s.key?s.color:"var(--color-text-secondary)",fontSize:13,cursor:"pointer",fontWeight:filter===s.key?500:400}},s.label+" ("+(counts[s.key]||0)+")");})
        ),
        React.createElement("input",{value:search,onChange:function(e){setSearch(e.target.value);},placeholder:"Rechercher…",style:Object.assign({},inp,{width:"100%",boxSizing:"border-box",marginBottom:12})}),
        myLeads.length===0
          ? React.createElement("div",{style:{textAlign:"center",padding:60,background:"var(--color-background-primary)",borderRadius:12,border:"1px solid var(--color-border-tertiary)",color:"var(--color-text-secondary)"}},React.createElement("div",{style:{fontSize:32,marginBottom:10}},"📭"),React.createElement("div",{style:{fontWeight:500}},"Aucun contact assigné pour le moment"))
          : React.createElement("div",{style:{background:"var(--color-background-primary)",borderRadius:10,border:"1px solid var(--color-border-tertiary)",overflowX:"auto"}},
              React.createElement("table",{style:{width:"100%",borderCollapse:"collapse",minWidth:700}},
                React.createElement("thead",null,React.createElement("tr",{style:{background:"var(--color-background-secondary)",fontSize:11,color:"var(--color-text-secondary)"}},["Contact","Email","Téléphone","CP / Ville","Date","Origine","Statut","Action"].map(function(h){return React.createElement("th",{key:h,style:{padding:"8px 12px",textAlign:"left",fontWeight:500,borderBottom:"1px solid var(--color-border-tertiary)"}},h);}))),
                React.createElement("tbody",null,paginated.map(function(l,i){return React.createElement("tr",{key:l.id,style:{borderBottom:"1px solid var(--color-border-tertiary)",background:i%2===0?"transparent":"var(--color-background-secondary)"}},React.createElement("td",{style:{padding:"9px 12px",fontWeight:500}},l.firstName+" "+l.lastName),React.createElement("td",{style:{padding:"9px 12px",fontSize:12}},l.email?React.createElement("a",{href:"mailto:"+l.email,style:{color:net.color,textDecoration:"none"}},l.email):"—"),React.createElement("td",{style:{padding:"9px 12px",fontSize:12}},l.phone?React.createElement("a",{href:"tel:"+l.phone,style:{color:net.color,textDecoration:"none"}},l.phone):"—"),React.createElement("td",{style:{padding:"9px 12px",fontSize:12}},fmtVille(l)),React.createElement("td",{style:{padding:"9px 12px",fontSize:12,color:"var(--color-text-secondary)"}},fmtDate(l.importedAt)),React.createElement("td",{style:{padding:"9px 12px"}},React.createElement(SourceBadge,{source:l.source})),React.createElement("td",{style:{padding:"9px 12px"}},React.createElement(Badge,{statusKey:l.status,companyId:companyId})),React.createElement("td",{style:{padding:"9px 12px"}},React.createElement("button",{onClick:function(){setPanel(l);},style:{padding:"4px 10px",borderRadius:6,border:"1px solid "+net.color,background:"transparent",color:net.color,fontSize:12,cursor:"pointer"}},"Gérer")));})
                )
              )
            ),
        React.createElement(Pagination,{page:page,total:shown.length,pageSize:PAGE_SIZE,onChange:function(p){setPage(p);window.scrollTo(0,0);},color:net.color})
        )
      )
      ),
      panel&&React.createElement(LeadPanel,{lead:panel,color:net.color,companyId:companyId,onConvert:convertLead,onClose:function(){setPanel(null);},onSave:saveLeadUpdate})
    );
  };
}

var MH76CommercialView=makeSubCommercialView("c19","76 MH","humidite","mh76_commerciaux");
var MH30CommercialView=makeSubCommercialView("c14","30 MH","humidite","mh30_commerciaux");
var MH83CommercialView=makeSubCommercialView("c20","83 MH","humidite","mh83_commerciaux");
var ATM52CommercialView=makeSubCommercialView("c5","52 ATM","renovation","atm52_commerciaux");

/* ===== RGPD : documents légaux, acceptation des CGU, backstage ===== */
var LEGAL_ROUTES={"/mentions-legales":"mentions","/conditions-utilisation":"cgu","/politique-confidentialite":"confidentialite"};
var LEGAL_LABELS={mentions:"Mentions légales",cgu:"Conditions d'utilisation",confidentialite:"Politique de confidentialité"};
var LEGAL_PATHS={mentions:"/mentions-legales",cgu:"/conditions-utilisation",confidentialite:"/politique-confidentialite"};
function sanitizeLegalHtml(h){
  try{
    var doc=new DOMParser().parseFromString("<body>"+String(h||"")+"</body>","text/html");
    doc.querySelectorAll("script,style,iframe,object,embed,link,meta,form,base").forEach(function(n){n.remove();});
    doc.querySelectorAll("*").forEach(function(n){[].slice.call(n.attributes).forEach(function(a){var nm=a.name.toLowerCase(),v=String(a.value||"").trim().toLowerCase();if(nm.indexOf("on")===0||((nm==="href"||nm==="src")&&(v.indexOf("javascript:")===0||v.indexOf("data:")===0)))n.removeAttribute(a.name);});});
    return doc.body.innerHTML;
  }catch(e){return "";}
}
function fmtDT2(s){try{return new Date(s).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}catch(e){return s||"";}}
function fmtD2(s){try{return new Date(s).toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric"});}catch(e){return s||"";}}
function LegalLinks(props){
  var dark=props.dark!==false;
  return React.createElement("div",{className:"dl-legal",style:{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:"4px 12px",fontSize:11.5,marginTop:props.top!=null?props.top:14,lineHeight:1.6}},
    ["mentions","cgu","confidentialite"].map(function(k){return React.createElement("a",{key:k,href:LEGAL_PATHS[k],target:"_blank",rel:"noopener noreferrer",style:{color:dark?"rgba(255,255,255,.75)":"#6b7684",textDecoration:"underline",textUnderlineOffset:2}},LEGAL_LABELS[k]);}));
}
function LegalPage(props){
  var kind=props.kind;
  var [doc,setDoc]=useState(undefined);
  useEffect(function(){
    var alive=true;document.title=LEGAL_LABELS[kind]+" — SID";
    (async function(){
      try{
        var r=await fetch(SUPABASE_URL+"/rest/v1/legal_documents?doc_type=eq."+kind+"&published=eq.true&effective_at=lte."+encodeURIComponent(new Date().toISOString())+"&order=effective_at.desc&limit=1&select=title,version,effective_at,content_html",{headers:{"apikey":SUPABASE_ANON,"Authorization":"Bearer "+SUPABASE_ANON}});
        var j=r.ok?await r.json():[];
        if(alive)setDoc(Array.isArray(j)&&j[0]?j[0]:null);
      }catch(e){if(alive)setDoc(null);}
    })();
    return function(){alive=false;};
  },[kind]);
  var css="body{margin:0}.lg-wrap{min-height:100vh;background:#f3f6fa;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#12263f}.lg-bar{background:#fff;border-bottom:1px solid #e3e8ef;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.lg-card{max-width:860px;margin:24px auto;background:#fff;border-radius:16px;border:1px solid #e3e8ef;padding:32px 36px;line-height:1.65;font-size:15px}.lg-card h1{font-size:26px;margin:0 0 4px}.lg-card h2{font-size:18px;margin:28px 0 8px;color:#185FA5}.lg-card h3{font-size:16px;margin:20px 0 6px}.lg-card ul{padding-left:22px}.lg-meta{color:#6b7684;font-size:13px;margin-bottom:18px}.lg-btn{padding:8px 14px;border-radius:10px;border:1px solid #d9e0ea;background:#fff;cursor:pointer;font-size:13.5px;color:#12263f;text-decoration:none;font-family:inherit}.lg-foot{max-width:860px;margin:0 auto 28px;padding:0 20px;text-align:center;font-size:12.5px}.lg-foot a{color:#6b7684;margin:0 8px}@media(max-width:640px){.lg-card{margin:12px;padding:20px 18px;font-size:14.5px}}@media print{.lg-bar,.lg-foot{display:none!important}.lg-wrap{background:#fff}.lg-card{border:none;margin:0;padding:0;max-width:none}}";
  return React.createElement("div",{className:"lg-wrap"},
    React.createElement("style",null,css),
    React.createElement("div",{className:"lg-bar"},
      React.createElement("a",{href:"/",style:{display:"flex",alignItems:"center",gap:10,textDecoration:"none"}},React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{height:44}})),
      React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},
        React.createElement("button",{className:"lg-btn",onClick:function(){window.print();}},"🖨 Imprimer / Enregistrer en PDF"),
        React.createElement("a",{className:"lg-btn",href:"/"},"← Retour à SID"))),
    React.createElement("div",{className:"lg-card"},
      doc===undefined?React.createElement("div",{style:{color:"#6b7684"}},"Chargement…"):
      doc===null?React.createElement("div",null,React.createElement("h1",null,LEGAL_LABELS[kind]),React.createElement("p",{style:{color:"#6b7684"}},"Ce document est en cours de préparation et sera bientôt disponible."))
      :React.createElement("div",null,
        React.createElement("h1",null,doc.title||LEGAL_LABELS[kind]),
        React.createElement("div",{className:"lg-meta"},"Version "+doc.version+" — en vigueur depuis le "+fmtD2(doc.effective_at)),
        React.createElement("div",{dangerouslySetInnerHTML:{__html:sanitizeLegalHtml(doc.content_html)}}))),
    React.createElement("div",{className:"lg-foot"},["mentions","cgu","confidentialite"].map(function(k){return React.createElement("a",{key:k,href:LEGAL_PATHS[k]},LEGAL_LABELS[k]);})));
}
async function rpcCall(name,body){
  var r=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{method:"POST",headers:HEADERS,body:JSON.stringify(body||{})});
  var t=await r.text(),j=null;try{j=t?JSON.parse(t):null;}catch(e){}
  if(!r.ok){var err=new Error((j&&(j.message||j.error))||t||"Erreur");err.status=r.status;err.code=j&&j.code;throw err;}
  return j;
}
function TermsGate(props){
  var doc=props.doc;
  var [ok,setOk]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState("");
  async function go(){
    if(!ok||busy)return;setBusy(true);setErr("");
    try{await rpcCall("accept_legal",{p_document_id:doc.id});props.onAccepted();}
    catch(e){setErr(e.message||"Enregistrement impossible. Réessayez.");setBusy(false);}
  }
  return React.createElement("div",{style:{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:DOFE_BG,padding:20,boxSizing:"border-box"}},
    React.createElement("style",null,DOFE_CSS),
    React.createElement("div",{className:"dofe-in",style:{width:"100%",maxWidth:520}},
      React.createElement("div",{style:{background:"#fff",borderRadius:18,padding:"26px 28px 22px",boxShadow:"0 20px 60px rgba(0,0,0,.35)"}},
        React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{display:"block",width:200,maxWidth:"70%",margin:"0 auto 14px"}}),
        React.createElement("div",{style:{textAlign:"center",fontWeight:700,fontSize:19,color:"#12263f",marginBottom:6}},"Bienvenue sur SID"),
        React.createElement("div",{style:{textAlign:"center",fontSize:13.5,color:"#5b6573",marginBottom:16,lineHeight:1.5}},"Avant d'accéder à la plateforme, merci de prendre connaissance des documents suivants."),
        doc.change_summary&&React.createElement("div",{style:{background:"#FFF7E0",border:"1px solid #F3DFA2",borderRadius:10,padding:"10px 12px",fontSize:12.5,color:"#6b5200",marginBottom:14,lineHeight:1.5}},React.createElement("b",null,"Ce qui change : "),doc.change_summary),
        React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:8,marginBottom:16}},
          [["cgu","Conditions générales d'utilisation (version "+doc.version+")"],["confidentialite","Politique de confidentialité"],["mentions","Mentions légales"]].map(function(it){return React.createElement("a",{key:it[0],href:LEGAL_PATHS[it[0]],target:"_blank",rel:"noopener noreferrer",style:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 14px",border:"1px solid #e3e8ef",borderRadius:10,color:"#185FA5",textDecoration:"none",fontSize:13.5,fontWeight:500}},React.createElement("span",null,"📄 "+it[1]),React.createElement("span",{style:{fontSize:12}},"Lire ↗"));})),
        React.createElement("label",{style:{display:"flex",gap:10,alignItems:"flex-start",cursor:"pointer",fontSize:13.5,color:"#12263f",lineHeight:1.45,marginBottom:14}},
          React.createElement("input",{type:"checkbox",checked:ok,onChange:function(e){setOk(e.target.checked);},style:{width:18,height:18,marginTop:1,flexShrink:0}}),
          "J'ai pris connaissance des conditions générales d'utilisation de SID et je les accepte."),
        err&&React.createElement("div",{style:{color:"#A32D2D",background:"#FDECEC",borderRadius:8,padding:"8px 12px",fontSize:12.5,marginBottom:12}},err),
        React.createElement("button",{onClick:go,disabled:!ok||busy,style:{width:"100%",padding:"12px 0",borderRadius:10,border:"none",background:ok?"linear-gradient(135deg,#185FA5,#0d2c4d)":"#c9d2de",color:"#fff",fontWeight:700,fontSize:15,cursor:ok&&!busy?"pointer":"not-allowed"}},busy?"Enregistrement…":"Accéder à SID"),
        React.createElement("div",{style:{textAlign:"center",marginTop:12}},React.createElement("button",{onClick:props.onLogout,style:{background:"none",border:"none",color:"#6b7684",fontSize:12.5,cursor:"pointer",textDecoration:"underline"}},"Se déconnecter"))),
      React.createElement(LegalLinks,{top:14})));
}
function LegalAdmin(props){
  var [docs,setDocs]=useState(null),[acc,setAcc]=useState([]),[err,setErr]=useState(""),[msg,setMsg]=useState(""),[view,setView]=useState(null),[fv,setFv]=useState("");
  var blank={id:null,doc_type:"cgu",version:"",title:"",content_html:"",effective_at:"",requires_acceptance:true,change_summary:""};
  var [form,setForm]=useState(null);
  var coName={};(props.companies||[]).forEach(function(c){coName[c.id]=c.name;});
  async function load(){
    try{setErr("");setDocs(await dbSelect("legal_documents","order=doc_type.asc,effective_at.desc,created_at.desc"));setAcc(await dbSelect("legal_acceptances","order=accepted_at.desc"));}
    catch(e){setErr("Impossible de charger (le script SQL 15_documents_legaux.sql a-t-il été exécuté ?) : "+(e.message||"").slice(0,160));setDocs([]);}
  }
  useEffect(function(){load();},[]);
  function state(d,all){
    if(!d.published)return["Brouillon","#6b7684","#eef1f5"];
    if(new Date(d.effective_at)>new Date())return["Publiée — à venir","#8A5A00","#FFF3D6"];
    var cur=all.filter(function(x){return x.doc_type===d.doc_type&&x.published&&new Date(x.effective_at)<=new Date();}).sort(function(a,b){return new Date(b.effective_at)-new Date(a.effective_at);})[0];
    return cur&&cur.id===d.id?["En vigueur","#1E6B35","#E3F6E8"]:["Ancienne version","#6b7684","#eef1f5"];
  }
  function toLocal(s){try{var d=new Date(s);var p=function(n){return String(n).padStart(2,"0");};return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());}catch(e){return "";}}
  async function saveDraft(){
    if(!form.version.trim()||!form.title.trim()||!form.content_html.trim()||!form.effective_at){setMsg("Renseignez version, titre, contenu et date d'entrée en vigueur.");return;}
    var row={doc_type:form.doc_type,version:form.version.trim(),title:form.title.trim(),content_html:sanitizeLegalHtml(form.content_html),effective_at:new Date(form.effective_at).toISOString(),requires_acceptance:form.doc_type==="cgu"?!!form.requires_acceptance:false,change_summary:form.change_summary.trim()||null,published:false};
    try{if(form.id)await dbUpdate("legal_documents","id=eq."+form.id,row);else await dbInsertOne("legal_documents",row);setForm(null);setMsg("✓ Brouillon enregistré.");await load();}
    catch(e){setMsg("Erreur : "+(e.message||"").slice(0,200));}
  }
  async function publish(d){
    if(!window.confirm("Publier « "+d.title+" » version "+d.version+" ?\n\nUne version publiée ne peut plus être modifiée ni supprimée."+(d.doc_type==="cgu"&&d.requires_acceptance?"\n\nÀ sa date d'entrée en vigueur, tous les utilisateurs devront accepter ces CGU à leur prochaine connexion.":"")))return;
    try{await dbUpdate("legal_documents","id=eq."+d.id,{published:true});setMsg("✓ Version publiée.");await load();}catch(e){setMsg("Erreur : "+(e.message||"").slice(0,200));}
  }
  async function delDraft(d){if(!window.confirm("Supprimer ce brouillon ?"))return;try{await dbDelete("legal_documents","id=eq."+d.id);await load();}catch(e){setMsg("Erreur : "+(e.message||"").slice(0,200));}}
  function exportCsv(){
    var rows=acc.filter(function(a){return!fv||a.document_id===fv;});
    var q=function(v){return '"'+String(v==null?"":v).replace(/"/g,'""')+'"';};
    var lines=[["Date et heure (serveur)","Entreprise (id)","Entreprise","Rôle","Commercial (id)","Utilisateur (id)","Document","Version","Document (id)"].map(q).join(";")].concat(rows.map(function(a){return[a.accepted_at,a.company_id,coName[a.company_id]||"",a.app_role,a.commercial_id,a.user_id,LEGAL_LABELS[a.doc_type]||a.doc_type,a.doc_version,a.document_id].map(q).join(";");}));
    var blob=new Blob(["﻿"+lines.join("\n")],{type:"text/csv;charset=utf-8"}),u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download="preuves-acceptation-"+new Date().toISOString().slice(0,10)+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},2000);
  }
  var card={background:"#fff",borderRadius:16,border:"1px solid #eef1f6",boxShadow:"0 2px 12px rgba(20,40,80,.06)",padding:18,marginBottom:16};
  var inpS={padding:"9px 11px",borderRadius:9,border:"1px solid #d9e0ea",fontSize:14,width:"100%",boxSizing:"border-box",fontFamily:"inherit"};
  var btn=function(p){return{padding:"7px 13px",borderRadius:9,border:p?"none":"1px solid #d9e0ea",background:p?"#185FA5":"#fff",color:p?"#fff":"#4a5565",fontSize:13,cursor:"pointer",fontWeight:500};};
  var all=docs||[];
  return React.createElement("div",null,
    err&&React.createElement("div",{style:{background:"#FDECEC",color:"#A32D2D",borderRadius:10,padding:"10px 14px",marginBottom:12,fontSize:13}},err),
    msg&&React.createElement("div",{style:{background:"#EAF1FA",color:"#185FA5",borderRadius:10,padding:"10px 14px",marginBottom:12,fontSize:13}},msg),
    React.createElement("div",{style:card},
      React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10,marginBottom:12}},
        React.createElement("div",{style:{fontWeight:700,fontSize:16}},"⚖️ Versions des documents"),
        React.createElement("button",{onClick:function(){setForm(Object.assign({},blank));setMsg("");},style:btn(true)},"+ Préparer une nouvelle version")),
      docs===null?React.createElement("div",{style:{color:"#6b7684"}},"Chargement…"):
      React.createElement("div",{style:{overflowX:"auto"}},React.createElement("table",{style:{width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:640}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"#f6f8fb",color:"#6b7684",fontSize:11,textTransform:"uppercase"}},["Document","Version","État","Entrée en vigueur","Acceptation","Actions"].map(function(h){return React.createElement("th",{key:h,style:{padding:"9px 10px",textAlign:"left",fontWeight:600}},h);}))),
        React.createElement("tbody",null,all.map(function(d){var st=state(d,all),n=acc.filter(function(a){return a.document_id===d.id;}).length;return React.createElement("tr",{key:d.id,style:{borderTop:"1px solid #eef1f6"}},
          React.createElement("td",{style:{padding:"10px"}},LEGAL_LABELS[d.doc_type]||d.doc_type),
          React.createElement("td",{style:{padding:"10px",fontWeight:600}},d.version),
          React.createElement("td",{style:{padding:"10px"}},React.createElement("span",{style:{fontSize:11.5,padding:"2px 9px",borderRadius:999,background:st[2],color:st[1],fontWeight:600}},st[0])),
          React.createElement("td",{style:{padding:"10px",whiteSpace:"nowrap"}},fmtDT2(d.effective_at)),
          React.createElement("td",{style:{padding:"10px"}},d.requires_acceptance?"Obligatoire ("+n+" acceptation"+(n>1?"s":"")+")":"—"),
          React.createElement("td",{style:{padding:"10px"}},React.createElement("div",{style:{display:"flex",gap:6,flexWrap:"wrap"}},
            React.createElement("button",{onClick:function(){setView(d);},style:btn(false)},"Voir"),
            !d.published&&React.createElement("button",{onClick:function(){setForm({id:d.id,doc_type:d.doc_type,version:d.version,title:d.title,content_html:d.content_html,effective_at:toLocal(d.effective_at),requires_acceptance:d.requires_acceptance,change_summary:d.change_summary||""});setMsg("");},style:btn(false)},"Modifier"),
            !d.published&&React.createElement("button",{onClick:function(){publish(d);},style:btn(true)},"Publier"),
            !d.published&&React.createElement("button",{onClick:function(){delDraft(d);},style:Object.assign({},btn(false),{color:"#A32D2D",borderColor:"#F7C1C1"})},"🗑"),
            d.published&&React.createElement("button",{onClick:function(){setForm({id:null,doc_type:d.doc_type,version:"",title:d.title,content_html:d.content_html,effective_at:"",requires_acceptance:d.requires_acceptance,change_summary:""});setMsg("");},style:btn(false)},"Nouvelle version")))); }))))),
    form&&React.createElement("div",{style:card},
      React.createElement("div",{style:{fontWeight:700,fontSize:16,marginBottom:12}},form.id?"Modifier le brouillon":"Préparer une nouvelle version"),
      React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:10,marginBottom:10}},
        React.createElement("div",null,React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Document"),React.createElement("select",{value:form.doc_type,disabled:!!form.id,onChange:function(e){setForm(Object.assign({},form,{doc_type:e.target.value}));},style:inpS},["mentions","cgu","confidentialite"].map(function(k){return React.createElement("option",{key:k,value:k},LEGAL_LABELS[k]);}))),
        React.createElement("div",null,React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Numéro de version (ex : 1.1)"),React.createElement("input",{value:form.version,onChange:function(e){setForm(Object.assign({},form,{version:e.target.value}));},style:inpS})),
        React.createElement("div",null,React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Date d'entrée en vigueur"),React.createElement("input",{type:"datetime-local",value:form.effective_at,onChange:function(e){setForm(Object.assign({},form,{effective_at:e.target.value}));},style:inpS}))),
      React.createElement("div",{style:{marginBottom:10}},React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Titre"),React.createElement("input",{value:form.title,onChange:function(e){setForm(Object.assign({},form,{title:e.target.value}));},style:inpS})),
      React.createElement("div",{style:{marginBottom:10}},React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Contenu (HTML simple : <h2>, <p>, <ul><li>, <strong>, <a>)"),React.createElement("textarea",{value:form.content_html,onChange:function(e){setForm(Object.assign({},form,{content_html:e.target.value}));},rows:14,style:Object.assign({},inpS,{fontFamily:"ui-monospace,Menlo,monospace",fontSize:12.5})})),
      form.doc_type==="cgu"&&React.createElement("div",{style:{marginBottom:10}},
        React.createElement("label",{style:{display:"flex",gap:8,alignItems:"center",fontSize:13.5,marginBottom:8,cursor:"pointer"}},React.createElement("input",{type:"checkbox",checked:!!form.requires_acceptance,onChange:function(e){setForm(Object.assign({},form,{requires_acceptance:e.target.checked}));}}),"Demander une nouvelle acceptation à tous les utilisateurs (à leur prochaine connexion)"),
        React.createElement("div",{style:{fontSize:12,color:"#6b7684",marginBottom:3}},"Résumé des modifications significatives (affiché aux utilisateurs)"),React.createElement("textarea",{value:form.change_summary,onChange:function(e){setForm(Object.assign({},form,{change_summary:e.target.value}));},rows:3,style:inpS})),
      React.createElement("div",{style:{display:"flex",gap:8}},React.createElement("button",{onClick:saveDraft,style:btn(true)},"Enregistrer le brouillon"),React.createElement("button",{onClick:function(){setForm(null);},style:btn(false)},"Annuler"))),
    React.createElement("div",{style:card},
      React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10,marginBottom:12}},
        React.createElement("div",{style:{fontWeight:700,fontSize:16}},"🧾 Historique des acceptations ("+acc.filter(function(a){return!fv||a.document_id===fv;}).length+")"),
        React.createElement("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},
          React.createElement("select",{value:fv,onChange:function(e){setFv(e.target.value);},style:Object.assign({},inpS,{width:"auto"})},React.createElement("option",{value:""},"Toutes les versions"),all.filter(function(d){return d.doc_type==="cgu";}).map(function(d){return React.createElement("option",{key:d.id,value:d.id},"CGU v"+d.version);})),
          React.createElement("button",{onClick:exportCsv,style:btn(false)},"⬇ Exporter les preuves (CSV)"))),
      React.createElement("div",{style:{overflowX:"auto",maxHeight:420,overflowY:"auto"}},React.createElement("table",{style:{width:"100%",borderCollapse:"collapse",fontSize:12.5,minWidth:640}},
        React.createElement("thead",null,React.createElement("tr",{style:{background:"#f6f8fb",color:"#6b7684",fontSize:11,textTransform:"uppercase",position:"sticky",top:0}},["Date et heure","Entreprise","Rôle","Utilisateur","Version"].map(function(h){return React.createElement("th",{key:h,style:{padding:"8px 10px",textAlign:"left",fontWeight:600}},h);}))),
        React.createElement("tbody",null,acc.filter(function(a){return!fv||a.document_id===fv;}).slice(0,500).map(function(a){return React.createElement("tr",{key:a.id,style:{borderTop:"1px solid #eef1f6"}},
          React.createElement("td",{style:{padding:"8px 10px",whiteSpace:"nowrap"}},fmtDT2(a.accepted_at)),
          React.createElement("td",{style:{padding:"8px 10px"}},coName[a.company_id]||a.company_id||"—"),
          React.createElement("td",{style:{padding:"8px 10px"}},a.app_role||"—"),
          React.createElement("td",{style:{padding:"8px 10px",fontFamily:"ui-monospace,Menlo,monospace",fontSize:11.5}},(a.commercial_id||String(a.user_id).slice(0,8))),
          React.createElement("td",{style:{padding:"8px 10px"}},"CGU v"+a.doc_version));}),
          acc.length===0&&React.createElement("tr",null,React.createElement("td",{colSpan:5,style:{padding:20,textAlign:"center",color:"#6b7684"}},"Aucune acceptation enregistrée pour le moment.")))))),
    view&&React.createElement("div",{onClick:function(){setView(null);},style:{position:"fixed",inset:0,background:"rgba(10,25,45,.55)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:16}},
      React.createElement("div",{onClick:function(e){e.stopPropagation();},style:{background:"#fff",borderRadius:16,maxWidth:820,width:"100%",maxHeight:"88vh",overflowY:"auto",padding:"22px 26px",lineHeight:1.6,fontSize:14.5}},
        React.createElement("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}},React.createElement("b",null,view.title+" — v"+view.version),React.createElement("button",{onClick:function(){setView(null);},style:btn(false)},"Fermer")),
        React.createElement("div",{dangerouslySetInnerHTML:{__html:sanitizeLegalHtml(view.content_html)}}))));
}

export default function App(){
  var [session,setSession]=useState(function(){try{var s=sessionStorage.getItem("leads_session");return s&&AUTH.access?JSON.parse(s):null;}catch(e){return null;}});
  var [leads,setLeads]=useState([]);
  var [companies,setCompanies]=useState(INIT_COMPANIES);
  var [mh76Commerciaux,setMh76Commerciaux]=useState([]);
  var [mh30Commerciaux,setMh30Commerciaux]=useState([]);
  var [mh83Commerciaux,setMh83Commerciaux]=useState([]);
  var [atm52Commerciaux,setAtm52Commerciaux]=useState([]);
  var [loading,setLoading]=useState(true);
  var [dbError,setDbError]=useState(null);
  var [terms,setTerms]=useState({status:"idle"});
  function handleLogin(s){setSession(s);try{sessionStorage.setItem("leads_session",JSON.stringify(s));}catch(e){}}
  function handleLogout(){setAuth(null);setSession(null);setLeads([]);try{sessionStorage.removeItem("leads_session");}catch(e){}}
  useEffect(function(){
    if(!session)return;
    var iv=setInterval(async function(){if(AUTH.exp&&Date.now()>AUTH.exp-120000){var ok=await refreshAuth();if(!ok)handleLogout();}},60000);
    return function(){clearInterval(iv);};
  },[session]);
  useEffect(function(){
    var alive=true;
    if(!session){setTerms({status:"idle"});return;}
    if(session.role==="admin"){setTerms({status:"ok"});return;}
    setTerms({status:"checking"});
    (async function(){
      try{
        if(AUTH.exp&&Date.now()>AUTH.exp-60000)await refreshAuth();
        var p=await rpcCall("legal_pending",{});
        if(alive)setTerms(p&&p.id?{status:"pending",doc:p}:{status:"ok"});
      }catch(e){if(alive)setTerms({status:"ok"});}   /* fonctions non installées / réseau : on ne bloque pas l'accès (l'exigence stricte est côté base, script 16) */
    })();
    return function(){alive=false;};
  },[session&&session.role+"|"+(session.companyId||session.commercialId||"")]);
  useEffect(function(){
    async function load(){
      setLoading(true);
      try{
        var rows=await dbSelect("leads","order=created_at.desc");
        if(Array.isArray(rows))setLeads(rows.map(function(r){return Object.assign(rowToLead(r),{assignedTo:r.assigned_to||null});}));
        var cos=await dbSelect("companies");
        if(Array.isArray(cos)&&cos.length>0){setCompanies(cos.map(rowToCompany));}
        else{await dbUpsert("companies",INIT_COMPANIES.map(companyToRow));setCompanies(INIT_COMPANIES);}
        var comms=await dbSelect("mh76_commerciaux","order=created_at.asc");if(Array.isArray(comms))setMh76Commerciaux(comms);
        var comms30=await dbSelect("mh30_commerciaux","order=created_at.asc");if(Array.isArray(comms30))setMh30Commerciaux(comms30);
        var comms83=await dbSelect("mh83_commerciaux","order=created_at.asc");if(Array.isArray(comms83))setMh83Commerciaux(comms83);
        var comms52=await dbSelect("atm52_commerciaux","order=created_at.asc");if(Array.isArray(comms52))setAtm52Commerciaux(comms52);
      }catch(e){setDbError(e&&e.message?e.message:"Erreur réseau");}
      setLoading(false);
    }
    if(!session){setLoading(false);return;}
    (async function(){if(AUTH.exp&&Date.now()>AUTH.exp-60000){var ok=await refreshAuth();if(!ok){handleLogout();setLoading(false);return;}}load();})();
  },[session&&session.role+"|"+(session.companyId||session.commercialId||"")]);
  var legalKind=LEGAL_ROUTES[String(window.location.pathname||"").replace(/\/+$/,"").toLowerCase()];
  if(legalKind)return React.createElement(LegalPage,{kind:legalKind});
  if(loading)return React.createElement("div",{style:{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:DOFE_BG,flexDirection:"column",gap:22,padding:20,boxSizing:"border-box"}},
    React.createElement("style",null,DOFE_CSS),
    React.createElement("div",{style:{background:"#fff",borderRadius:18,padding:"22px 28px",boxShadow:"0 20px 60px rgba(0,0,0,.35)",animation:"dofePulse 2s ease-in-out infinite"}},React.createElement("img",{src:LOGO_SRC,alt:"SID",style:{display:"block",width:240,maxWidth:"65vw"}})),
    React.createElement("div",{style:{width:180,height:4,borderRadius:4,background:"rgba(255,255,255,.25)",overflow:"hidden"}},React.createElement("div",{style:{width:"40%",height:"100%",borderRadius:4,background:"#fff",animation:"dofeBar 1.2s ease-in-out infinite"}})),
    React.createElement("div",{style:{color:"#fff",fontWeight:500,fontSize:14}},"Connexion à votre espace…"));
  if(dbError)return React.createElement("div",{style:{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"var(--color-background-tertiary)",flexDirection:"column",gap:12,padding:24}},React.createElement("div",{style:{fontSize:28}},"⚠️"),React.createElement("div",{style:{fontWeight:500,color:"#A32D2D"}},"Erreur de connexion Supabase"),React.createElement("div",{style:{fontSize:12,color:"var(--color-text-secondary)"}},dbError));
  if(!session)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});
  if(terms.status==="checking")return React.createElement("div",{style:{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:DOFE_BG,color:"#fff",fontSize:14}},React.createElement("style",null,DOFE_CSS),"Connexion à votre espace…");
  if(terms.status==="pending")return React.createElement(TermsGate,{doc:terms.doc,onAccepted:function(){setTerms({status:"ok"});},onLogout:handleLogout});
  if(session.role==="admin")return React.createElement(AdminView,{leads:leads,setLeads:setLeads,companies:companies,setCompanies:setCompanies,onLogout:handleLogout});
  if(session.role==="mh76admin")return React.createElement(MH76AdminView,{leads:leads,setLeads:setLeads,companies:companies,onLogout:handleLogout});
  if(session.role==="mh30admin")return React.createElement(MH30AdminView,{leads:leads,setLeads:setLeads,companies:companies,onLogout:handleLogout});
  if(session.role==="mh83admin")return React.createElement(MH83AdminView,{leads:leads,setLeads:setLeads,companies:companies,onLogout:handleLogout});
  if(session.role==="atm52admin")return React.createElement(ATM52AdminView,{leads:leads,setLeads:setLeads,companies:companies,onLogout:handleLogout});
  if(session.role==="mh76commercial"){var comm=mh76Commerciaux.find(function(c){return c.id===session.commercialId;});if(!comm)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});return React.createElement(MH76CommercialView,{commercial:comm,leads:leads,setLeads:setLeads,onLogout:handleLogout});}
  if(session.role==="mh30commercial"){var comm30=mh30Commerciaux.find(function(c){return c.id===session.commercialId;});if(!comm30)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});return React.createElement(MH30CommercialView,{commercial:comm30,leads:leads,setLeads:setLeads,onLogout:handleLogout});}
  if(session.role==="mh83commercial"){var comm83=mh83Commerciaux.find(function(c){return c.id===session.commercialId;});if(!comm83)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});return React.createElement(MH83CommercialView,{commercial:comm83,leads:leads,setLeads:setLeads,onLogout:handleLogout});}
  if(session.role==="atm52commercial"){var comm52=atm52Commerciaux.find(function(c){return c.id===session.commercialId;});if(!comm52)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});return React.createElement(ATM52CommercialView,{commercial:comm52,leads:leads,setLeads:setLeads,onLogout:handleLogout});}
  var company=companies.find(function(c){return c.id===session.companyId;});
  if(!company)return React.createElement(LoginScreen,{onLogin:handleLogin,companies:companies,mh76Commerciaux:mh76Commerciaux,mh30Commerciaux:mh30Commerciaux,mh83Commerciaux:mh83Commerciaux,atm52Commerciaux:atm52Commerciaux});
  return React.createElement(CompanyView,{company:company,leads:leads,setLeads:setLeads,companies:companies,onLogout:handleLogout});
}
