/** Painel de Gestão de Riscos e Frota — backend inicial */
const CONFIG={SPREADSHEET_ID:'1Rt0eLhtAAVbq35rFqnLrZDLNFAE7FrgQm5zO1sJpf2M',TITLE:'Gestão de Riscos | 3 Corações',MAX_ROWS:1500};
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle(CONFIG.TITLE).addMetaTag('viewport','width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}
function db_(){return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);}

/* ================= CONTROLE DE ACESSO POR E-MAIL =================
 * A implantação deve executar como: "Usuário que acessa o aplicativo".
 * O primeiro administrador deve ser incluído manualmente na aba CADASTRO.
 */
const ACCESS_CONFIG_={SHEET:'CADASTRO',HEADERS:['NOME DO USUARIO','EMAIL DO USUARIO','FUNCAO'],ROLES:['ADMINISTRADOR','AGENTE DE RISCO','PORTARIA','LOGISTICA'],INITIAL_ADMIN_NAME:'JEFFERSON AUGUSTO PINTO',INITIAL_ADMIN_EMAIL:'jeffersonpinto@3coracoes.com.br'};
function ensureCadastroSheet_(){
  const ss=db_();let sh=ss.getSheetByName(ACCESS_CONFIG_.SHEET);
  if(!sh){sh=ss.insertSheet(ACCESS_CONFIG_.SHEET);sh.getRange(1,1,1,3).setValues([ACCESS_CONFIG_.HEADERS]);sh.setFrozenRows(1);}
  else if(sh.getLastRow()===0){sh.getRange(1,1,1,3).setValues([ACCESS_CONFIG_.HEADERS]);sh.setFrozenRows(1);}
  // Provisiona o administrador inicial sem duplicar o e-mail. Se já existir,
  // preserva o nome atual e garante a função ADMINISTRADOR.
  const adminEmail=ACCESS_CONFIG_.INITIAL_ADMIN_EMAIL.toLowerCase();
  const last=sh.getLastRow();
  if(last<2){sh.appendRow([ACCESS_CONFIG_.INITIAL_ADMIN_NAME,adminEmail,'ADMINISTRADOR']);}
  else{
    const rows=sh.getRange(2,1,last-1,3).getDisplayValues();
    const idx=rows.findIndex(r=>String(r[1]||'').trim().toLowerCase()===adminEmail);
    if(idx<0){sh.appendRow([ACCESS_CONFIG_.INITIAL_ADMIN_NAME,adminEmail,'ADMINISTRADOR']);}
    else if(String(rows[idx][2]||'').trim().toUpperCase()!=='ADMINISTRADOR'){
      sh.getRange(idx+2,3).setValue('ADMINISTRADOR');
      if(!String(rows[idx][0]||'').trim())sh.getRange(idx+2,1).setValue(ACCESS_CONFIG_.INITIAL_ADMIN_NAME);
    }
  }
  return sh;
}
// Cada alteração administrativa incrementa a versão da sessão do usuário.
// O navegador consulta essa versão periodicamente e encerra a sessão se ela mudar.
function accessSessionVersion_(email){
  const key='ACCESS_SESSION_VERSION_'+String(email||'').trim().toLowerCase();
  return Number(PropertiesService.getScriptProperties().getProperty(key)||'1');
}
function invalidateUserSession_(email){
  const normalized=String(email||'').trim().toLowerCase();
  if(!normalized)return;
  const props=PropertiesService.getScriptProperties();
  const key='ACCESS_SESSION_VERSION_'+normalized;
  props.setProperty(key,String(Number(props.getProperty(key)||'1')+1));
}
function getAccessContext(){
  const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
  if(!email)return {authorized:false,reason:'EMAIL_INDISPONIVEL',message:'Não foi possível identificar sua conta Google. Publique o aplicativo para executar como o usuário que está acessando e use uma conta autorizada.'};
  const sh=ensureCadastroSheet_();const last=sh.getLastRow();
  if(last<2)return {authorized:false,reason:'CADASTRO_VAZIO',email:email,message:'Nenhum usuário foi cadastrado. O administrador inicial precisa ser incluído na aba CADASTRO da planilha.'};
  const rows=sh.getRange(2,1,last-1,3).getDisplayValues();
  const row=rows.find(r=>String(r[1]||'').trim().toLowerCase()===email);
  if(!row)return {authorized:false,reason:'NAO_CADASTRADO',email:email,sessionVersion:accessSessionVersion_(email),message:'Seu e-mail não está cadastrado para acessar este aplicativo.'};
  const role=String(row[2]||'').trim().toUpperCase();
  if(ACCESS_CONFIG_.ROLES.indexOf(role)<0)return {authorized:false,reason:'FUNCAO_INVALIDA',email:email,sessionVersion:accessSessionVersion_(email),message:'A função cadastrada para seu usuário é inválida. Solicite a correção ao administrador.'};
  return {authorized:true,email:email,name:String(row[0]||email),role:role,isAdmin:role==='ADMINISTRADOR',permissions:getRbacForEmail_(email),sessionVersion:accessSessionVersion_(email)};
}

