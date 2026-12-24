(function(){
"use strict";
const $=id=>document.getElementById(id),
KEY="resultora_v2_records";

let records=[],current=null,logoData="",
logoVersion=0,scanVersion=0,scanImage=null,
pdfDoc=null,busy=false;

try{
records=JSON.parse(localStorage.getItem(KEY)||"[]");
if(!Array.isArray(records))records=[];
}catch(e){records=[]}

function el(tag,text,parent,cls){
const n=document.createElement(tag);
if(text!==null&&text!==undefined)n.textContent=text;
if(cls)n.className=cls;
if(parent)parent.appendChild(n);
return n;
}

function status(s){$("status").textContent=s}

function invalidate(){
current=null;
$("previewPanel").hidden=true;
$("report").replaceChildren();
status("");
}

function persist(){
try{
localStorage.setItem(KEY,JSON.stringify(records));
return true;
}catch(e){
alert("Browser storage full or unavailable.");
return false;
}
}

const exams={
"Unit Tests":["1st Unit Test","2nd Unit Test",
"3rd Unit Test","4th Unit Test"],
"School Exams":["Monthly Test","Quiz",
"Mid-Term Exam","Half-Yearly Exam",
"Annual Exam","Final Exam"],
"University Exams":Array.from(
{length:10},(_,i)=>"Semester "+(i+1)),
"Assessments":["Internal Assessment",
"External Assessment","Practical Exam",
"Assignment","Project","Viva",
"Preliminary Exam","Re-Exam"]
};

for(const [name,items] of Object.entries(exams)){
const g=el("optgroup",null,$("exam"));
g.label=name;
items.forEach(s=>el("option",s,g));
}

function setExam(v){
const s=$("exam");
if(v&&!Array.from(s.options).some(o=>o.value===v))
el("option",v,s);
s.value=v||"";
}

function addSubject(name="",marks="",max=100){
const row=el("div",null,$("subjects"),"subject-row");

row.innerHTML=`
<input class="subName" aria-label="Subject"
placeholder="Subject">
<input class="subMarks" aria-label="Marks"
type="number" min="0" step="any"
placeholder="Marks">
<input class="subMax" aria-label="Maximum marks"
type="number" min="0.01" step="any"
placeholder="Max">
<button type="button" class="danger remove"
aria-label="Remove subject">×</button>`;

row.querySelector(".subName").value=name;
row.querySelector(".subMarks").value=marks;
row.querySelector(".subMax").value=max;

row.querySelector(".remove").onclick=()=>{
row.remove();
invalidate();
};
invalidate();
}

$("add").onclick=()=>addSubject();

function grade(p){
return p>=90?"A+":p>=80?"A":p>=70?"B+":
p>=60?"B":p>=50?"C":p>=40?"D":"F";
}

function calculate(a){
const total=a.reduce((s,r)=>s+Number(r.marks),0);
const max=a.reduce((s,r)=>s+Number(r.max),0);
return {total,max,percent:max?total/max*100:0};
}

function readForm(){
const r={};

for(const id of [
"college","student","roll","course","year","exam"
]){
r[id]=$(id).value.trim();
}

r.logo=logoData;
r.color=$("color").value;
r.subjects=[];

if(!r.college||!r.student||!r.roll||!r.exam)
throw Error("Complete institution, student, roll and exam.");

for(const row of $("subjects").children){
const name=row.querySelector(".subName").value.trim();
const m=row.querySelector(".subMarks").value;
const x=row.querySelector(".subMax").value;
const marks=Number(m),max=Number(x);

if(!name||m===""||x===""||
!Number.isFinite(marks)||!Number.isFinite(max)||
marks<0||max<=0||marks>max)
throw Error("Check subject names and marks.");

r.subjects.push({name,marks,max});
}

if(!r.subjects.length)
throw Error("Add at least one subject.");

return r;
}

function renderReport(r){
$("report").replaceChildren();
const sheet=el("div",null,$("report"),"marksheet");

if(/^#[0-9a-f]{6}$/i.test(r.color||""))
sheet.style.setProperty("--sheetcolor",r.color);

const head=el("div",null,sheet,"sheet-header");

if(r.logo&&/^data:image\/(png|jpeg|webp);base64,/i.test(r.logo)){
const img=el("img",null,head,"logo");
img.src=r.logo;
img.alt="Institution logo";
}

el("h2",r.college,head);
el("strong","STUDENT MARKSHEET",head);

const d=el("div",null,sheet,"details");

for(const [label,key] of [
["Student","student"],["Roll","roll"],
["Exam","exam"],["Course","course"],["Year","year"]
]){
if(r[key])el("div",label+": "+r[key],d);
}

const t=el("table",null,sheet);
const h=el("tr",null,el("thead",null,t));

["No.","Subject","Marks"].forEach(v=>el("th",v,h));

const b=el("tbody",null,t);

r.subjects.forEach((s,i)=>{
const tr=el("tr",null,b);
el("td",i+1,tr);
el("td",s.name,tr);
el("td",s.marks+"/"+s.max,tr);
});

const c=calculate(r.subjects);
const sum=el("div",null,sheet,"summary");

el("h3","Total: "+Number(c.total.toFixed(2))+
"/"+Number(c.max.toFixed(2)),sum);

el("h2","Percentage: "+c.percent.toFixed(2)+"%",sum);
el("p","Grade: "+grade(c.percent),sum);

const bar=el("div",null,sum,"bar");
const fill=el("div",null,bar,"fill");
fill.style.width=c.percent+"%";

const sig=el("div",null,sheet,"signature");
el("span","Exam Controller",sig);
el("span","Principal",sig);

$("previewPanel").hidden=false;
}

$("generate").onclick=()=>{
try{
current=readForm();
renderReport(current);
status("Report generated.");
$("previewPanel").scrollIntoView({behavior:"smooth"});
}catch(e){status(e.message)}
};

$("pdf").onclick=()=>{
const s=$("report").querySelector(".marksheet");
if(s){
$("printArea").replaceChildren(s.cloneNode(true));
window.print();
}
};

function same(a,b){
return ["college","roll","exam","year","course"]
.every(k=>(a[k]||"")===(b[k]||""));
}

$("save").onclick=()=>{
if(!current)return;

const copy=JSON.parse(JSON.stringify(current));
const i=records.findIndex(r=>same(r,copy));
const old=records.slice();

if(i>=0){
if(!confirm("Update existing record?"))return;
records[i]=copy;
}else records.push(copy);

if(!persist()){records=old;return}

status("Student record saved.");
renderRecords();
alert("Student record saved.");
};

function renderRecords(){
const q=$("search").value.toLowerCase().trim();
const list=$("records");
list.replaceChildren();

const matches=records.map((r,i)=>({r,i}))
.filter(({r})=>(r.student+" "+r.roll)
.toLowerCase().includes(q));

if(!matches.length){
el("p","No matching records.",list);
return;
}

for(const {r,i} of matches){
const item=el("div",null,list,"record");
el("strong",r.student,item);
el("p","Roll: "+r.roll+" | "+r.exam,item);
el("p",calculate(r.subjects).percent.toFixed(2)+"%",item);

const a=el("div",null,item,"actions");
const view=el("button","View",a,"secondary");

view.onclick=()=>{
current=r;
renderReport(r);
$("previewPanel").scrollIntoView({behavior:"smooth"});
};

const del=el("button","Delete",a,"danger");
del.onclick=()=>{
if(!confirm("Delete this record?"))return;
const old=records.slice();
records.splice(i,1);
if(!persist())records=old;
renderRecords();
};
}
}

$("showRecords").onclick=()=>{
$("recordsPanel").hidden=!$("recordsPanel").hidden;
renderRecords();
};

$("search").oninput=renderRecords;

function csvCell(v){
let s=String(v);
if(/^\s*[=+\-@]/.test(s))s="'"+s;
return '"'+s.replace(/"/g,'""')+'"';
}

$("export").onclick=()=>{
if(!records.length){
alert("No records to export.");
return;
}

const rows=[[
"Institution","Student","Roll","Course","Year",
"Exam","Subject","Marks","Maximum",
"Total","Percentage","Grade"
]];

for(const r of records){
const c=calculate(r.subjects);
for(const s of r.subjects){
rows.push([
r.college,r.student,r.roll,r.course,r.year,
r.exam,s.name,s.marks,s.max,c.total,
c.percent.toFixed(2),grade(c.percent)
]);
}
}

const blob=new Blob([
"\ufeff"+rows.map(row=>row.map(csvCell).join(","))
.join("\r\n")
],{type:"text/csv;charset=utf-8"});

const url=URL.createObjectURL(blob);
const a=el("a",null,document.body);
a.href=url;
a.download="Resultora_Records.csv";
a.click();
a.remove();
setTimeout(()=>URL.revokeObjectURL(url),1000);
};

$("bulk").onclick=()=>{
$("bulkPanel").hidden=!$("bulkPanel").hidden;
};

$("import").onclick=()=>{
const college=$("college").value.trim();
const exam=$("exam").value;

if(!college||!exam){
alert("Select institution and exam first.");
return;
}

const lines=$("bulkData").value.trim().split(/\r?\n/);
const groups=new Map();

for(let i=0;i<lines.length;i++){
const p=lines[i].split(",").map(s=>s.trim());

if(i===0&&p.join(",").toLowerCase()===
"student,roll,subject,marks,outof")continue;

const [student,roll,name,m,x]=p;
const marks=Number(m),max=Number(x);

if(p.length!==5||!student||!roll||!name||
m===""||x===""||!Number.isFinite(marks)||
!Number.isFinite(max)||marks<0||max<=0||marks>max){
alert("Invalid CSV at line "+(i+1));
return;
}

if(!groups.has(roll)){
groups.set(roll,{
college,exam,student,roll,
course:$("course").value.trim(),
year:$("year").value.trim(),
logo:logoData,color:$("color").value,
subjects:[]
});
}

const r=groups.get(roll);
if(r.student!==student){
alert("Different names for same roll.");
return;
}
r.subjects.push({name,marks,max});
}

if(!groups.size){alert("No student data.");return}

if(!confirm("Import "+groups.size+" records?"))return;

const old=records.slice();

for(const r of groups.values()){
const i=records.findIndex(s=>same(s,r));
if(i>=0)records[i]=r;
else records.push(r);
}

if(!persist()){records=old;return}

$("bulkData").value="";
$("recordsPanel").hidden=false;
renderRecords();
alert("Imported "+groups.size+" records.");
};

$("logo").onchange=()=>{
const f=$("logo").files[0],v=++logoVersion;
logoData="";
$("logoPreview").hidden=true;
invalidate();

if(!f)return;

if(!["image/png","image/jpeg","image/webp"]
.includes(f.type)||f.size>500000){
alert("Choose a PNG, JPEG or WebP logo below 500 KB.");
$("logo").value="";
return;
}

const reader=new FileReader();
reader.onload=()=>{
if(v!==logoVersion)return;
logoData=reader.result;
$("logoPreview").src=logoData;
$("logoPreview").hidden=false;
invalidate();
};
reader.onerror=()=>alert("Logo could not be read.");
reader.readAsDataURL(f);
};

$("darkBtn").onclick=()=>{
document.body.classList.toggle("dark");
$("darkBtn").textContent=
document.body.classList.contains("dark")?"☀️":"🌙";
};

$("reset").onclick=()=>{
if(!confirm("Clear student details and subjects?"))return;
["student","roll","exam"].forEach(id=>$(id).value="");
$("subjects").replaceChildren();
addSubject();
status("Ready for next student.");
};

document.querySelectorAll(".panel input,.panel select")
.forEach(n=>{
if(!["search","scan","page"].includes(n.id))
n.addEventListener("input",invalidate);
});

$("subjects").addEventListener("input",invalidate);

const CDN="https://cdn.jsdelivr.net/npm/";

function loadScript(url,global){
return new Promise((resolve,reject)=>{
if(window[global])return resolve(window[global]);

const s=document.createElement("script");
s.src=url;

s.onload=()=>window[global]?
resolve(window[global]):reject(Error("Library unavailable"));

s.onerror=()=>reject(Error("Check internet connection."));
document.head.appendChild(s);
});
}

async function pdfLibrary(){
const lib=await loadScript(
CDN+"pdfjs-dist@3.11.174/build/pdf.min.js","pdfjsLib"
);

lib.GlobalWorkerOptions.workerSrc=
CDN+"pdfjs-dist@3.11.174/build/pdf.worker.min.js";

return lib;
}

function imageFrom(src){
return new Promise((resolve,reject)=>{
const im=new Image();
im.onload=()=>resolve(im);
im.onerror=()=>reject(Error("Image could not be opened."));
im.src=src;
});
}

function fileData(f){
return new Promise((resolve,reject)=>{
const r=new FileReader();
r.onload=()=>resolve(r.result);
r.onerror=()=>reject(Error("File could not be read."));
r.readAsDataURL(f);
});
}

async function showPage(v){
if(!pdfDoc)return;

const p=await pdfDoc.getPage(Number($("page").value));
if(v!==scanVersion)return;

const base=p.getViewport({scale:1});
const scale=Math.min(2,2200/Math.max(base.width,base.height));
const vp=p.getViewport({scale});

const c=document.createElement("canvas");
c.width=Math.ceil(vp.width);
c.height=Math.ceil(vp.height);

await p.render({
canvasContext:c.getContext("2d"),
viewport:vp
}).promise;

if(v!==scanVersion)return;

scanImage=c;
$("reference").src=c.toDataURL("image/png");
$("reference").hidden=false;
}

$("scan").onchange=async()=>{
const v=++scanVersion,f=$("scan").files[0];

scanImage=null;
pdfDoc=null;
$("reference").hidden=true;
$("pages").hidden=true;
$("review").hidden=true;
$("raw").value="";
$("ocrStatus").textContent="";

if(!f)return;

if(f.size>20*1024*1024){
$("ocrStatus").textContent="Choose a file under 20 MB.";
return;
}

$("ocrStatus").textContent="Opening report…";

try{
if(f.type==="application/pdf"||/\.pdf$/i.test(f.name)){
const lib=await pdfLibrary();
const doc=await lib.getDocument({
data:await f.arrayBuffer()
}).promise;

if(v!==scanVersion)return;
pdfDoc=doc;
$("page").replaceChildren();

for(let i=1;i<=doc.numPages;i++)
el("option",String(i),$("page"));

$("pages").hidden=false;
await showPage(v);
}else if(f.type.startsWith("image/")){
const src=await fileData(f);
const im=await imageFrom(src);
if(v!==scanVersion)return;
scanImage=im;
$("reference").src=src;
$("reference").hidden=false;
}else throw Error("Choose an image or PDF.");

if(v===scanVersion)
$("ocrStatus").textContent="Ready. Tap Read report.";
}catch(e){
if(v===scanVersion)
$("ocrStatus").textContent=e.message||"Could not open report.";
}
};

$("page").onchange=async()=>{
const v=++scanVersion;
scanImage=null;
$("review").hidden=true;
$("ocrStatus").textContent="Rendering page…";

try{
await showPage(v);
if(v===scanVersion)
$("ocrStatus").textContent="Ready to read this page.";
}catch(e){
$("ocrStatus").textContent="Could not render page.";
}
};

$("readScan").onclick=async()=>{
if(busy)return;

if(!scanImage){
$("ocrStatus").textContent="Upload a report first.";
return;
}

const v=scanVersion,source=scanImage;
let worker;
busy=true;
$("readScan").disabled=true;
$("review").hidden=true;

try{
$("ocrStatus").textContent="Loading OCR…";

const T=await loadScript(
CDN+"tesseract.js@5/dist/tesseract.min.js",
"Tesseract"
);

worker=await T.createWorker("eng",1,{
logger:m=>{
if(v===scanVersion&&m.status==="recognizing text")
$("ocrStatus").textContent=
"Reading: "+Math.round(m.progress*100)+"%";
}
});

const result=await worker.recognize(source);
if(v!==scanVersion)return;

$("raw").value=result.data.text||"";
$("review").hidden=false;
$("ocrStatus").textContent=
"Text extracted. Review it, then fill the form.";

}catch(e){
if(v===scanVersion)
$("ocrStatus").textContent="OCR failed: "+(e.message||e);
}finally{
if(worker)try{await worker.terminate()}catch(e){}
busy=false;
$("readScan").disabled=false;
}
};

function extract(text){
const lines=text.split(/\r?\n/)
.map(s=>s.trim()).filter(Boolean);

const out={subjects:[]};

const patterns={
college:/^(?:institution|school|college|university)(?:\s+name)?\s*[:\-]\s*(.+)$/i,
student:/^(?:student(?:\s+name)?|name(?:\s+of\s+student)?)\s*[:\-]\s*(.+)$/i,
roll:/^(?:roll(?:\s*(?:no\.?|number))?|registration(?:\s*no\.?)?)\s*[:\-]\s*(.+)$/i,
course:/^(?:class|course|class\s*\/\s*course)\s*[:\-]\s*(.+)$/i,
year:/^(?:academic\s*year|year|session)\s*[:\-]\s*(.+)$/i,
exam:/^(?:exam(?:\s*type)?|examination)\s*[:\-]\s*(.+)$/i
};

for(const line of lines){
let matched=false;

for(const [k,re] of Object.entries(patterns)){
const m=line.match(re);
if(m){
out[k]=m[1].trim();
matched=true;
break;
}
}

if(matched)continue;

const m=line.match(
/^([A-Za-z][A-Za-z .&()/-]*?)\s*[,|:\t ]+\s*(\d+(?:\.\d+)?)\s*(?:\/|[,|\t ]+)\s*(\d+(?:\.\d+)?)\s*$/
);

if(m&&!/^(total|percentage|grand total|aggregate|marks|maximum)/i.test(m[1])){
const marks=Number(m[2]),max=Number(m[3]);
if(max>0&&marks<=max)
out.subjects.push({name:m[1].trim(),marks,max});
}
}

return out;
}

$("applyScan").onclick=()=>{
const data=extract($("raw").value);

if(!Object.keys(data).some(k=>k!=="subjects")&&
!data.subjects.length){
$("ocrStatus").textContent=
"No fields detected. Edit text or fill form manually.";
return;
}

if(!confirm("Replace detected fields and subject rows?"))return;

for(const k of ["college","student","roll","course","year"])
if(data[k])$(k).value=data[k];

if(data.exam)setExam(data.exam);

if(data.subjects.length){
$("subjects").replaceChildren();
data.subjects.forEach(s=>addSubject(s.name,s.marks,s.max));
}

invalidate();
$("ocrStatus").textContent=
"Form filled. Check every field and subject before generating.";

$("student").scrollIntoView({behavior:"smooth"});
};

addSubject();
renderRecords();
})();
(function(){
"use strict";

const $=id=>document.getElementById(id);
const key="resultora_v43_template";

let bg="",fields=[],sel=-1,ratio=1.414,version=0;

const msg=s=>$("tplMsg").textContent=s;

function imageOK(s){
return typeof s==="string"&&
/^data:image\/(png|jpeg|webp);base64,/i.test(s);
}

function valid(t){
return t&&imageOK(t.bg)&&
Number.isFinite(t.ratio)&&t.ratio>0&&t.ratio<10&&
Array.isArray(t.fields)&&t.fields.length<=100&&
t.fields.every(f=>f&&
["college","student","roll","course","year","exam",
"subjects","total","percent","grade","custom"].includes(f.key)&&
["x","y","w","font"].every(k=>Number.isFinite(f[k]))&&
f.x>=0&&f.x<=100&&f.y>=0&&f.y<=100&&
f.w>=5&&f.w<=100&&f.font>=1&&f.font<=12);
}

function install(t){
if(!valid(t))throw Error("Invalid template");

bg=t.bg;
ratio=t.ratio;
fields=t.fields.map(f=>({...f}));
sel=fields.length?0:-1;

$("tplName").value=String(t.name||"Template").slice(0,100);
$("tplEditor").hidden=false;
$("tplResult").hidden=true;
draw();
}

async function setImage(src){
const v=++version;
const im=new Image();

im.onload=()=>{
if(v!==version)return;

install({
bg:src,
ratio:im.naturalHeight/im.naturalWidth,
fields:[],
name:$("tplName").value
});

msg("Image ready. Add fields and drag them into place.");
};

im.onerror=()=>msg("Could not read image.");
im.src=src;
}

$("tplUse").onclick=()=>{
const im=$("reference");

if(im.hidden||!im.src.startsWith("data:image/"))
return msg("Upload a report image or render a PDF page first.");

setImage(im.src);
};

$("tplImage").onchange=()=>{
const f=$("tplImage").files[0];
if(!f)return;

if(!["image/png","image/jpeg","image/webp"].includes(f.type)||
f.size>4000000)
return msg("Use PNG, JPEG or WebP under 4 MB.");

const r=new FileReader();
r.onload=()=>setImage(r.result);
r.onerror=()=>msg("Image read failed.");
r.readAsDataURL(f);
};

function snapshot(){
return {
name:$("tplName").value,
bg,ratio,fields
};
}

function select(i){
sel=i;
draw();
}

function draw(){
const stage=$("tplStage");
stage.replaceChildren();

const im=document.createElement("img");
im.src=bg;
im.alt="Template background";
stage.append(im);

$("tplSelected").replaceChildren();

fields.forEach((f,i)=>{
const o=document.createElement("option");
o.value=i;
o.textContent=(i+1)+". "+f.key;
$("tplSelected").append(o);

const n=document.createElement("div");
n.className="tplField"+(i===sel?" active":"");
n.textContent=f.key==="custom"?(f.text||"Custom"):f.key;

n.style.cssText=`
left:${f.x}%;
top:${f.y}%;
width:${f.w}%;
font-size:${f.font}cqw;
background:${f.bg==="transparent"?"transparent":"white"};
`;

stage.append(n);

n.onpointerdown=e=>{
e.preventDefault();
sel=i;

const rect=stage.getBoundingClientRect();
const sx=e.clientX,sy=e.clientY,ox=f.x,oy=f.y;

n.setPointerCapture(e.pointerId);
n.classList.add("active");

n.onpointermove=ev=>{
f.x=Math.max(0,Math.min(100-f.w,
ox+(ev.clientX-sx)/rect.width*100));

f.y=Math.max(0,Math.min(98,
oy+(ev.clientY-sy)/rect.height*100));

n.style.left=f.x+"%";
n.style.top=f.y+"%";
};

n.onpointerup=n.onpointercancel=()=>{
n.onpointermove=null;
draw();
};
};
});

$("tplSelected").value=sel;
settings();
}

function settings(){
const f=fields[sel];
if(!f)return;

$("tplWidth").value=f.w;
$("tplFont").value=f.font;
$("tplText").value=f.text||"";
$("tplBg").value=f.bg||"white";
}

$("tplStage").style.containerType="inline-size";

$("tplSelected").onchange=()=>
select(Number($("tplSelected").value));

$("tplAdd").onclick=()=>{
if(fields.length>=100)return msg("Field limit reached.");

fields.push({
key:$("tplKey").value,
x:5,
y:Math.min(85,5+fields.length*4),
w:35,font:2.5,bg:"white",text:""
});

select(fields.length-1);
};

$("tplUpdate").onclick=()=>{
const f=fields[sel];
if(!f)return;

const w=Number($("tplWidth").value);
const font=Number($("tplFont").value);

if(w<5||w>100||font<1||font>12||
!Number.isFinite(w+font))
return msg("Check field dimensions.");

Object.assign(f,{
w,font,
x:Math.min(f.x,100-w),
text:$("tplText").value,
bg:$("tplBg").value
});

draw();
};

$("tplRemove").onclick=()=>{
if(sel<0)return;
fields.splice(sel,1);
select(Math.min(sel,fields.length-1));
};

$("tplSave").onclick=()=>{
try{
localStorage.setItem(key,JSON.stringify(snapshot()));
msg("Template saved in this browser.");
}catch(e){
msg("Storage full. Export the template instead.");
}
};

$("tplLoad").onclick=()=>{
try{
const t=JSON.parse(localStorage.getItem(key)||"null");
if(!t)throw Error("No saved template");
install(t);
msg("Template loaded.");
}catch(e){msg(e.message)}
};

$("tplExport").onclick=()=>{
const u=URL.createObjectURL(new Blob([
JSON.stringify(snapshot())
],{type:"application/json"}));

const a=document.createElement("a");
a.href=u;
a.download="Resultora-template.json";
a.click();

setTimeout(()=>URL.revokeObjectURL(u),1000);
};

$("tplImport").onchange=async()=>{
try{
const f=$("tplImport").files[0];
if(!f)return;
if(f.size>6000000)throw Error("Template too large");

install(JSON.parse(await f.text()));
msg("Template imported.");
}catch(e){msg(e.message)}
};

function val(f){
if(f.key==="custom")return f.text||"";

if(f.key==="subjects"){
return Array.from(
document.querySelectorAll("#subjects .subject-row")
).map(r=>
r.querySelector(".subName").value+"  "+
r.querySelector(".subMarks").value+"/"+
r.querySelector(".subMax").value
).join("\n");
}

const rows=Array.from(
document.querySelectorAll("#subjects .subject-row")
);

let total=0,max=0;

rows.forEach(r=>{
total+=Number(r.querySelector(".subMarks").value);
max+=Number(r.querySelector(".subMax").value);
});

const p=max?total/max*100:0;

if(f.key==="total")return total+"/"+max;
if(f.key==="percent")return p.toFixed(2)+"%";

if(f.key==="grade"){
return p>=90?"A+":p>=80?"A":p>=70?"B+":
p>=60?"B":p>=50?"C":p>=40?"D":"F";
}

return $(f.key).value;
}

function render(target){
target.replaceChildren();

target.style.cssText=
"position:relative;width:100%;container-type:inline-size;";

const im=document.createElement("img");
im.src=bg;
im.style.cssText="width:100%;display:block";
target.append(im);

fields.forEach(f=>{
const n=document.createElement("div");
n.className="tplOutput";
n.textContent=val(f);

n.style.cssText=`
position:absolute;
left:${f.x}%;
top:${f.y}%;
width:${f.w}%;
font-size:${f.font}cqw;
line-height:1.15;
white-space:pre-wrap;
overflow-wrap:anywhere;
color:#111827;
background:${f.bg==="transparent"?"transparent":"white"};
`;

target.append(n);
});
}

$("tplPreview").onclick=()=>{
render($("tplResultPage"));
$("tplResult").hidden=false;
$("tplResult").scrollIntoView({behavior:"smooth"});
};

$("tplPdf").onclick=()=>{
render($("tplPrint"));
document.body.classList.add("tplPrinting");
window.print();
};
window.addEventListener("afterprint",()=>
document.body.classList.remove("tplPrinting"));

})();
/* RESULTORA V5.0 — DASHBOARD UPGRADE */

(function () {
  "use strict";

  const $ = id => document.getElementById(id);

  const app = document.querySelector(".app");

  const pages = {
    import: $("scan").closest("section"),
    create: $("college").closest("section"),
    records: $("showRecords").closest("section"),
    bulk: $("bulkPanel"),
    template: $("templatePanel"),
    preview: $("previewPanel")
  };

  const home = document.createElement("section");

  home.id = "r5Home";

  home.innerHTML = `
    <div class="r5-hero">
      <div class="r5-eyebrow">
        ACADEMIC REPORT PLATFORM
      </div>

      <h2>Smarter student reports.</h2>

      <p>
        Professional report management for
        schools, colleges and universities.
      </p>

      <button data-go="create">
        + Create New Report
      </button>
    </div>

    <h2 class="r5-heading">Quick Tools</h2>

    <div class="r5-tools">

      <button class="r5-tool" data-go="create">
        <span class="r5-icon">📝</span>
        <strong>Create Report</strong>
        <small>Generate a marksheet</small>
      </button>

      <button class="r5-tool" data-go="import">
        <span class="r5-icon">📷</span>
        <strong>Smart Import</strong>
        <small>Image and PDF OCR</small>
      </button>

      <button class="r5-tool" data-go="records">
        <span class="r5-icon">📁</span>
        <strong>Student Records</strong>
        <small>Manage saved results</small>
      </button>

      <button class="r5-tool" data-go="template">
        <span class="r5-icon">🎨</span>
        <strong>Template Studio</strong>
        <small>Design custom reports</small>
      </button>

      <button class="r5-tool" data-go="bulk">
        <span class="r5-icon">👥</span>
        <strong>Bulk Entry</strong>
        <small>Import multiple students</small>
      </button>

      <button class="r5-tool" data-go="preview">
        <span class="r5-icon">📄</span>
        <strong>Report Preview</strong>
        <small>Print or save PDF</small>
      </button>

    </div>

    <h2 class="r5-heading">Workspace</h2>

    <div class="panel">
      <strong id="r5Count">0 saved records</strong>
      <p class="muted">
        Records are stored in this browser.
      </p>
    </div>
  `;

  app.querySelector("header").after(home);

  const nav = document.createElement("nav");

  nav.className = "r5-nav";

  nav.innerHTML = `
    <button data-go="home">
      <span>⌂</span>Home
    </button>

    <button data-go="create">
      <span>＋</span>Create
    </button>

    <button data-go="import">
      <span>▣</span>Import
    </button>

    <button data-go="records">
      <span>▤</span>Records
    </button>

    <button data-go="template">
      <span>◇</span>Studio
    </button>
  `;

  document.body.appendChild(nav);

  Object.entries(pages).forEach(([key, page]) => {
    const back = document.createElement("button");

    back.type = "button";
    back.className = "r5-back";
    back.dataset.go = "home";
    back.textContent = "← Dashboard";

    page.prepend(back);
  });

  function updateCount() {
    try {
      const data = JSON.parse(
        localStorage.getItem(
          "resultora_v2_records"
        ) || "[]"
      );

      $("r5Count").textContent =
        (Array.isArray(data) ? data.length : 0)
        + " saved records";

    } catch (error) {
      $("r5Count").textContent =
        "Storage unavailable";
    }
  }

  function go(page) {
    if (page === "preview" && $("previewPanel").hidden) {
      alert("Generate or open a report first.");
      return;
    }

    home.classList.toggle(
      "r5-hidden", page !== "home"
    );

    Object.entries(pages).forEach(([key, panel]) => {
      panel.classList.toggle(
        "r5-hidden", key !== page
      );
    });

    if (page === "bulk") {
      $("bulkPanel").hidden = false;
    }

    if (page === "records" &&
        $("recordsPanel").hidden) {
      $("showRecords").click();
    }

    nav.querySelectorAll("button").forEach(btn => {
      btn.classList.toggle(
        "active", btn.dataset.go === page
      );
    });

    updateCount();
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-go]");

    if (button) {
      go(button.dataset.go);
    }
  });

  $("generate").addEventListener("click", () => {
    if (!$("previewPanel").hidden) {
      go("preview");
    }
  });

  go("home");

})();

