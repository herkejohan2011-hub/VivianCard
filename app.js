const STORAGE_KEY = "vivian-card-control-v1";
const $ = (id) => document.getElementById(id);
const currency = (value) => Number(value).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
const monthNames = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const icons = {"Alimentação":"🍽️","Uber":"🚗","Roupa":"👗","Gasolina":"⛽","Mercado":"🛒","Farmácia":"💊","Serviços":"🧾","Cuidados pessoais":"✧","Outro":"✦"};
let purchases = loadPurchases();
let shownMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let activeFilter = "all";

function loadPurchases(){
  try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function savePurchases(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(purchases)); }
function monthKey(date){ const d = new Date(date+"T12:00:00"); return d.getFullYear()*12+d.getMonth(); }
function centsPerInstallment(total, count){
  const cents = Math.round(Number(total)*100), base = Math.floor(cents/count), remainder = cents%count;
  return Array.from({length:count},(_,i)=>(base+(i<remainder?1:0))/100);
}
function installmentsInMonth(purchase, targetKey){
  const start = monthKey(purchase.date), index = targetKey-start;
  if(index<0 || index>=Number(purchase.installments)) return null;
  return {index, value:centsPerInstallment(purchase.amount,Number(purchase.installments))[index]};
}
function escapeHtml(value){ return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function render(){
  const key = shownMonth.getFullYear()*12+shownMonth.getMonth();
  $("month-title").textContent = monthNames[shownMonth.getMonth()].replace(/^./,c=>c.toUpperCase())+" "+shownMonth.getFullYear();
  const rows = purchases.map(p=>({p,part:installmentsInMonth(p,key)})).filter(x=>x.part);
  const own = rows.filter(x=>x.p.person==="own").reduce((s,x)=>s+x.part.value,0);
  const boss = rows.filter(x=>x.p.person==="boss").reduce((s,x)=>s+x.part.value,0);
  $("own-value").textContent=currency(own); $("boss-value").textContent=currency(boss); $("total-value").textContent=currency(own+boss);
  const filtered=rows.filter(x=>activeFilter==="all"||x.p.person===activeFilter).sort((a,b)=>b.p.date.localeCompare(a.p.date));
  $("transaction-list").innerHTML = filtered.length ? filtered.map(({p,part})=>{
    const date = new Date(p.date+"T12:00:00").toLocaleDateString("pt-BR");
    const who = p.person==="boss" ? `Chefe${p.bossName ? " · "+escapeHtml(p.bossName):""}` : "Vivian";
    return `<article class="transaction"><div class="tx-left"><div class="tx-icon">${icons[p.category]||"✦"}</div><div><div class="tx-name">${escapeHtml(p.description)}</div><div class="tx-meta">${who} · ${date} · ${p.installments}x</div></div></div><div class="tx-right">${currency(part.value)}<small>${escapeHtml(p.category)} · Parcela ${part.index+1}/${p.installments}</small><div class="tx-actions"><button class="mini-action" data-edit="${p.id}">Editar</button><button class="mini-action" data-delete="${p.id}">Excluir</button></div></div></article>`;
  }).join("") : `<div class="empty-state"><span>✧</span><strong>Nenhuma compra neste mês</strong><p>Quando houver lançamentos, eles aparecerão aqui.</p></div>`;
  document.querySelectorAll(".filter-button").forEach(b=>b.classList.toggle("active",b.dataset.filter===activeFilter));
}
function openModal(purchase=null){
  $("purchase-form").reset(); $("purchase-id").value=purchase?.id||"";
  $("description").value=purchase?.description||""; $("category").value=purchase?.category||"Alimentação";
  document.querySelector(`input[name="person"][value="${purchase?.person||"own"}"]`).checked=true;
  $("boss-name").value=purchase?.bossName||""; $("amount").value=purchase?.amount??"";
  $("date").value=purchase?.date||new Date().toISOString().slice(0,10);
  $("installments").value=String(purchase?.installments||1);
  $("boss-name-field").classList.toggle("hidden",(purchase?.person||"own")!=="boss");
  $("modal-title").innerHTML=purchase?'Editar compra<span>.</span>':'Nova compra<span>.</span>';
  $("save-button").textContent=purchase?"Salvar alterações":"Salvar compra";
  $("purchase-modal").classList.add("open"); $("purchase-modal").setAttribute("aria-hidden","false");
  $("description").focus();
}
function closeModal(){ $("purchase-modal").classList.remove("open"); $("purchase-modal").setAttribute("aria-hidden","true"); }
$("open-modal").addEventListener("click",()=>openModal());
$("close-modal").addEventListener("click",closeModal); $("cancel-modal").addEventListener("click",closeModal);
$("purchase-modal").addEventListener("click",e=>{if(e.target===$("purchase-modal"))closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
document.querySelectorAll('input[name="person"]').forEach(r=>r.addEventListener("change",()=> $("boss-name-field").classList.toggle("hidden",document.querySelector('input[name="person"]:checked').value!=="boss")));
$("purchase-form").addEventListener("submit",e=>{
  e.preventDefault();
  const person=document.querySelector('input[name="person"]:checked').value;
  const purchase={id:$("purchase-id").value||crypto.randomUUID(),description:$("description").value.trim(),category:$("category").value,person,bossName:person==="boss"?$("boss-name").value.trim():"",amount:Number($("amount").value),date:$("date").value,installments:Number($("installments").value)};
  if(!purchase.description||!purchase.date||!Number.isFinite(purchase.amount)||purchase.amount<=0)return;
  const index=purchases.findIndex(p=>p.id===purchase.id);
  if(index>=0)purchases[index]=purchase;else purchases.push(purchase);
  savePurchases(); shownMonth=new Date(purchase.date+"T12:00:00");activeFilter="all";closeModal();render();
});
$("transaction-list").addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]"), del=e.target.closest("[data-delete]");
  if(edit){const p=purchases.find(x=>x.id===edit.dataset.edit);if(p)openModal(p);}
  if(del){const p=purchases.find(x=>x.id===del.dataset.delete);if(p&&confirm(`Excluir a compra "${p.description}"?`)){purchases=purchases.filter(x=>x.id!==p.id);savePurchases();render();}}
});
$("prev-month").addEventListener("click",()=>{shownMonth.setMonth(shownMonth.getMonth()-1);render();});
$("next-month").addEventListener("click",()=>{shownMonth.setMonth(shownMonth.getMonth()+1);render();});
$("current-month").addEventListener("click",()=>{shownMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);render();});
document.querySelectorAll(".filter-button").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;render();}));
$("export-data").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(purchases,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="vivian-card-control-backup.json";a.click();URL.revokeObjectURL(url);
});
render();