function assertAppAccess_(){const c=getAccessContext();if(!c.authorized)throw new Error(c.message||'Acesso não autorizado.');return c;}
function assertAdmin_(){const c=assertAppAccess_();if(!c.isAdmin)throw new Error('Acesso restrito a usuários ADMINISTRADORES.');return c;}
function readAccessUsers_(){
  const sh=ensureCadastroSheet_(),last=sh.getLastRow();
  if(last<2)return [];
  return sh.getRange(2,1,last-1,3).getDisplayValues()
    .map((r,i)=>({rowNumber:i+2,name:r[0],email:r[1],role:r[2]}));
}
function listarUsuariosCadastro(){assertAdmin_();return readAccessUsers_();}
function getAccessManagementUsers(){assertAdmin_();return readAccessUsers_();}
function salvarUsuarioCadastro(user){assertAppAccess_();assertAdmin_();if(!user)throw new Error('Informe os dados do usuário.');const name=String(user.name||'').trim(),email=String(user.email||'').trim().toLowerCase(),role=String(user.role||'').trim().toUpperCase(),row=Number(user.rowNumber||0);if(!name)throw new Error('Informe o nome do usuário.');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Informe um e-mail válido.');if(ACCESS_CONFIG_.ROLES.indexOf(role)<0)throw new Error('Selecione uma função válida.');const sh=ensureCadastroSheet_(),last=sh.getLastRow();let oldEmail='';if(last>=2){const existing=sh.getRange(2,2,last-1,1).getDisplayValues().flat();const duplicate=existing.findIndex((v,i)=>String(v).trim().toLowerCase()===email&&i+2!==row);if(duplicate>=0)throw new Error('Este e-mail já está cadastrado.');}if(row){if(row<2||row>last)throw new Error('Usuário não encontrado para edição.');oldEmail=String(sh.getRange(row,2).getDisplayValue()||'').trim().toLowerCase();sh.getRange(row,1,1,3).setValues([[name,email,role]]);}else sh.appendRow([name,email,role]);if(oldEmail)invalidateUserSession_(oldEmail);invalidateUserSession_(email);return {success:true};}
function excluirUsuarioCadastro(rowNumber){assertAppAccess_();assertAdmin_();const sh=ensureCadastroSheet_(),row=Number(rowNumber);if(!Number.isInteger(row)||row<2||row>sh.getLastRow())throw new Error('Usuário não encontrado.');const current=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase(),target=String(sh.getRange(row,2).getDisplayValue()||'').trim().toLowerCase();if(current===target)throw new Error('Você não pode excluir seu próprio acesso.');if(String(sh.getRange(row,3).getDisplayValue()||'').trim().toUpperCase()==='ADMINISTRADOR'){const admins=sh.getRange(2,3,sh.getLastRow()-1,1).getDisplayValues().flat().filter(v=>String(v).trim().toUpperCase()==='ADMINISTRADOR');if(admins.length<=1)throw new Error('Não é permitido excluir o último administrador.');}invalidateUserSession_(target);sh.deleteRow(row);return {success:true};}


/* ================= RBAC DINÂMICO: PÁGINAS E SUBMÓDULOS =================
 * A configuração corresponde às rotas e abas que já existem no Index.html.
 * O padrão para usuários sem configuração é TOTAL (compatibilidade gradual).
 */
const RBAC_CONFIG_={SHEET:'PERMISSOES_ACESSO',HEADERS:['EMAIL','PERMISSOES_JSON','ATUALIZADO_EM'],LEVELS:['TOTAL','LEITURA','NENHUM'],PAGES:[
 {id:'visao-geral',name:'Visão Geral',sheet:'',children:[]},
 {id:'cubagem',name:'Cubagem',sheet:'CUBAGEM',children:[]},
 {id:'disponibilidade',name:'Disponibilidade',sheet:'DISPONIBILIDADE',children:[{id:'ordem-coleta',name:'Ordem de Coleta',sheet:'ORDEM_COLETA_DOCUMENTOS'},{id:'dados',name:'Dados',sheet:'ORDEM_COLETA_DOCUMENTOS'}]},
 {id:'seguros',name:'Seguros',sheet:'SEGUROS',children:[]},
 {id:'portaria',name:'Portaria',sheet:'PORTARIA',children:[]},
 {id:'historico',name:'Histórico',sheet:'HISTORICO',children:[]},
 {id:'filiais',name:'Filiais',sheet:'FILIAIS',children:[]}
]};
function ensureRbacSheet_(){const ss=db_();let sh=ss.getSheetByName(RBAC_CONFIG_.SHEET);if(!sh)sh=ss.insertSheet(RBAC_CONFIG_.SHEET);if(sh.getLastRow()===0)sh.getRange(1,1,1,3).setValues([RBAC_CONFIG_.HEADERS]);else{const h=sh.getRange(1,1,1,Math.max(3,sh.getLastColumn())).getDisplayValues()[0];RBAC_CONFIG_.HEADERS.forEach((v,i)=>{if(!h[i])sh.getRange(1,i+1).setValue(v);});}sh.setFrozenRows(1);return sh;}
const RBAC_BRANCH_TABS_=[{id:'pendentes',name:'Pendentes'},{id:'disponiveis',name:'Disponíveis'},{id:'bloqueados',name:'Bloqueados'},{id:'termo',name:'Termo'},{id:'carregados',name:'Carregados'},{id:'arquivados',name:'Arquivados'}];
function rbacBranchId_(name){
  // Chave estável compartilhada com o front-end: espaços e pontuação viram hífen.
  return 'filial-'+normFilialOc_(name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
function getRbacBranchNames_(){
  const cache=CacheService.getScriptCache(),cacheKey='RBAC_BRANCH_NAMES_V2';
  const cached=cache.get(cacheKey);
  if(cached){try{return JSON.parse(cached);}catch(e){}}
  const ss=db_(),names=[];
  const sh=ss.getSheetByName('FILIAIS');
  if(sh&&sh.getLastRow()>=2&&sh.getLastColumn()){
    const headers=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];
    let ix=headers.findIndex(h=>{
      const n=normFilialOc_(h);
      return ['filial','nome filial','nome da filial','unidade','nome unidade','nome da unidade'].includes(n)||n.includes('filial')||n.includes('unidade');
    });
    // The operational Filiais page uses the same header rule. If an older
    // FILIAIS sheet has data but no recognized title, use column A only as a
    // safe fallback when it contains plain branch names (never fabricate names).
    if(ix<0&&headers.length===1)ix=0;
    if(ix>=0){
      const vals=sh.getRange(2,ix+1,sh.getLastRow()-1,1).getDisplayValues().flat();
      vals.forEach(v=>{const n=String(v||'').trim();if(n)names.push(n);});
    }
  }
  const oc=ss.getSheetByName(OC_CONFIG.SHEET_NAME);
  if(oc&&oc.getLastRow()>=2&&oc.getLastColumn()>=8){
    oc.getRange(2,8,oc.getLastRow()-1,1).getDisplayValues().flat()
      .forEach(v=>{const n=String(v||'').trim();if(n)names.push(n);});
  }
  const unique=new Map();
  names.forEach(n=>{const key=normFilialOc_(n);if(key&&!unique.has(key))unique.set(key,n);});
  const result=[...unique.values()].sort((x,y)=>x.localeCompare(y,'pt-BR'));
  try{cache.put(cacheKey,JSON.stringify(result),45);}catch(e){}
  return result;
}
function getRbacPages_(){return RBAC_CONFIG_.PAGES.map(p=>{if(!['filiais','portaria'].includes(p.id))return p;return {...p,children:getRbacBranchNames_().map(name=>({id:rbacBranchId_(name),name,kind:'branch',children:RBAC_BRANCH_TABS_.map(t=>({...t,kind:'tab'}))}))};});}
function rbacDefault_(){const out={};getRbacPages_().forEach(p=>{out[p.id]={level:'TOTAL',children:{}};if(['filiais','portaria'].includes(p.id)){p.children.forEach(branch=>{out[p.id].children[branch.id]={level:'TOTAL',children:{}};branch.children.forEach(tab=>out[p.id].children[branch.id].children[tab.id]='TOTAL');});}else p.children.forEach(c=>out[p.id].children[c.id]='TOTAL');});return out;}
function normalizeRbac_(raw){const def=rbacDefault_(),src=raw&&typeof raw==='object'?raw:{};getRbacPages_().forEach(p=>{const v=src[p.id]||{};if(RBAC_CONFIG_.LEVELS.includes(v.level))def[p.id].level=v.level;if(['filiais','portaria'].includes(p.id)){p.children.forEach(branch=>{const bv=(v.children||{})[branch.id]||{};const target=def[p.id].children[branch.id];if(RBAC_CONFIG_.LEVELS.includes(bv.level))target.level=bv.level;branch.children.forEach(tab=>target.children[tab.id]=target.level);if(bv.children&&typeof bv.children==='object')branch.children.forEach(tab=>{if(RBAC_CONFIG_.LEVELS.includes(bv.children[tab.id]))target.children[tab.id]=bv.children[tab.id];});});}else{p.children.forEach(c=>def[p.id].children[c.id]=def[p.id].level);if(v.children&&typeof v.children==='object')p.children.forEach(c=>{if(RBAC_CONFIG_.LEVELS.includes(v.children[c.id]))def[p.id].children[c.id]=v.children[c.id];});}});return def;}
function getRbacForEmail_(email){const sh=ensureRbacSheet_(),last=sh.getLastRow();if(last<2)return rbacDefault_();const rows=sh.getRange(2,1,last-1,3).getDisplayValues(),row=rows.find(r=>String(r[0]||'').trim().toLowerCase()===String(email||'').trim().toLowerCase());if(!row||!row[1])return rbacDefault_();try{return normalizeRbac_(JSON.parse(row[1]));}catch(e){return rbacDefault_();}}
function getRbacConfig(){assertAppAccess_();return getRbacPages_();}
function getUserRbac(email){
  assertAdmin_();
  const target=String(email||'').trim().toLowerCase();
  if(!target)throw new Error('E-mail do usuário não informado.');
  if(!readAccessUsers_().some(u=>String(u.email).trim().toLowerCase()===target))throw new Error('Usuário não encontrado no cadastro.');
  return {email:target,permissions:getRbacForEmail_(target)};
}
function getUserRbacBundle(email){
  assertAdmin_();
  const target=String(email||'').trim().toLowerCase();
  if(!target)throw new Error('E-mail do usuário não informado.');
  if(!readAccessUsers_().some(u=>String(u.email).trim().toLowerCase()===target))throw new Error('Usuário não encontrado no cadastro.');
  return {email:target,config:getRbacPages_(),permissions:getRbacForEmail_(target)};
}
function saveUserRbac(email,permissions){assertAdmin_();const target=String(email||'').trim().toLowerCase();if(!target)throw new Error('E-mail do usuário não informado.');if(!readAccessUsers_().some(u=>String(u.email).trim().toLowerCase()===target))throw new Error('Usuário não encontrado no cadastro.');const normalized=normalizeRbac_(permissions),sh=ensureRbacSheet_(),last=sh.getLastRow();if(last>=2){const vals=sh.getRange(2,1,last-1,1).getDisplayValues().flat(),idx=vals.findIndex(v=>String(v).trim().toLowerCase()===target);if(idx>=0){sh.getRange(idx+2,1,1,3).setValues([[target,JSON.stringify(normalized),new Date()]]);invalidateUserSession_(target);return {success:true,permissions:normalized};}}sh.appendRow([target,JSON.stringify(normalized),new Date()]);invalidateUserSession_(target);return {success:true,permissions:normalized};}
function getEffectivePermission_(email,pageId,childId,tabId){const cfg=getRbacForEmail_(email)[pageId]||{level:'TOTAL',children:{}};if(cfg.level==='NENHUM')return 'NENHUM';if(['filiais','portaria'].includes(pageId)&&childId){const branch=(cfg.children||{})[childId]||{level:cfg.level,children:{}};if(branch.level==='NENHUM')return 'NENHUM';if(tabId){const tab=(branch.children||{})[tabId]||branch.level;return RBAC_CONFIG_.LEVELS.includes(tab)?tab:branch.level;}return branch.level||cfg.level||'TOTAL';}if(childId){const child=(cfg.children||{})[childId]||cfg.level;return RBAC_CONFIG_.LEVELS.includes(child)?child:cfg.level;}return cfg.level||'TOTAL';}
function assertRbac_(pageId,childId,action,tabId){const auth=assertAppAccess_();if(auth.isAdmin)return auth;const level=getEffectivePermission_(auth.email,pageId,childId,tabId);if(level==='NENHUM')throw new Error('Você não possui acesso a este módulo.');if(action==='write'&&level!=='TOTAL')throw new Error('Seu perfil possui apenas permissão de leitura neste módulo.');return auth;}
function assertBranchOrderRbac_(id,tabId,action){const auth=assertAppAccess_();if(auth.isAdmin)return auth;const sh=getOrCreateOcSheet_(),last=sh.getLastRow();if(last<2)throw new Error('Ordem de Coleta não encontrada.');const rows=sh.getRange(2,1,last-1,OC_CONFIG.HEADERS.length).getDisplayValues();const row=rows.find(r=>String(r[0])===String(id));if(!row)throw new Error('Veículo/ordem não encontrado.');const branchId=rbacBranchId_(row[7]||'');return assertRbac_('filiais',branchId,action,tabId);}
function rbacPageForSheet_(sheetName){const n=String(sheetName||'').toUpperCase();const map={CUBAGEM:'cubagem',DISPONIBILIDADE:'disponibilidade',ORDEM_COLETA_DOCUMENTOS:'disponibilidade',SEGUROS:'seguros',PORTARIA:'portaria',HISTORICO:'historico',FILIAIS:'filiais'};return map[n]||null;}

// Garante um cabeçalho mínimo na aba FILIAIS somente quando ela está vazia.
// Se houver dados sem cabeçalho, não sobrescreve a primeira linha nem os registros.
function ensureFiliaisHeader_(ss, strict){
  const sh = ss.getSheetByName('FILIAIS');
  if (!sh) {
    if (strict) throw new Error('A aba FILIAIS não foi encontrada na planilha.');
    return false;
  }
  const lastCol = sh.getLastColumn();
  const lastRow = sh.getLastRow();
  if (lastCol === 0 || (lastRow <= 1 && sh.getRange(1, 1, 1, Math.max(1, lastCol)).getDisplayValues()[0].every(v => !String(v || '').trim()))) {
    sh.getRange(1, 1).setValue('FILIAL');
    sh.setFrozenRows(1);
    return true;
  }
  const headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  const hasHeader = headers.some(v => String(v || '').trim());
  if (!hasHeader && strict) {
    throw new Error('A aba FILIAIS contém dados, mas não possui cabeçalho na primeira linha. Para proteger seus registros, o sistema não alterou a planilha. Coloque FILIAL na célula A1 e tente novamente.');
  }
  return hasHeader;
}
function effectivePermissionFromConfig_(permissions,pageId,childId,tabId){
  const cfg=(permissions||{})[pageId]||{level:'TOTAL',children:{}};
  if(cfg.level==='NENHUM')return 'NENHUM';
  if(['filiais','portaria'].includes(pageId)&&childId){
    const branch=(cfg.children||{})[childId]||{level:cfg.level,children:{}};
    if(branch.level==='NENHUM')return 'NENHUM';
    if(tabId){const tab=(branch.children||{})[tabId]||branch.level;return RBAC_CONFIG_.LEVELS.includes(tab)?tab:branch.level;}
    return branch.level||cfg.level||'TOTAL';
  }
  if(childId){const child=(cfg.children||{})[childId]||cfg.level;return RBAC_CONFIG_.LEVELS.includes(child)?child:cfg.level;}
  return cfg.level||'TOTAL';
}

/**
 * Carregamento otimizado:
 * - valida a identidade uma única vez;
 * - reutiliza as permissões já obtidas na autenticação;
 * - não chama getAccessContext()/getRbacForEmail_() dentro do filtro de cada aba;
 * - lê somente abas permitidas ao usuário;
 * - não altera cabeçalhos nem congela linhas durante cada sincronização.
 */
function getAppData(){
  const auth=assertAppAccess_();
  const permissions=auth.permissions||getRbacForEmail_(auth.email);
  const ss=db_();
  ensureFiliaisHeader_(ss,false);
  const sheets=[];
  const allSheets=ss.getSheets();

  for(let i=0;i<allSheets.length;i++){
    const sh=allSheets[i];
    const name=sh.getName();
    if(name==='CADASTRO'||name==='PERMISSOES_ACESSO')continue;
    if(name==='GESTAO DE ACESSOS'&&!auth.isAdmin)continue;

    const pageId=rbacPageForSheet_(name);
    if(pageId&&effectivePermissionFromConfig_(permissions,pageId)==='NENHUM')continue;
    if(name==='ORDEM_COLETA_DOCUMENTOS'&&
       effectivePermissionFromConfig_(permissions,'disponibilidade','dados')==='NENHUM')continue;

    const nr=sh.getLastRow(),nc=sh.getLastColumn();
    if(nc<=0){
      sheets.push({name,headers:[],rows:[],totalRows:Math.max(0,nr-1)});
      continue;
    }
    const headers=sh.getRange(1,1,1,nc).getDisplayValues()[0]
      .map((x,j)=>String(x||('Coluna '+(j+1))).trim());
    const count=Math.min(Math.max(0,nr-1),CONFIG.MAX_ROWS);
    const values=count?sh.getRange(2,1,count,nc).getDisplayValues():[];
    const rows=values.map((row,j)=>({rowNumber:j+2,values:row}));
    sheets.push({name,headers,rows,totalRows:Math.max(0,nr-1)});
  }

  return {
    title:CONFIG.TITLE,
    spreadsheetName:ss.getName(),
    spreadsheetUrl:ss.getUrl(),
    updatedAt:new Date().toISOString(),
    sheets
  };
}
function headers_(sh){const n=sh.getLastColumn();return n?sh.getRange(1,1,1,n).getDisplayValues()[0]:[];}
function validate_(name,values){if(!name||!Array.isArray(values))throw Error('Dados inválidos.');const sh=db_().getSheetByName(String(name));if(!sh)throw Error('Aba não encontrada: '+name);if(values.length!==headers_(sh).length)throw Error('Quantidade de campos diferente dos cabeçalhos da aba.');return sh;}
function createRecord(name,values){const auth=assertAppAccess_();if(['GESTAO DE ACESSOS','CADASTRO','PERMISSOES_ACESSO'].includes(String(name).toUpperCase()))assertAdmin_();const pageId=rbacPageForSheet_(name);if(pageId)assertRbac_(pageId,null,'write');else if(!auth.isAdmin)throw new Error('Este módulo não possui permissão de gravação configurada.');const ss=db_();if(String(name)==='FILIAIS')ensureFiliaisHeader_(ss,true);const sh=validate_(name,values);sh.appendRow(values.map(v=>v==null?'':v));return{success:true,rowNumber:sh.getLastRow()};}
function updateRecord(name,rowNumber,values){const auth=assertAppAccess_();if(['GESTAO DE ACESSOS','CADASTRO','PERMISSOES_ACESSO'].includes(String(name).toUpperCase()))assertAdmin_();const pageId=rbacPageForSheet_(name);if(pageId)assertRbac_(pageId,null,'write');else if(!auth.isAdmin)throw new Error('Este módulo não possui permissão de gravação configurada.');const sh=validate_(name,values),r=Number(rowNumber);if(!Number.isInteger(r)||r<2||r>sh.getLastRow())throw Error('Registro não encontrado.');
  let oldBranch='',newBranch='';
  if(String(name)==='FILIAIS'){
    const hs=headers_(sh);const ix=hs.findIndex(h=>{const n=normFilialOc_(h);return n==='filial'||n.includes('filial')||n.includes('unidade');});
    if(ix>=0){oldBranch=String(sh.getRange(r,ix+1).getDisplayValue()||'').trim();newBranch=String(values[ix]||'').trim();}
  }
  sh.getRange(r,1,1,values.length).setValues([values.map(v=>v==null?'':v)]);
  if(oldBranch&&newBranch&&normFilialOc_(oldBranch)!==normFilialOc_(newBranch)) atualizarOrigemOrdensDaFilial_(oldBranch,newBranch);
  return{success:true,rowNumber:r};
}
function atualizarOrigemOrdensDaFilial_(oldName,newName){
  const sh=db_().getSheetByName(OC_CONFIG.SHEET_NAME);if(!sh||sh.getLastRow()<2)return;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,OC_CONFIG.HEADERS.length).getValues();
  rows.forEach((r,i)=>{if(normFilialOc_(r[7])===normFilialOc_(oldName)){r[7]=newName;try{const j=JSON.parse(String(r[10]||'{}'));j.filial_origem=newName;r[10]=JSON.stringify(j);}catch(e){}sh.getRange(i+2,8).setValue(newName);sh.getRange(i+2,11).setValue(r[10]);}});
}
function deleteRecord(name,rowNumber){const auth=assertAppAccess_();if(['GESTAO DE ACESSOS','CADASTRO','PERMISSOES_ACESSO'].includes(String(name).toUpperCase()))assertAdmin_();const pageId=rbacPageForSheet_(name);if(pageId)assertRbac_(pageId,null,'write');else if(!auth.isAdmin)throw new Error('Este módulo não possui permissão de gravação configurada.');const sh=db_().getSheetByName(String(name)),r=Number(rowNumber);if(!sh)throw Error('Aba não encontrada.');if(!Number.isInteger(r)||r<2||r>sh.getLastRow())throw Error('Registro não encontrado.');
  if(String(name)==='FILIAIS'){
    const hs=headers_(sh);const ix=hs.findIndex(h=>{const n=normFilialOc_(h);return n==='filial'||n.includes('filial')||n.includes('unidade');});
    if(ix>=0){const branch=sh.getRange(r,ix+1).getDisplayValue();const oc=db_().getSheetByName(OC_CONFIG.SHEET_NAME);if(oc&&oc.getLastRow()>=2){const origins=oc.getRange(2,8,oc.getLastRow()-1,1).getDisplayValues().flat();if(origins.some(v=>normFilialOc_(v)===normFilialOc_(branch)))throw Error('Esta filial possui Ordens de Coleta e veículos vinculados. Remova ou transfira essas ordens antes de apagar a filial.');}}
  }
  sh.deleteRow(r);return{success:true};
}


/* ================= GESTÃO DE SEGUROS =================
 * A aba SEGUROS é provisionada sem sobrescrever colunas ou registros existentes.
 * Cabeçalhos adicionais são acrescentados somente quando não há coluna equivalente.
 */
function normSeguroHeader_(value){
  return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
}
function ensureSegurosSheet_(){
  const ss=db_();
  let sh=ss.getSheetByName('SEGUROS');
  if(!sh)sh=ss.insertSheet('SEGUROS');
  if(sh.getLastColumn()===0){
    sh.getRange(1,1,1,4).setValues([['TRANSPORTADORA','SEGURO','DATA DE INÍCIO','DATA FIM']]);
    sh.setFrozenRows(1);
  }
  const defs=[
    {key:'transportadora',title:'TRANSPORTADORA',aliases:['transportadora','transportador','nomedatransportadora','transportadoraresponsavel']},
    {key:'seguro',title:'SEGURO',aliases:['seguro','tiposeguro','tipodeseguro','modalidadedeseguro']},
    {key:'dataInicio',title:'DATA DE INÍCIO',aliases:['datadeinicio','datainicio','iniciodavigencia','vigenciainicio','inicioseguro']},
    {key:'dataFim',title:'DATA FIM',aliases:['datafim','datadefim','fimdavigencia','vigenciafim','fimseguro']}
  ];
  let last=sh.getLastColumn();
  let headers=last?sh.getRange(1,1,1,last).getDisplayValues()[0]:[];
  const map={};
  defs.forEach(def=>{
    let index=headers.findIndex(h=>def.aliases.includes(normSeguroHeader_(h)));
    if(index<0){
      index=last;
      sh.getRange(1,index+1).setValue(def.title);
      headers.push(def.title);
      last++;
    }
    map[def.key]=index;
  });
  sh.setFrozenRows(1);
  return {sheet:sh,map:map};
}
function parseSeguroDate_(value,label){
  const raw=String(value||'').trim();
  if(!raw)return '';
  const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!match)throw new Error('Informe '+label+' corretamente ou deixe o campo em branco.');
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const date=new Date(year,month-1,day,12,0,0);
  if(date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)throw new Error('A '+label+' informada não é válida.');
  return date;
}
function getRegistrosSeguros(){
  assertRbac_('seguros',null,'read');
  const cfg=ensureSegurosSheet_(),sh=cfg.sheet,map=cfg.map;
  const last=sh.getLastRow();
  if(last<2)return [];
  const values=sh.getRange(2,1,last-1,sh.getLastColumn()).getDisplayValues();
  return values.map((row,i)=>({
    rowNumber:i+2,
    transportadora:String(row[map.transportadora]||''),
    seguro:String(row[map.seguro]||''),
    dataInicio:String(row[map.dataInicio]||''),
    dataFim:String(row[map.dataFim]||'')
  })).filter(r=>r.transportadora||r.seguro||r.dataInicio||r.dataFim);
}
function salvarRegistroSeguro(payload){
  assertRbac_('seguros',null,'write');
  if(!payload)throw new Error('Informe os dados do seguro.');
  const transportadora=String(payload.transportadora||'').trim();
  const tipoRaw=normSeguroHeader_(payload.seguro);
  const seguro=tipoRaw==='seguroproprio'?'Seguro próprio':tipoRaw==='macro'?'Macro':'';
  if(!transportadora)throw new Error('Informe a transportadora.');
  if(transportadora.length>150)throw new Error('O nome da transportadora deve ter até 150 caracteres.');
  if(!seguro)throw new Error('Selecione Seguro próprio ou Macro.');
  const hasInicio=Object.prototype.hasOwnProperty.call(payload,'dataInicio');
  const hasFim=Object.prototype.hasOwnProperty.call(payload,'dataFim');
  const inicio=hasInicio?parseSeguroDate_(payload.dataInicio,'data de início'):undefined;
  const fim=hasFim?parseSeguroDate_(payload.dataFim,'data fim'):undefined;
  if(hasInicio&&hasFim&&inicio&&fim&&fim.getTime()<inicio.getTime())throw new Error('A data fim não pode ser anterior à data de início.');
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try{
    const cfg=ensureSegurosSheet_(),sh=cfg.sheet,map=cfg.map,lastCol=sh.getLastColumn();
    const row=Number(payload.rowNumber||0);
    let rowNumber;
    let values;
    if(row){
      if(!Number.isInteger(row)||row<2||row>sh.getLastRow())throw new Error('Registro de seguro não encontrado.');
      rowNumber=row;
      values=sh.getRange(rowNumber,1,1,lastCol).getValues()[0];
    }else{
      rowNumber=sh.getLastRow()+1;
      values=Array(lastCol).fill('');
    }
    values[map.transportadora]=transportadora;
    values[map.seguro]=seguro;
    // A interface atual solicita somente transportadora e operação.
    // Se uma chamada antiga enviar datas, atualiza-as; se omitir, preserva os valores existentes.
    if(hasInicio)values[map.dataInicio]=inicio;
    if(hasFim)values[map.dataFim]=fim;
    sh.getRange(rowNumber,1,1,lastCol).setValues([values]);
    sh.getRange(rowNumber,map.dataInicio+1,1,1).setNumberFormat('dd/MM/yyyy');
    sh.getRange(rowNumber,map.dataFim+1,1,1).setNumberFormat('dd/MM/yyyy');
    return {success:true,rowNumber:rowNumber};
  }finally{lock.releaseLock();}
}
function excluirRegistroSeguro(rowNumber){
  assertRbac_('seguros',null,'write');
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try{
    const cfg=ensureSegurosSheet_(),sh=cfg.sheet,row=Number(rowNumber);
    if(!Number.isInteger(row)||row<2||row>sh.getLastRow())throw new Error('Registro de seguro não encontrado.');
    sh.deleteRow(row);
    return {success:true};
  }finally{lock.releaseLock();}
}

/* ================================================================
 * ORDEM DE COLETA — leitura de PDF com Gemini e arquivo em Drive
 * Configure GEMINI_API_KEY em Configurações do projeto > Propriedades
 * do script. A chave nunca é enviada ao navegador.
 * ================================================================ */
const OC_CONFIG = {
  SHEET_NAME: 'ORDEM_COLETA_DOCUMENTOS',
  DRIVE_FOLDER: 'Ordens de Coleta - Gestão de Frota',
  MODEL: 'gemini-3.5-flash-lite', // Modelo multimodal de baixa latência, otimizado para extração e leitura de documentos.
  HEADERS: ['ID', 'DATA_IMPORTACAO', 'NOME_ARQUIVO', 'NUMERO_ORDEM', 'DATA_CARREGAMENTO', 'TRANSPORTADOR', 'PLACA_CAVALO', 'FILIAL_ORIGEM', 'FILIAL_DESTINO', 'STATUS', 'DADOS_EXTRAIDOS_JSON', 'URL_PDF', 'FILE_ID', 'STATUS_VEICULO', 'ESTA_NO_PATIO', 'TERMO_ASSINADO', 'VEICULO_ARQUIVADO', 'VEICULO_CARREGADO']
};

function processarOrdemColetaPdf(nomeArquivo, mimeType, base64) {assertRbac_('disponibilidade','ordem-coleta','write');
  const inicio = Date.now();
  if (!nomeArquivo || !base64) throw new Error('Selecione um arquivo PDF válido.');
  if (mimeType !== 'application/pdf') throw new Error('O arquivo precisa estar no formato PDF.');
  if (base64.length > 18000000) throw new Error('PDF muito grande. Envie um arquivo de até aproximadamente 13 MB.');

  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) throw new Error('Chave de IA não configurada. Cadastre GEMINI_API_KEY nas Propriedades do script.');

  const bytes = Utilities.base64Decode(base64);
  const blob = Utilities.newBlob(bytes, 'application/pdf', nomeArquivo);

  // Prompt compacto para reduzir tokens de entrada e priorizar extração objetiva.
  // Mantém todos os campos do formulário; valores ausentes devem ficar vazios.
  const prompt = [
    'Extraia os dados legíveis deste formulário logístico ORDEM DE SERVIÇO 3C da Café 3 Corações.',
    'Responda somente JSON válido, sem markdown. Todos os valores devem ser strings; não invente nem deduza. Preserve a grafia. Campo ausente ou ilegível = string vazia.',
    '{"numero_ordem":"","transportador":"","data_carregamento":"","previsao_chegada_filial_origem":"","filial_origem":"","filial_destino":"","agenda_descarregamento":"","nome_motorista":"","cpf_motorista":"","vinculo_motorista":"","rg_motorista":"","numero_cnh":"","id_3_cargo":"","celular_motorista":"","perfil_cavalo":"","perfil_carreta":"","capacidade_pallets":"","capacidade_toneladas":"","placa_cavalo":"","uf_cavalo":"","placa_carreta_1":"","uf_carreta_1":"","placa_carreta_2":"","uf_carreta_2":"","rastreador":"","quantidade_eixos":"","comprimento_carreta":"","largura_carreta":"","altura_carreta":"","controle_descarregamento":{"chegada_portaria_data":"","chegada_portaria_hora":"","chegada_portaria_responsavel":"","inicio_descarga_data":"","inicio_descarga_hora":"","inicio_descarga_responsavel":"","fim_descarga_data":"","fim_descarga_hora":"","fim_descarga_responsavel":"","saida_portaria_data":"","saida_portaria_hora":"","saida_portaria_responsavel":""},"outros_campos":{}}',
    'Identifique os rótulos: TRANSPORTADOR; DATA DE CARREGAMENTO; PREVISÃO DA CHEGADA NA FILIAL DE ORIGEM; FILIAL DE ORIGEM/DESTINO; AGENDA DE DESCARREGAMENTO; dados do motorista (nome, CPF, vínculo, RG, CNH, ID 3 CARGO, celular); perfil e capacidade do cavalo/carreta; placas e UFs; rastreador; eixos e dimensões da carreta.',
    'Em controle de descarregamento, extraia chegada na portaria, início da descarga, fim da descarga e saída da portaria, cada uma com data, hora e responsável.'
  ].join('\n');

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    OC_CONFIG.MODEL + ':generateContent';

  const payload = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'application/pdf', data: base64 } }] }],
    generationConfig: {
      maxOutputTokens: 1800,
      responseMimeType: 'application/json',
      // Desativa o raciocínio deliberativo para priorizar extração direta de formulário.
      thinkingConfig: { thinkingLevel: 'minimal' }
    }
  };

  console.log('[ORDEM_COLETA] Enviando PDF ao modelo ' + OC_CONFIG.MODEL + ' (' + bytes.length + ' bytes).');
  const inicioChamada = Date.now();
  let response;
  try {
    response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': apiKey },
    payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  } catch (fetchError) {
    console.error('[ORDEM_COLETA] Falha na chamada Gemini após ' + (Date.now() - inicioChamada) + ' ms: ' + fetchError);
    throw new Error('Falha de comunicação com a IA. Verifique a conexão e tente novamente. Detalhe: ' + fetchError.message);
  }
  console.log('[ORDEM_COLETA] Gemini respondeu em ' + (Date.now() - inicioChamada) + ' ms.');

  const status = response.getResponseCode();
  const responseText = response.getContentText();
  if (status < 200 || status >= 300) {
    let detail = responseText;
    try { detail = JSON.parse(responseText).error.message || responseText; } catch (e) {}
    throw new Error('A IA não conseguiu ler o PDF (' + status + '): ' + detail);
  }

  const apiResult = JSON.parse(responseText);
  const candidate = (apiResult.candidates || [])[0] || {};
  if (candidate.finishReason && !['STOP', 'MAX_TOKENS'].includes(candidate.finishReason)) {
    throw new Error('A IA interrompeu a leitura (' + candidate.finishReason + '). Tente novamente com um PDF mais nítido.');
  }
  const parts = (candidate.content || {}).parts || [];
  const responseJson = parts.map(p => p.text || '').join('\n').trim();
  if (!responseJson) throw new Error('A IA não retornou os dados. Verifique se o PDF está legível.');

  let extracted;
  try {
    extracted = JSON.parse(responseJson.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
  } catch (e) {
    throw new Error('A resposta da IA não veio em formato válido. Tente novamente.');
  }

  // O PDF só é arquivado após a extração ter sido concluída com sucesso.
  const folder = getOrCreateOcFolder_();
  const file = folder.createFile(blob);
  return {
    success: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    fileName: nomeArquivo,
    extracted: extracted,
    processingMs: Date.now() - inicio
  };
}
function salvarOrdemColetaDocumento(dados) {assertRbac_('disponibilidade','ordem-coleta','write');
  if (!dados || !dados.fileId || !dados.extracted) {
    throw new Error('Dados da ordem incompletos. Importe e processe o PDF novamente.');
  }
  const file = DriveApp.getFileById(String(dados.fileId));
  const extracted = dados.extracted;
  const filialOrigem = String(extracted.filial_origem || '').trim();
  const sh = getOrCreateOcSheet_();
  const id = Utilities.getUuid();
  const val = key => extracted[key] == null ? '' : String(extracted[key]);

  // A filial só é cadastrada depois da confirmação do usuário ao salvar a ordem.
  const filialResult = filialOrigem
    ? cadastrarFilialOrigemDaOrdem_(filialOrigem)
    : { cadastrada: false, existente: false, nome: '', sheetName: '' };

  sh.appendRow([
    id, new Date(), String(dados.fileName || file.getName()),
    val('numero_ordem'), val('data_carregamento'), val('transportador'), val('placa_cavalo'),
    val('filial_origem'), val('filial_destino'), 'ARQUIVADO', JSON.stringify(extracted),
    file.getUrl(), file.getId(), 'PENDENTE DE CHECKLIST', 'NAO', 'NAO', 'NAO', 'NAO'
  ]);

  return {
    success: true,
    id: id,
    filialOrigem: filialResult,
    message: !filialOrigem
      ? 'Ordem arquivada. O PDF não informou uma filial de origem.'
      : filialResult.existente
        ? 'Ordem arquivada. A filial de origem já estava cadastrada.'
        : 'Ordem arquivada e filial de origem cadastrada na página FILIAIS.'
  };
}

function cadastrarFilialOrigemDaOrdem_(nomeFilial) {
  const nome = String(nomeFilial || '').trim().replace(/\s+/g, ' ');
  if (!nome) return { cadastrada: false, existente: false, nome: '', sheetName: '' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = db_();
    // Usa exclusivamente a aba FILIAIS mostrada na planilha; não confunde com outras abas.
    let sh = ss.getSheetByName('FILIAIS');

    // Se não houver catálogo de filiais, cria uma aba mínima compatível com a página.
    if (!sh) {
      sh = ss.insertSheet('FILIAIS');
      sh.getRange(1, 1).setValue('FILIAL');
      sh.setFrozenRows(1);
    }

    let lastCol = sh.getLastColumn();
    if (lastCol < 1) {
      sh.getRange(1, 1).setValue('FILIAL');
      lastCol = 1;
    }
    let headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    if (!headers.some(h => String(h || '').trim())) {
      sh.getRange(1, 1).setValue('FILIAL');
      headers = ['FILIAL'];
      lastCol = 1;
    }

    let nameCol = headers.findIndex(h => {
      const n = normFilialOc_(h);
      return ['filial', 'nome filial', 'nome da filial', 'unidade', 'nome unidade', 'nome da unidade'].includes(n);
    });
    if (nameCol < 0) {
      nameCol = headers.findIndex(h => {
        const n = normFilialOc_(h);
        return n.includes('filial') || n.includes('unidade');
      });
    }
    if (nameCol < 0) {
      throw new Error('A aba "' + sh.getName() + '" vinculada à página FILIAIS não possui coluna FILIAL/UNIDADE na primeira linha. Nenhuma coluna existente foi alterada.');
    }

    const lastRow = sh.getLastRow();
    if (lastRow >= 2) {
      const values = sh.getRange(2, nameCol + 1, lastRow - 1, 1).getDisplayValues().flat();
      if (values.some(v => normFilialOc_(v) === normFilialOc_(nome))) {
        return { cadastrada: false, existente: true, nome: nome, sheetName: sh.getName() };
      }
    }

    const newRow = new Array(lastCol).fill('');
    newRow[nameCol] = nome;
    sh.appendRow(newRow);
    return { cadastrada: true, existente: false, nome: nome, sheetName: sh.getName() };
  } finally {
    lock.releaseLock();
  }
}

function normFilialOc_(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function listarOrdensColeta() {assertRbac_('disponibilidade','dados','read');
  const sh = getOrCreateOcSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, OC_CONFIG.HEADERS.length).getValues();
  return values.map(r => ({
    id: String(r[0]), importedAt: r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : String(r[1]),
    fileName: String(r[2]), orderNumber: String(r[3]), collectionDate: String(r[4]),
    carrier: String(r[5]), plate: String(r[6]), origin: String(r[7]), destination: String(r[8]),
    status: String(r[9]), extractedJson: String(r[10]), pdfUrl: String(r[11]), fileId: String(r[12]), vehicleStatus: String(r[13] || 'PENDENTE DE CHECKLIST'), inYard: String(r[14] || 'NAO'), termSigned: String(r[15] || 'NAO'), archived: String(r[16] || 'NAO'), loaded: String(r[17] || 'NAO')
  })).reverse();
}


/** Retorna o catálogo de filiais e os veículos associados às ordens pela FILIAL DE ORIGEM. */
function listarFiliaisComVeiculos() {assertRbac_('filiais',null,'read');
  const ss = db_();
  const sh = ss.getSheetByName('FILIAIS');
  if (!sh) throw new Error('A aba FILIAIS não foi encontrada.');
  const lastCol = sh.getLastColumn();
  if (!lastCol) return [];
  const headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  const nameIndex = headers.findIndex(h => {
    const n = normFilialOc_(h);
    return ['filial','nome filial','nome da filial','unidade','nome unidade','nome da unidade'].includes(n) || n.includes('filial') || n.includes('unidade');
  });
  if (nameIndex < 0) throw new Error('A aba FILIAIS precisa ter uma coluna FILIAL ou UNIDADE na primeira linha.');
  const byKey = new Map();
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) {
    const rows = sh.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
    rows.forEach((row, i) => {
      const name = String(row[nameIndex] || '').trim();
      const key = normFilialOc_(name);
      if (!key) return;
      if (!byKey.has(key)) byKey.set(key, {name, rowNumber:i+2, extra:row, vehicles:[]});
    });
  }
  const oc = ss.getSheetByName(OC_CONFIG.SHEET_NAME);
  if (oc && oc.getLastRow() >= 2) {
    const count = Math.min(OC_CONFIG.HEADERS.length, oc.getLastColumn());
    const docs = oc.getRange(2, 1, oc.getLastRow()-1, count).getValues();
    docs.forEach(r => {
      const origin = String(r[7] || '').trim();
      const key = normFilialOc_(origin);
      if (!key) return;
      if (!byKey.has(key)) byKey.set(key, {name:origin, rowNumber:null, extra:[], vehicles:[]});
      let extracted = {};
      try { extracted = JSON.parse(String(r[10] || '{}')); } catch(e) {}
      byKey.get(key).vehicles.push({
        id:String(r[0] || ''), orderNumber:String(r[3] || ''), collectionDate:String(r[4] || ''),
        carrier:String(r[5] || extracted.transportador || ''), plate:String(r[6] || extracted.placa_cavalo || ''),
        fileName:String(r[2] || ''), pdfUrl:String(r[11] || ''), importedAt:r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : String(r[1] || ''),
        extracted:extracted, archived:String(r[16] || 'NAO'), loaded:String(r[17] || 'NAO'), vehicleStatus:String(r[13] || 'PENDENTE DE CHECKLIST'), inYard:String(r[14] || 'NAO'), termSigned:String(r[15] || 'NAO')
      });
    });
  }
  const auth=assertAppAccess_();return Array.from(byKey.values()).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(f=>({...f,vehicles:f.vehicles.filter(v=>{if(auth.isAdmin)return true;const status=String(v.vehicleStatus||'').toUpperCase();let bucket='pendentes';if(status==='LIBERADO')bucket='disponiveis';else if(status==='VEICULO INADEQUADO'||status==='MOTORISTA BLOQUEADO')bucket='bloqueados';if(String(v.inYard||'').toUpperCase()==='SIM'||String(v.termSigned||'').toUpperCase()==='SIM')bucket='termo';if(String(v.loaded||'').toUpperCase()==='SIM')bucket='carregados';if(String(v.archived||'').toUpperCase()==='SIM')bucket='arquivados';return getEffectivePermission_(auth.email,'filiais',rbacBranchId_(f.name),bucket)!=='NENHUM';}).sort((a,b)=>String(b.importedAt).localeCompare(String(a.importedAt)))}));
}

function atualizarStatusVeiculoOrdem(id, status) {assertBranchOrderRbac_(id,'disponiveis','write');
  const allowed = ['LIBERADO','PENDENTE DE CHECKLIST','PENDENTE CADASTRO','PENDENTE TRAFEGUS','VEICULO INADEQUADO','MOTORISTA BLOQUEADO'];
  const value = String(status || '').trim().toUpperCase();
  if (allowed.indexOf(value) < 0) throw new Error('Status de veículo inválido.');
  const sh = getOrCreateOcSheet_();
  const last = sh.getLastRow();
  if (last < 2) throw new Error('Nenhuma Ordem de Coleta encontrada.');
  const ids = sh.getRange(2,1,last-1,1).getDisplayValues().flat();
  const ix = ids.indexOf(String(id));
  if (ix < 0) throw new Error('Veículo/ordem não encontrado.');
  const row = ix + 2;
  sh.getRange(row,14).setValue(value);
  return {success:true,id:String(id),status:value};
}
function atualizarDadosTermoVeiculoOrdem(id, inYard, signed) {assertBranchOrderRbac_(id,'termo','write');
  const yesNo = v => String(v || '').toUpperCase() === 'SIM' ? 'SIM' : 'NAO';
  const sh = getOrCreateOcSheet_();
  const last = sh.getLastRow();
  if (last < 2) throw new Error('Nenhuma Ordem de Coleta encontrada.');
  const ids = sh.getRange(2,1,last-1,1).getDisplayValues().flat();
  const ix = ids.indexOf(String(id));
  if (ix < 0) throw new Error('Veículo/ordem não encontrado.');
  const row = ix + 2;
  sh.getRange(row,15,1,2).setValues([[yesNo(inYard),yesNo(signed)]]);
  return {success:true,id:String(id),inYard:yesNo(inYard),termSigned:yesNo(signed)};
}

function atualizarFlagVeiculoOrdem(id, flag, enabled) {assertBranchOrderRbac_(id,String(flag)==='loaded'?'carregados':'arquivados','write');
  const columns = { archived: 17, loaded: 18 };
  if (!Object.prototype.hasOwnProperty.call(columns, flag)) throw new Error('Ação de veículo inválida.');
  const sh = getOrCreateOcSheet_();
  const last = sh.getLastRow();
  if (last < 2) throw new Error('Nenhuma Ordem de Coleta encontrada.');
  const ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues().flat();
  const ix = ids.indexOf(String(id));
  if (ix < 0) throw new Error('Veículo/ordem não encontrado.');
  const value = enabled ? 'SIM' : 'NAO';
  sh.getRange(ix + 2, columns[flag]).setValue(value);
  return { success: true, id: String(id), flag: flag, value: value };
}

function excluirOrdemColetaDocumento(id) {assertRbac_('disponibilidade','dados','write');
  const sh = getOrCreateOcSheet_();
  const last = sh.getLastRow();
  if (last < 2) throw new Error('Nenhum documento arquivado.');
  const ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues().flat();
  const index = ids.indexOf(String(id));
  if (index < 0) throw new Error('Documento não encontrado.');
  const row = index + 2;
  const fileId = sh.getRange(row, 13).getDisplayValue();
  sh.deleteRow(row);
  // O PDF permanece no Drive por segurança e rastreabilidade; apenas o registro da lista é removido.
  return { success: true, message: 'Registro removido da lista. O PDF original foi preservado no Drive.', fileId: fileId };
}

function getOrCreateOcSheet_() {
  const ss = db_();
  let sh = ss.getSheetByName(OC_CONFIG.SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(OC_CONFIG.SHEET_NAME);
    sh.setFrozenRows(1);
  }
  // Mantém os nomes corretos das 13 colunas da aba técnica criada por este módulo.
  // A ordem das colunas permanece a mesma, então registros existentes não são deslocados.
  sh.getRange(1, 1, 1, OC_CONFIG.HEADERS.length).setValues([OC_CONFIG.HEADERS]);
  sh.getRange(1, 1, 1, OC_CONFIG.HEADERS.length)
    .setFontWeight('bold').setBackground('#c8101e').setFontColor('#ffffff');
  return sh;
}

function getOrCreateOcFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('ORDEM_COLETA_FOLDER_ID');
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); } catch (e) {}
  }
  const folders = DriveApp.getFoldersByName(OC_CONFIG.DRIVE_FOLDER);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(OC_CONFIG.DRIVE_FOLDER);
  props.setProperty('ORDEM_COLETA_FOLDER_ID', folder.getId());
  return folder;
}

/* ================================================================
 * DOCUMENTOS DO MOTORISTA — integração Google Forms
 * Campos separados: CNH, cavalo, carreta 1, carreta 2 e interior do baú.
 * Instale uma única vez executando configurarIntegracaoDocumental().
 * ================================================================ */
const DOC_FORM_CONFIG = {
  FORM_ID: '11Sc4lqkz9LR7LqDdLInk_h4GYZtAjf9hwX8H_OFqYwM',
  SHEET_NAME: 'DOCUMENTOS_VEICULOS',
  RESPONSES_SHEET_NAME: 'Respostas ao formulário 1',
  DRIVE_FOLDER: 'Documentos de Motoristas - Café Três Corações',
  MODEL: 'gemini-2.5-flash',
  HEADERS: ['ID','DATA_ENVIO','PLACA_CAVALO','FILIAL','MOTORISTA','TIPO_DOCUMENTO','NOME_ARQUIVO','URL_ARQUIVO','FILE_ID','DADOS_IA_JSON','STATUS_DOCUMENTO','DETALHE_ANALISE','FORM_RESPONSE_ID'],
  FIELDS: {
    CNH: ['CNH','CARTEIRA NACIONAL DE HABILITACAO','DOCUMENTO CNH','FOTO DA CNH'],
    CAVALO: ['FOTO DA PLACA DO CAVALO','DOCUMENTO PLACA CAVALO'],
    CARRETA_1: ['PLACA DA CARRETA 1','FOTO DA PLACA DA CARRETA 1','PLACA CARRETA 1'],
    CARRETA_2: ['PLACA DA CARRETA 2','FOTO DA PLACA DA CARRETA 2','PLACA CARRETA 2'],
    BAU: ['FOTO DO INTERIOR DO BAU','INTERIOR DO BAU','FOTO INTERNA DO BAU']
  }
};

function configurarIntegracaoDocumental() {assertAdmin_();
  const form = FormApp.openById(DOC_FORM_CONFIG.FORM_ID);
  const ss = db_();
  if (form.getDestinationId() !== ss.getId()) {
    form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  }
  const responseSheet = ss.getSheetByName(DOC_FORM_CONFIG.RESPONSES_SHEET_NAME);
  if (!responseSheet) {
    throw new Error('Não encontrei a aba "' + DOC_FORM_CONFIG.RESPONSES_SHEET_NAME + '" na planilha configurada. Confira o nome exato da guia de respostas.');
  }
  getOrCreateVehicleDocsSheet_();

  // O gatilho é instalado na PLANILHA de respostas. Assim recebemos e.namedValues/e.values,
  // que é exatamente o formato do evento gerado pela guia "Respostas ao formulário 1".
  // Remove gatilhos antigos do mesmo manipulador (inclusive o gatilho direto do Forms)
  // para evitar que uma única resposta seja processada duas vezes.
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'receberEnvioDocumentosForm') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('receberEnvioDocumentosForm').forSpreadsheet(ss).onFormSubmit().create();

  return {success:true, formTitle:form.getTitle(), spreadsheet:ss.getName(), responseSheet:responseSheet.getName(), triggerInstalled:true,
    message:'Integração vinculada diretamente à aba ' + responseSheet.getName() + '. Novos envios serão lidos da planilha.'};
}

function receberEnvioDocumentosForm(e) {
  if (!e) throw new Error('Evento de envio documental inválido.');
  const answers = {};
  let responseId = '';
  let submittedAt = new Date();

  // Compatibilidade com gatilho antigo instalado diretamente no Google Forms.
  if (e.response) {
    const formResponse = e.response;
    formResponse.getItemResponses().forEach(ir => {
      answers[normFilialOc_(ir.getItem().getTitle())] = ir.getResponse();
    });
    responseId = formResponse.getId();
    submittedAt = formResponse.getTimestamp() || submittedAt;
  } else {
    // Gatilho da planilha: namedValues usa os títulos das colunas da guia de respostas.
    if (e.namedValues) {
      Object.keys(e.namedValues).forEach(k => {
        const value = e.namedValues[k];
        answers[normFilialOc_(k)] = Array.isArray(value) ? value.join(', ') : value;
      });
    } else if (e.range) {
      const sh = e.range.getSheet();
      const row = e.range.getRow();
      const headers = sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];
      const values = sh.getRange(row,1,1,sh.getLastColumn()).getDisplayValues()[0];
      headers.forEach((h,i) => answers[normFilialOc_(h)] = values[i]);
      submittedAt = values[0] ? new Date(values[0]) : submittedAt;
    } else if (e.values) {
      const sh = db_().getSheetByName(DOC_FORM_CONFIG.RESPONSES_SHEET_NAME);
      const headers = sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];
      headers.forEach((h,i) => answers[normFilialOc_(h)] = e.values[i]);
      submittedAt = e.values[0] ? new Date(e.values[0]) : submittedAt;
    } else {
      throw new Error('O evento não contém respostas do formulário nem dados da planilha.');
    }
    responseId = e.range ? ('SHEETROW-' + e.range.getRow()) : ('SHEET-' + Utilities.getUuid());
  }

  return processarRespostasDocumentais_(answers, responseId, submittedAt);
}

function processarRespostasDocumentais_(answers, responseId, submittedAt) {
  const placaInformada = docAnswer_(answers, ['PLACA DO CAVALO','PLACA CAVALO','PLACA CAVALO (TRATOR)','CAVALO']);
  if (!placaInformada) throw new Error('Não encontrei a coluna PLACA DO CAVALO na aba de respostas. Verifique o título da pergunta no Google Forms.');

  const vehicle = localizarVeiculoPorPlaca_(placaInformada);
  if (!vehicle) throw new Error('A placa ' + placaInformada + ' não foi encontrada nas Ordens de Coleta. Nenhum documento foi associado.');
  if (!vehicle.branch) throw new Error('A placa foi localizada, mas a Ordem de Coleta não possui FILIAL DE ORIGEM.');
  const branchInfo = localizarFilialDoCatalogo_(vehicle.branch);
  if (!branchInfo) throw new Error('A filial "' + vehicle.branch + '" não está cadastrada na aba FILIAIS.');

  const driver = docAnswer_(answers, ['NOME DO MOTORISTA','MOTORISTA','NOME COMPLETO']);
  const fileFolder = getOrCreateVehicleDocsFolder_();
  const docSheet = getOrCreateVehicleDocsSheet_();
  const jobs = [];

  Object.keys(DOC_FORM_CONFIG.FIELDS).forEach(type => {
    const raw = docAnswer_(answers, DOC_FORM_CONFIG.FIELDS[type]);
    const values = Array.isArray(raw) ? raw : (raw ? String(raw).split(/,\s*(?=https?:\/\/)|\n+/) : []);
    values.forEach(value => {
      const fileIds = extrairIdsArquivoFormulario_(value);
      fileIds.forEach(fileId => {
        try {
          const original = DriveApp.getFileById(fileId);
          const copy = fileFolder.createFile(original.getBlob()).setName(
            normalizarPlacaDoc_(vehicle.plate) + '_' + type + '_' + original.getName()
          );
          jobs.push({type:type, file:copy, reference:vehicle.extracted || {}});
        } catch (err) {
          console.warn('Não foi possível acessar anexo ' + fileId + ': ' + err.message);
        }
      });
    });
  });

  if (!jobs.length) throw new Error('A linha foi recebida da aba "' + DOC_FORM_CONFIG.RESPONSES_SHEET_NAME + '", mas não encontrei links de arquivos nos campos CNH, placas ou foto do baú. Confira se as perguntas são do tipo upload de arquivo e se os links estão acessíveis à conta do Apps Script.');

  const analyses = analisarDocumentosMotoristaEmLote_(jobs);
  const now = submittedAt instanceof Date && !isNaN(submittedAt.getTime()) ? submittedAt : new Date();
  const rows = jobs.map((job, i) => {
    const analysis = analyses[i] || {status:'PENDENTE DE CONFERÊNCIA',detail:'Análise não retornou resultado.',data:{}};
    return [Utilities.getUuid(),now,vehicle.plate,branchInfo.name,driver,job.type,
      job.file.getName(),job.file.getUrl(),job.file.getId(),JSON.stringify(analysis.data || {}),
      analysis.status,analysis.detail,responseId];
  });
  if (rows.length) docSheet.getRange(docSheet.getLastRow()+1,1,rows.length,DOC_FORM_CONFIG.HEADERS.length).setValues(rows);

  return {success:true, plate:vehicle.plate, branch:branchInfo.name,
    documents:jobs.map((job,i)=>({type:job.type,status:(analyses[i]||{}).status,url:job.file.getUrl()})),
    summary:consolidarStatusDocumental_(vehicle.plate)};
}

function extrairIdsArquivoFormulario_(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  // Uma célula de upload do Forms pode conter um ou vários links separados por vírgula/linha.
  const matches = raw.match(/[-\w]{25,}/g) || [];
  return Array.from(new Set(matches));
}
function extrairIdArquivoFormulario_(value) {
  return extrairIdsArquivoFormulario_(value)[0] || '';
}

function docAnswer_(answers, aliases) {
  const keys = Object.keys(answers);
  for (const alias of aliases) {
    const target = normFilialOc_(alias);
    const found = keys.find(k => k === target || k.includes(target) || target.includes(k));
    if (found) return answers[found];
  }
  return '';
}

function localizarVeiculoPorPlaca_(plate) {
  const target = normalizarPlacaDoc_(plate);
  if (!target) return null;
  const sh = db_().getSheetByName(OC_CONFIG.SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return null;
  const count = Math.min(OC_CONFIG.HEADERS.length, sh.getLastColumn());
  const rows = sh.getRange(2,1,sh.getLastRow()-1,count).getValues();
  // A última Ordem de Coleta da placa é a referência mais recente.
  for (let i=rows.length-1;i>=0;i--) {
    const row = rows[i];
    let extracted = {};
    try { extracted = JSON.parse(String(row[10] || '{}')); } catch(err) {}
    const foundPlate = String(row[6] || extracted.placa_cavalo || '').trim();
    if (normalizarPlacaDoc_(foundPlate) === target) {
      return {
        id:String(row[0] || ''), plate:foundPlate.toUpperCase(),
        branch:String(row[7] || extracted.filial_origem || '').trim(),
        extracted:extracted, rowNumber:i+2
      };
    }
  }
  return null;
}

function localizarFilialDoCatalogo_(branchName) {
  const target = normFilialOc_(branchName);
  if (!target) return null;
  const sh = db_().getSheetByName('FILIAIS');
  if (!sh || sh.getLastRow() < 2 || sh.getLastColumn() < 1) return null;
  const headers = sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];
  const ix = headers.findIndex(h => {
    const n = normFilialOc_(h);
    return ['filial','nome filial','nome da filial','unidade','nome unidade','nome da unidade'].includes(n) || n.includes('filial') || n.includes('unidade');
  });
  if (ix < 0) throw new Error('A aba FILIAIS precisa ter uma coluna FILIAL ou UNIDADE na primeira linha.');
  const names = sh.getRange(2,ix+1,sh.getLastRow()-1,1).getDisplayValues().flat();
  for (let i=0;i<names.length;i++) {
    if (normFilialOc_(names[i]) === target) return {name:String(names[i]).trim(),rowNumber:i+2};
  }
  return null;
}

function normalizarPlacaDoc_(v){return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}

function analisarDocumentosMotoristaEmLote_(jobs) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) return jobs.map(() => ({status:'PENDENTE DE CONFERÊNCIA',detail:'GEMINI_API_KEY não configurada; arquivo armazenado para conferência manual.',data:{}}));

  const requests = [];
  const requestIndexes = [];
  const results = jobs.map(() => null);
  jobs.forEach((job,index) => {
    try {
      const blob = job.file.getBlob();
      const mime = blob.getContentType();
      if (!/^image\/(jpeg|png|webp)|application\/pdf$/i.test(mime)) {
        results[index] = {status:'PENDENTE DE CONFERÊNCIA',detail:'Formato não suportado para leitura automática: '+mime,data:{}};
        return;
      }
      const bytes = blob.getBytes();
      if (bytes.length > 12*1024*1024) {
        results[index] = {status:'PENDENTE DE CONFERÊNCIA',detail:'Arquivo acima de 12 MB; revisar manualmente.',data:{}};
        return;
      }
      const ref = job.reference || {};
      const prompt = 'Analise este documento enviado para frota. Tipo esperado: '+job.type+'. Dados de referência da Ordem de Coleta: '+JSON.stringify({placa_cavalo:ref.placa_cavalo,placa_carreta_1:ref.placa_carreta_1,placa_carreta_2:ref.placa_carreta_2,nome_motorista:ref.nome_motorista,numero_cnh:ref.numero_cnh,cpf_motorista:ref.cpf_motorista})+'. Retorne somente JSON: {"tipo_compativel":true,"placa":"","numero_cnh":"","nome":"","cpf":"","parece_interior_bau":false,"legivel":true,"observacao":""}. Não invente dados. Para BAU, verifique apenas se a imagem mostra interior de baú/carroceria de carga. Para CNH, extraia número, nome e CPF. Para placas, extraia a placa visível.';
      const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/'+DOC_FORM_CONFIG.MODEL+':generateContent';
      const payload = {contents:[{parts:[{text:prompt},{inline_data:{mime_type:mime,data:Utilities.base64Encode(bytes)}}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:500,temperature:0}};
      requests.push({url:endpoint,method:'post',contentType:'application/json',headers:{'x-goog-api-key':apiKey},payload:JSON.stringify(payload),muteHttpExceptions:true});
      requestIndexes.push(index);
    } catch(err) {
      results[index] = {status:'PENDENTE DE CONFERÊNCIA',detail:'Falha ao preparar arquivo para análise: '+err.message,data:{}};
    }
  });

  if (requests.length) {
    let responses = [];
    try { responses = UrlFetchApp.fetchAll(requests); }
    catch(err) {
      requestIndexes.forEach(i => results[i] = {status:'PENDENTE DE CONFERÊNCIA',detail:'Falha na análise em lote do Gemini: '+err.message,data:{}});
    }
    responses.forEach((resp,j) => {
      const index = requestIndexes[j];
      try {
        const code = resp.getResponseCode();
        if (code < 200 || code >= 300) throw new Error('Gemini HTTP '+code+': '+resp.getContentText().slice(0,300));
        const result = JSON.parse(resp.getContentText());
        const parts = (((result.candidates || [])[0] || {}).content || {}).parts || [];
        const txt = parts.map(p=>p.text || '').join('').trim();
        const data = JSON.parse(txt.replace(/^```json\s*/i,'').replace(/```$/,'').trim());
        const comparison = compararDocumentoComOrdem_(jobs[index].type,data,jobs[index].reference || {});
        results[index] = {status:comparison.status,detail:comparison.detail,data:data};
      } catch(err) {
        results[index] = {status:'PENDENTE DE CONFERÊNCIA',detail:'Não foi possível concluir a leitura automática: '+err.message,data:{}};
      }
    });
  }
  return results.map(r => r || {status:'PENDENTE DE CONFERÊNCIA',detail:'Análise sem resultado; revisar manualmente.',data:{}});
}

// Mantém compatibilidade com chamadas antigas do projeto.
function analisarDocumentoMotorista_(file, type, reference) {
  return analisarDocumentosMotoristaEmLote_([{file:file,type:type,reference:reference || {}}])[0];
}

function normalizarNomeDoc_(v) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
}

function compararDocumentoComOrdem_(type, data, ref) {
  if(!data.legivel || data.tipo_compativel===false) return {status:'PENDENTE DE CONFERÊNCIA',detail:'Documento ilegível ou tipo de arquivo não confirmado.'};
  let expected='',actual='';
  if(type==='CNH'){
    expected=normalizarPlacaDoc_(ref.numero_cnh);actual=normalizarPlacaDoc_(data.numero_cnh);
    if(expected&&actual&&expected!==actual)return {status:'DIVERGÊNCIA DE DOCUMENTOS',detail:'Número da CNH diferente do registro anterior.'};
    const expectedCpf=normalizarPlacaDoc_(ref.cpf_motorista),actualCpf=normalizarPlacaDoc_(data.cpf);
    if(expectedCpf&&actualCpf&&expectedCpf!==actualCpf)return {status:'DIVERGÊNCIA DE DOCUMENTOS',detail:'CPF da CNH diferente do motorista informado na Ordem de Coleta.'};
    const expectedName=normalizarNomeDoc_(ref.nome_motorista),actualName=normalizarNomeDoc_(data.nome);
    if(expectedName&&actualName&&expectedName!==actualName)return {status:'DIVERGÊNCIA DE DOCUMENTOS',detail:'Nome identificado na CNH diverge do motorista da Ordem de Coleta.'};
    if(expected&&actual)return {status:'DOCUMENTOS OK',detail:'Número da CNH confere com a Ordem de Coleta.'};
    if(expectedCpf&&actualCpf)return {status:'DOCUMENTOS OK',detail:'CPF da CNH confere com a Ordem de Coleta.'};
  }
  if(type==='CAVALO'){expected=normalizarPlacaDoc_(ref.placa_cavalo);actual=normalizarPlacaDoc_(data.placa);}
  if(type==='CARRETA_1'){expected=normalizarPlacaDoc_(ref.placa_carreta_1);actual=normalizarPlacaDoc_(data.placa);}
  if(type==='CARRETA_2'){expected=normalizarPlacaDoc_(ref.placa_carreta_2);actual=normalizarPlacaDoc_(data.placa);if(!expected&&!actual)return {status:'DOCUMENTOS OK',detail:'Carreta 2 não consta na Ordem de Coleta; campo não aplicável.'};}
  if(type==='BAU') return data.parece_interior_bau?{status:'DOCUMENTOS OK',detail:'Imagem identificada como possível interior de baú; conferência visual humana ainda recomendada.'}:{status:'PENDENTE DE CONFERÊNCIA',detail:'A IA não confirmou com segurança o interior do baú.'};
  if(expected&&actual)return expected===actual?{status:'DOCUMENTOS OK',detail:'Dado identificado confere com a Ordem de Coleta.'}:{status:'DIVERGÊNCIA DE DOCUMENTOS',detail:'Dado identificado ('+actual+') diverge do cadastro anterior ('+expected+').'};
  return {status:'PENDENTE DE CONFERÊNCIA',detail:'Não foi possível comparar: dado ausente na imagem ou no registro anterior.'};
}

function getOrCreateVehicleDocsSheet_(){
  const ss=db_();let sh=ss.getSheetByName(DOC_FORM_CONFIG.SHEET_NAME);
  if(!sh){sh=ss.insertSheet(DOC_FORM_CONFIG.SHEET_NAME);sh.setFrozenRows(1);sh.getRange(1,1,1,DOC_FORM_CONFIG.HEADERS.length).setValues([DOC_FORM_CONFIG.HEADERS]);sh.getRange(1,1,1,DOC_FORM_CONFIG.HEADERS.length).setFontWeight('bold').setBackground('#c8101e').setFontColor('#ffffff');}
  return sh;
}
function getOrCreateVehicleDocsFolder_(){const props=PropertiesService.getScriptProperties(),key='VEHICLE_DOCS_FOLDER_ID',saved=props.getProperty(key);if(saved){try{return DriveApp.getFolderById(saved);}catch(e){}}const it=DriveApp.getFoldersByName(DOC_FORM_CONFIG.DRIVE_FOLDER),folder=it.hasNext()?it.next():DriveApp.createFolder(DOC_FORM_CONFIG.DRIVE_FOLDER);props.setProperty(key,folder.getId());return folder;}

function sincronizarRespostasDocumentaisDaPlanilha_(plate) {
  const ss = db_();
  const source = ss.getSheetByName(DOC_FORM_CONFIG.RESPONSES_SHEET_NAME);
  if (!source || source.getLastRow() < 2) return;
  const lastCol = source.getLastColumn();
  const headers = source.getRange(1,1,1,lastCol).getDisplayValues()[0];
  const rows = source.getRange(2,1,source.getLastRow()-1,lastCol).getDisplayValues();
  const docsSheet = getOrCreateVehicleDocsSheet_();
  const existingIds = docsSheet.getLastRow() < 2 ? new Set() : new Set(
    docsSheet.getRange(2,13,docsSheet.getLastRow()-1,1).getDisplayValues().flat().filter(Boolean)
  );
  const target = normalizarPlacaDoc_(plate);
  for (let i=0; i<rows.length; i++) {
    const rowNumber = i + 2;
    const answers = {};
    headers.forEach((h,j) => answers[normFilialOc_(h)] = rows[i][j]);
    const rowPlate = docAnswer_(answers,['PLACA DO CAVALO','PLACA CAVALO','PLACA CAVALO (TRATOR)','CAVALO']);
    if (normalizarPlacaDoc_(rowPlate) !== target) continue;
    const responseKey = 'SHEETROW-' + rowNumber;
    if (existingIds.has(responseKey)) continue;
    const timestamp = rows[i][0] ? new Date(rows[i][0]) : new Date();
    try {
      processarRespostasDocumentais_(answers,responseKey,timestamp);
      existingIds.add(responseKey);
    } catch (err) {
      console.warn('Falha ao importar resposta da linha ' + rowNumber + ' da aba ' + DOC_FORM_CONFIG.RESPONSES_SHEET_NAME + ': ' + err.message);
    }
  }
}

function listarDocumentosVeiculo(plate){assertRbac_('filiais',null,'read');
  // Importa respostas já existentes na guia original do Google Forms, mesmo que o gatilho não tenha rodado.
  sincronizarRespostasDocumentaisDaPlanilha_(plate);
  const target=normalizarPlacaDoc_(plate),sh=getOrCreateVehicleDocsSheet_();if(sh.getLastRow()<2)return {plate:plate,documents:[],summary:'PENDENTE DE CONFERÊNCIA'};
  const rows=sh.getRange(2,1,sh.getLastRow()-1,DOC_FORM_CONFIG.HEADERS.length).getValues().filter(r=>normalizarPlacaDoc_(r[2])===target);
  const latest={};rows.forEach(r=>{const item={id:String(r[0]),date:r[1] instanceof Date?Utilities.formatDate(r[1],Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm'):String(r[1]),type:String(r[5]),name:String(r[6]),url:String(r[7]),status:String(r[10]),detail:String(r[11])};latest[item.type]=item;});
  const required=['CNH','CAVALO','CARRETA_1','CARRETA_2','BAU'];const docs=required.map(type=>{if(type==='CARRETA_2'&&!latest[type]&&!String((localizarVeiculoPorPlaca_(plate)||{}).extracted?.placa_carreta_2||'').trim())return {type:type,status:'NÃO APLICÁVEL',url:'',detail:'A Ordem de Coleta não possui segunda carreta.'};return latest[type]||{type:type,status:'AGUARDANDO ENVIO',url:'',detail:'Documento ainda não recebido.'};});
  const active=docs.filter(d=>d.status!=='NÃO APLICÁVEL');const summary=active.some(d=>d.status==='DIVERGÊNCIA DE DOCUMENTOS')?'DIVERGÊNCIA DE DOCUMENTOS':active.some(d=>d.status==='PENDENTE DE CONFERÊNCIA'||d.status==='AGUARDANDO ENVIO')?'PENDENTE DE CONFERÊNCIA':'DOCUMENTOS OK';
  return {plate:plate,documents:docs,summary:summary};
}
function consolidarStatusDocumental_(plate){return listarDocumentosVeiculo(plate).summary;}
