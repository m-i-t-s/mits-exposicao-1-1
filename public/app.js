/* MITS 1:1 — os SVGs da designer são o layout. Camadas JS: conteúdo e ações. */
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const $$ = q => [...document.querySelectorAll(q)];
  const S = 'http://www.w3.org/2000/svg';
  const mobileQuery = matchMedia('(max-width:740px) and (orientation:portrait)');
  const isMobile = () => mobileQuery.matches;
  const svgName = (part, status) => {
    const mode = state.theme === 'dark' ? 'escuro' : 'claro';
    const suffix = isMobile() ? '-mobile' : '';
    return part === 'capa' ? `expografia-capa-${mode}${suffix}.svg`
      : `expografia-ficha-${status === 'Indisponível' ? 'indisponivel' : 'disponivel'}-${mode}${suffix}.svg`;
  };
  const WORK_COUNT = 13;
  // Coordenadas medidas diretamente nos oito SVGs DEFINITIVOS com 13 posições, 26/11.
  // Todas as variantes (claro/escuro e disponível/indisponível) coincidem.
  // Numeração 1-13. Os centros de 10 a 13 abrangem os dois algarismos.
  const positions = {
    desktop: [
      [1279.56,918.09], [1282.57,813.08], [1221.07,738.22], [1221.15,654.34],
      [1220.44,602.74], [1220.60,550.42], [1220.11,390.72], [1221.10,182.69],
      [1327.40,182.69], [1443.58,182.69], [1560.77,182.69], [1560.77,390.53], [1385.41,390.71]
    ],
    mobile: [
      [218.95,389.27], [220.25,343.82], [193.64,311.42], [193.68,275.13],
      [193.37,252.79], [193.44,230.15], [193.22,161.03], [193.65,71.00],
      [239.65,71.00], [289.94,71.00], [340.65,71.01], [340.65,160.96], [264.76,161.03]
    ]
  };
  function mapPosition(index, mobile, status = 'Disponível') {
    return positions[mobile ? 'mobile' : 'desktop'][index-1] || null;
  }
  const defaultSettings = {curator:'Curadoria de Lara Maia', artists:'Beatriz Lindenberg\nFyodor Pavlov-Andreevich\nAline Setton'};
  const defaultWork = i => ({id:i,artist:'Nome artista',title:'Nome obra',year:'Ano obra',price:'',technique:'Técnica obra',dimensions:'Dimensões obra',status:'Disponível',imageUpdatedAt:null});
  const state = {data:{settings:{...defaultSettings},artworks:Array.from({length:WORK_COUNT},(_,i)=>defaultWork(i+1))},
    active:1,theme:'light',online:false,lastError:null,dialog:null};
  const allowedStatus = new Set(['Disponível','Reservada','Vendida','Indisponível']);
  const work = () => state.data.artworks.find(w => w.id === state.active) || defaultWork(state.active);
  const svgEl = (tag,attrs={}) => {const el=document.createElementNS(S,tag); for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
  const normalize = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  function msg(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(msg.timer);msg.timer=setTimeout(()=>$('#toast').classList.remove('visible'),4000);}
  async function api(path,opts={}){
    let response;
    try {response=await fetch(`/api/${path}`,{cache:'no-store',credentials:'same-origin',...opts});}
    catch{throw Error('Não foi possível conectar ao Netlify.');}
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(body.error||`Erro ${response.status}`);
    return body;
  }
  async function refreshData(){
    try{
      const data=await api('data');
      if(!Array.isArray(data.artworks)||data.artworks.length!==WORK_COUNT)throw Error('Catálogo incompleto.');
      state.data={settings:{...defaultSettings,...data.settings},artworks:data.artworks.map((x,i)=>({...defaultWork(i+1),...x,id:i+1}))};
      state.online=true;state.lastError=null;
      renderCapaContent();renderWork();return true;
    }catch(error){state.online=false;state.lastError=error.message;console.warn('API não disponível:',error.message);return false;}
  }
  async function loadSvg(name,target){
    const response=await fetch(`/assets/${name}?rev=20261126-mapa-13-final`,{cache:'no-store'});
    if(!response.ok)throw Error(`SVG não encontrado: ${name}`);
    const documentSvg=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
    if(documentSvg.querySelector('parsererror'))throw Error(`SVG inválido: ${name}`);
    const svg=document.importNode(documentSvg.documentElement,true);
    // Isolar classes do Illustrator para que as duas telas SVG não disputem .cls-N.
    const prefix=name.includes('capa')?'cap':'ficha';
    svg.querySelectorAll('[class]').forEach(node=>node.setAttribute('class',node.getAttribute('class').split(/\s+/).map(c=>`${prefix}-${c}`).join(' ')));
    svg.querySelectorAll('style').forEach(style=>style.textContent=style.textContent.replace(/\.cls-(\d+)/g,`.${prefix}-cls-$1`));
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    target.replaceChildren(svg);
    return svg;
  }
  function fitText(text,maxWidth,minSize){
    text.dataset.maxWidth=String(maxWidth);text.dataset.minSize=String(minSize);
    const update=()=>{
      if(!text.isConnected || $('#gallery').hidden)return;
      text.style.removeProperty('font-size');
      try{
        const actual=text.getComputedTextLength(), size=parseFloat(getComputedStyle(text).fontSize)||20;
        if(actual>maxWidth&&actual>0)text.style.fontSize=`${Math.max(minSize,size*maxWidth/actual)}px`;
      }catch{}
    };
    requestAnimationFrame(update);
    document.fonts?.ready?.then(()=>requestAnimationFrame(update));
  }
  function changeText(svg,placeholder,value,limit,minSize){
    const target=[...svg.querySelectorAll('text')].find(t=>normalize(t.textContent)===normalize(placeholder));
    if(!target)return;

    target.textContent=String(value??'').trim()||placeholder;
    target.dataset.field=normalize(placeholder);
    target.dataset.baseTransform ||= target.getAttribute('transform')||'';
    target.removeAttribute('textLength');
    target.removeAttribute('lengthAdjust');
    target.style.removeProperty('font-size');

    // Todos os campos da ficha mantêm o tamanho definido no SVG.
    // A diagramação abaixo quebra também técnica e dimensões em linhas,
    // sem reduzir a fonte ou ultrapassar a área da fotografia.
  }
  // Reorganiza SOMENTE os textos editáveis do SVG, sem alterar seus tamanhos.
  // Os espaçamentos originais vêm das coordenadas exportadas do Illustrator.
  function layoutWorkText(svg,mobile){
    if(!svg.isConnected||$('#gallery').hidden)return;
    const fields={};
    for(const text of svg.querySelectorAll('text[data-field]'))fields[text.dataset.field]=text;
    const artist=fields['nome artista'],title=fields['nome obra'];
    if(!artist||!title)return;
    const maxWidth=mobile?126:340;

    function baseTranslate(text){
      const transform=text.dataset.baseTransform||text.getAttribute('transform')||'';
      const match=transform.match(/translate\(\s*([-+\d.]+)[,\s]+([-+\d.]+)/);
      return match?{x:Number(match[1]),y:Number(match[2])}:null;
    }
    function moveText(text,dy){
      if(!text)return;
      const origin=baseTranslate(text);
      if(!origin)return;
      text.setAttribute('transform',`translate(${origin.x} ${+(origin.y+dy).toFixed(3)})`);
    }
    function wrapText(text,lineHeight){
      const content=text.dataset.flowValue||text.textContent.trim();
      text.dataset.flowValue=content;
      text.setAttribute('transform',text.dataset.baseTransform);
      text.replaceChildren();
      const sample=svgEl('tspan',{x:0,y:0});
      text.appendChild(sample);
      const widthOf=str=>{sample.textContent=str;return sample.getComputedTextLength();};
      const lines=[];
      let line='';
      // Permite quebrar também uma palavra excepcionalmente longa.
      function pushWord(word){
        const candidate=line?`${line} ${word}`:word;
        if(widthOf(candidate)<=maxWidth){line=candidate;return;}
        if(line){lines.push(line);line='';}
        if(widthOf(word)<=maxWidth){line=word;return;}
        // Para nomes compostos, respeita a separação natural pelo hífen.
        if(word.includes('-')){
          const parts=word.match(/[^-]+-?|-/g)||[];
          if(parts.length>1){for(const part of parts)pushWord(part);return;}
        }
        for(const letter of Array.from(word)){
          if(line&&widthOf(line+letter)>maxWidth){lines.push(line);line='';}
          line+=letter;
        }
      }
      for(const [i,paragraph] of content.split('\n').entries()){
        if(i>0){lines.push(line);line='';}
        for(const word of paragraph.split(/\s+/).filter(Boolean))pushWord(word);
      }
      lines.push(line);
      text.replaceChildren();
      lines.forEach((value,i)=>{
        const span=svgEl('tspan',{x:0,dy:i?lineHeight:0});
        span.textContent=value;
        text.append(span);
      });
      return Math.max(0,lines.length-1)*lineHeight;
    }
    // Mesmo corpo de fonte definido pela designer, inclusive no mobile.
    const technique=fields['tecnica obra'];
    const dimensions=fields['dimensoes obra'];
    const fontSize=(text,fallback)=>text?(parseFloat(getComputedStyle(text).fontSize)||fallback):fallback;

    // As distâncias originais continuam sendo as do Illustrator.
    // Cada bloco ganha somente o espaço das linhas extras que ele criou.
    const artistExtra=wrapText(artist,fontSize(artist,mobile?17:45)*1.08);
    const titleExtra=wrapText(title,fontSize(title,mobile?15:40)*1.08);
    const techniqueExtra=technique?wrapText(technique,fontSize(technique,mobile?9:21)*1.22):0;
    const dimensionsExtra=dimensions?wrapText(dimensions,fontSize(dimensions,mobile?9:21)*1.22):0;

    moveText(title,artistExtra);
    const beforeTechnical=artistExtra+titleExtra;
    for(const field of ['ano obra','valor','tecnica obra'])moveText(fields[field],beforeTechnical);
    moveText(dimensions,beforeTechnical+techniqueExtra);
    // O selo acompanha a última linha, mas não desloca os elementos da arte.
    const totalExtra=beforeTechnical+techniqueExtra+dimensionsExtra;

    // O status também acompanha o restante do texto, preservando a
    // distância entre técnica, dimensões e o selo da obra.
    const badgeRegion=mobile
      ?{xMin:24,xMax:160,yMin:694,yMax:728}
      :{xMin:85,xMax:340,yMin:663,yMax:726};
    for(const child of [...svg.children]){
      if(['defs','style','text'].includes(child.localName)||child.hasAttribute('data-big-number'))continue;
      if(!['g','path','rect'].includes(child.localName))continue;
      let b;
      try{b=child.getBBox();}catch{continue;}
      if(child.hasAttribute('data-flow-badge') || child.hasAttribute('data-status') ||
        (b.x>=badgeRegion.xMin&&b.x+b.width<=badgeRegion.xMax&&b.y>=badgeRegion.yMin&&b.y+b.height<=badgeRegion.yMax)){
        child.dataset.flowBadge='true';
        child.dataset.flowOrigTransform??=child.getAttribute('transform')||'';
        child.setAttribute('transform',`translate(0 ${totalExtra}) ${child.dataset.flowOrigTransform}`.trim());
      }
    }

    // Se o bloco de texto ficar longo demais para a tela mobile,
    // o rodapé de contato desce sem invadir o status e o SVG ganha altura
    // para a rolagem vertical (sem reduzir nem distorcer nenhum elemento).
    const originalHeight=mobile?844:1080;
    const badgeBottom=mobile?724:716;
    const footerY=mobile?777.3:917;
    const margin=mobile?13:25;
    const footerShift=Math.max(0,Math.ceil(badgeBottom+totalExtra+margin-footerY));
    const footerRegion=mobile
      ?{xMin:20,xMax:370,yMin:772,yMax:820}
      :{xMin:80,xMax:970,yMin:907,yMax:1010};
    for(const child of [...svg.children]){
      if(!['g','path','rect','polyline','polygon'].includes(child.localName))continue;
      let b;try{b=child.getBBox();}catch{continue;}
      if(child.hasAttribute('data-flow-footer') ||
        (b.x>=footerRegion.xMin&&b.x+b.width<=footerRegion.xMax&&b.y>=footerRegion.yMin&&b.y+b.height<=footerRegion.yMax)){
        child.dataset.flowFooter='true';
        child.dataset.footerOrigTransform??=child.getAttribute('transform')||'';
        child.setAttribute('transform',`translate(0 ${footerShift}) ${child.dataset.footerOrigTransform}`.trim());
      }
    }
    const height=originalHeight+footerShift;
    const artboard=svg.closest('.artboard');
    if(artboard)artboard.style.aspectRatio=`${mobile?390:1920} / ${height}`;
    svg.setAttribute('viewBox',`0 0 ${mobile?390:1920} ${height}`);
    // As áreas transparentes de clique acompanham o desenho do rodapé.
    if(mobile){
      for(const btn of document.querySelectorAll('#map-hotspots .map-hit.mobile')){
        const index=Number(btn.dataset.id)-1;
        btn.style.left=`${mapPosition(index+1,true,work().status)[0]/390*100}%`;
        btn.style.top=`${mapPosition(index+1,true,work().status)[1]/height*100}%`;
        btn.style.height=`${30/height*100}%`;
      }
      for(const [selector,start,boxHeight,isFooter] of [
        ['#previous',.917*844,.049*844,true],
        ['#contact',.917*844,.049*844,true],
        ['#next',.917*844,.049*844,true],
        ['#back-home',.025*844,.062*844,false],
        ['#gallery .theme-toggle',.101*844,.055*844,false]
      ]){
        const btn=document.querySelector(selector);
        if(!btn)continue;
        btn.style.top=`${(start+(isFooter?footerShift:0))/height*100}%`;
        btn.style.height=`${boxHeight/height*100}%`;
      }
    }else{
      for(const btn of document.querySelectorAll('#map-hotspots .map-hit.desktop')){
        const index=Number(btn.dataset.id)-1;
        btn.style.top=`${mapPosition(index+1,false,work().status)[1]/height*100}%`;
        btn.style.height=`${70/height*100}%`;
      }
      for(const [selector,start,boxHeight,isFooter] of [
        ['#previous',.849*1080,.075*1080,true],
        ['#contact',.849*1080,.075*1080,true],
        ['#next',.849*1080,.075*1080,true],
        ['#back-home',.053*1080,.11*1080,false],
        ['#gallery .theme-toggle',.888*1080,.08*1080,false]
      ]){
        const btn=document.querySelector(selector);
        if(!btn)continue;
        btn.style.top=`${(start+(isFooter?footerShift:0))/height*100}%`;
        btn.style.height=`${boxHeight/height*100}%`;
      }
    }
  }
  function addPhoto(svg,entry,mobile){
    // O retângulo de referência foi REMOVIDO dos SVGs finais pela designer.
    // Mantemos exatamente a posição e o tamanho anteriores como área
    // invisível de enquadramento, sem pintar fundo nem bordas.
    // Sem fotografia cadastrada, não criamos NENHUM elemento nesta região.
    if(!entry.imageUpdatedAt)return;
    const frame=mobile
      ?{x:167.38,y:479.61,w:194.33,h:242.91}
      :{x:455.67,y:82.33,w:504.33,h:630.42};
    const image=svgEl('image',{
      x:frame.x,y:frame.y,width:frame.w,height:frame.h,
      preserveAspectRatio:'xMidYMid meet',
      'data-artwork-image':String(entry.id)
    });
    image.setAttribute('href',`/api/image/${entry.id}?v=${encodeURIComponent(entry.imageUpdatedAt)}`);
    // A área é transparente. Se a imagem salva não carregar, não exibir
    // placeholder, retângulo preto ou fundo auxiliar no SVG.
    image.addEventListener('error',()=>{
      console.error(`[MITS] A fotografia da obra ${entry.id} não carregou. Verifique /api/image/${entry.id}.`);
      msg(`Foto da obra ${entry.id} indisponível. Confira o envio no painel administrativo.`);
    });
    svg.append(image);
  }
  function addStatus(svg,entry,mobile){
    if(entry.status==='Disponível'||entry.status==='Indisponível')return;
    const bg=state.theme==='dark'?'#000':'#ebebeb';
    const ink=state.theme==='dark'?'#ebebeb':'#000';
    const dims=mobile?{x:26,y:699,w:132,h:22,tx:30,ty:714,size:13}:{x:85,y:663,w:270,h:56,tx:103,ty:706,size:30};
    const group=svgEl('g',{'data-status':'true'});
    group.append(svgEl('rect',{x:dims.x,y:dims.y,width:dims.w,height:dims.h,fill:bg}));
    const t=svgEl('text',{x:dims.tx,y:dims.ty,style:`font-family:PPNeueMontreal-Thin,Arial,sans-serif;font-size:${dims.size}px;fill:${ink}`});t.textContent=entry.status;
    group.append(t);
    const box=svgEl('rect',{x:dims.tx-2,y:mobile?700:669,width:mobile?90:190,height:mobile?17:45,fill:'none',stroke:'#ffff00','stroke-width':mobile?1.8:5});
    group.append(box);svg.append(group);
    requestAnimationFrame(()=>{try{box.setAttribute('width',t.getComputedTextLength()+(mobile?8:18));}catch{}});
  }
  function findMapNumberPaths(svg,num,mobile,status) {
    // Contorna a dependência da ordem de <path> no Illustrator:
    // encontra os algarismos pelas posições dos próprios vetores do SVG.
    const [cx,cy]=mapPosition(num,mobile,status);
    return [...svg.querySelectorAll('path')].filter(path=>{
      if(path.hasAttribute('data-big-number'))return false;
      const b=path.getBBox(), px=b.x+b.width/2, py=b.y+b.height/2;
      const numberShape=b.width>2 && b.width<(mobile?15:35)
        && b.height>(mobile?15:36) && b.height<(mobile?20:42);
      return numberShape && Math.abs(px-cx)<(mobile?15:33)
        && Math.abs(py-cy)<(mobile?11:25);
    });
  }
  function addLargeNumber(svg,num,mobile,status){
    if(num===1)return;
    const bg=state.theme==='dark'?'#000':'#ebebeb';
    const ink=state.theme==='dark'?'#ebebeb':'#000';
    const group=svgEl('g',{'data-big-number':'true'});
    group.append(svgEl('rect',mobile?{x:25,y:474,width:113,height:50,fill:bg}:{x:75,y:68,width:190,height:154,fill:bg}));
    const sources=findMapNumberPaths(svg,num,mobile,status);
    if(sources.length){
      const x0=Math.min(...sources.map(s=>s.getBBox().x));
      const x1=Math.max(...sources.map(s=>s.getBBox().x+s.getBBox().width));
      const y0=Math.min(...sources.map(s=>s.getBBox().y));
      const y1=Math.max(...sources.map(s=>s.getBBox().y+s.getBBox().height));
      const scale=(mobile?42:112)/(y1-y0);
      const destX=mobile?28.5:95;
      const destY=mobile?477:82.33;
      const wrapping=svgEl('g',{transform:`translate(${destX-x0*scale} ${destY-y0*scale}) scale(${scale})`});
      for(const source of sources){
        const clone=source.cloneNode(true);clone.removeAttribute('id');
        [clone,...clone.querySelectorAll('*')].forEach(e=>{
          if(e.matches('path,polygon,rect,text,use')){
            e.style.setProperty('fill',ink,'important');e.style.setProperty('stroke','none','important');
          }
        });wrapping.append(clone);
      }
      group.append(wrapping);
    }else{
      const text=svgEl('text',{x:mobile?28:95,y:mobile?517:192,style:`font-family:PPNeueMontreal-Thin,Arial,sans-serif;font-size:${mobile?49:146}px;fill:${ink}`});text.textContent=String(num);group.append(text);
    }
    svg.append(group);
  }
  function highlightNumber(svg,num,mobile,status){
    if(num===1)return; // A posição 1 já tem seu destaque no SVG original.
    // O contorno foi movido nos novos SVGs; agora é um path (73x73 desktop,
    // 31,59x31,59 mobile), sem necessidade de criar um retângulo adicional.
    const highlight=[...svg.querySelectorAll('path')].find(p=>{
      const b=p.getBBox();
      return mobile
        ? Math.abs(b.x-204.45)<.3 && Math.abs(b.y-373)<.2 && Math.abs(b.width-31.59)<.3 && Math.abs(b.height-31.59)<.3
        : Math.abs(b.x-1246.06)<.3 && Math.abs(b.y-880.5)<.3 && Math.abs(b.width-73)<.3 && Math.abs(b.height-73)<.3;
    });
    if(!highlight)return;
    const [cx,cy]=mapPosition(num,mobile,status);
    const [baseX,baseY]=mapPosition(1,mobile,status);
    const b=highlight.getBBox(),originX=b.x+b.width/2,originY=b.y+b.height/2;
    // Um contorno mais largo envolve os números com dois algarismos (10 a 13).
    const scaleX=num>=10?1.48:1;
    highlight.setAttribute('transform',`translate(${cx-baseX} ${cy-baseY}) translate(${originX} ${originY}) scale(${scaleX} 1) translate(${-originX} ${-originY})`);
  }
  function updateSvgWork(svg,entry){
    const mobile=isMobile(), limit=mobile?126:340;
    changeText(svg,'Nome artista',entry.artist,limit,mobile?8.5:20);
    changeText(svg,'Nome obra',entry.title,limit,mobile?8.5:19);
    changeText(svg,'Ano obra',entry.year,limit,mobile?8:17);
    changeText(svg,'Valor',entry.price||'Valor',limit,mobile?8:17);
    changeText(svg,'Tecnica obra',entry.technique,limit,mobile?7.5:16);
    changeText(svg,'Dimensoes obra',entry.dimensions,limit,mobile?7.5:16);
    addStatus(svg,entry,mobile);
    addLargeNumber(svg,entry.id,mobile,entry.status);
    highlightNumber(svg,entry.id,mobile,entry.status);
    addPhoto(svg,entry,mobile);
    requestAnimationFrame(()=>layoutWorkText(svg,mobile));
    document.fonts?.ready?.then(()=>requestAnimationFrame(()=>layoutWorkText(svg,mobile)));
  }
  async function renderWork(){
    if($('#gallery').hidden)return;
    const entry=work();
    const file=svgName('ficha',entry.status);
    const target=$('#work-art');
    const token=JSON.stringify([file,entry]);
    if(target.dataset.token===token)return;
    target.dataset.token=token;
    try{
      const svg=await loadSvg(file,target);
      if(target.dataset.token!==token)return;
      updateSvgWork(svg,entry);
    }catch(error){target.dataset.token='';console.error(error);msg(error.message);}
    document.title=`${entry.id}. ${entry.artist} — 1:1 | MITS`;
    $('#position').value=String(entry.id);
    $$('.map-hit').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.id)===entry.id)));
  }
  async function renderCapa(){
    const file=svgName('capa');
    const target=$('#home-art');
    if(target.dataset.source===file && target.querySelector('svg'))return;
    target.dataset.source=file;
    try{await loadSvg(file,target);if(target.dataset.source===file)renderCapaContent();}
    catch(error){target.dataset.source='';console.error(error);msg(error.message);}
  }
  function renderCapaContent(){
    const svg=$('#home-art svg');if(!svg)return;
    const cfg=state.data.settings;
    const mobile=isMobile();
    const bg=state.theme==='dark'?'#000':'#ebebeb',ink=state.theme==='dark'?'#ebebeb':'#000';
    svg.querySelectorAll('[data-dynamic-home]').forEach(node=>node.remove());
    const group=svgEl('g',{'data-dynamic-home':'true'});
    if(!mobile){
      const curator=[...svg.querySelectorAll('text')].find(t=>t.textContent.includes('Curadoria')||t.dataset.curator==='true');
      if(curator){curator.dataset.curator='true';curator.textContent=cfg.curator||defaultSettings.curator;}
    } else if((cfg.curator||'')!==defaultSettings.curator){
      // Na versão mobile os créditos viraram contornos; esta camada aparece
      // somente se a equipe alterar a informação via administrador.
      group.append(svgEl('rect',{x:184,y:168,width:198,height:28,fill:bg}));
      const text=svgEl('text',{x:187,y:186,style:`font-family:PPNeueMontreal-Book,Arial,sans-serif;font-size:12px;fill:${ink}`});
      text.textContent=cfg.curator;group.append(text);fitText(text,195,8);
    }
    if((cfg.artists||'').trim()!==(defaultSettings.artists||'').trim()){
      const rect=mobile?{x:184,y:74,width:204,height:70,fill:bg}:{x:67,y:402,width:535,height:170,fill:bg};
      group.append(svgEl('rect',rect));
      const text=svgEl('text',{x:mobile?187:71,y:mobile?91:453,
        style:`font-family:PPNeueMontreal-Book,Arial,sans-serif;font-size:${mobile?12.5:32.5}px;fill:${ink}`});
      (cfg.artists||'').split('\n').slice(0,mobile?4:5).forEach((name,i)=>{
        const span=svgEl('tspan',{x:mobile?187:71,dy:i?(mobile?14:41):0});span.textContent=name;text.append(span);
      });
      group.append(text);
    }
    if(group.children.length)svg.append(group);
  }
  function createHotspots(){
    const host=$('#map-hotspots');
    for(let i=1;i<=WORK_COUNT;i++){
      for(const device of ['desktop','mobile']){
        const mobile=device==='mobile',dims=mobile?[390,844]:[1920,1080];
        const [x,y]=mapPosition(i,mobile);
        const btn=document.createElement('button');btn.className=`map-hit ${device}`;btn.type='button';btn.dataset.id=String(i);
        btn.style.left=`${x/dims[0]*100}%`;btn.style.top=`${y/dims[1]*100}%`;
        btn.style.width=`${(mobile?(i>=10?37:29):(i>=10?95:70))/dims[0]*100}%`;
        btn.style.height=`${(mobile?30:70)/dims[1]*100}%`;
        btn.setAttribute('aria-label',`Ver obra na posição ${i}`);
        btn.addEventListener('click',()=>go(i));host.append(btn);
      }
      const option=document.createElement('option');option.value=String(i);option.textContent=`Obra ${i}`;$('#position').append(option);
    }
  }
  function go(num){const id=((Number(num)-1+WORK_COUNT)%WORK_COUNT)+1;if(location.hash===`#obra-${id}`){state.active=id;renderWork();}else location.hash=`obra-${id}`;}
  function route(){const m=location.hash.match(/^#obra-(1[0-3]|[1-9])$/);$('#home').hidden=!!m;$('#gallery').hidden=!m;if(m){state.active=Number(m[1]);renderWork();}else document.title='1:1 — MITS Galeria';window.scrollTo(0,0);}
  function applyTheme(mode){
    state.theme=mode==='dark'?'dark':'light';
    document.documentElement.classList.toggle('dark',state.theme==='dark');
    document.querySelector('meta[name="theme-color"]').content=state.theme==='dark'?'#000000':'#ebebeb';
    $$('.theme-toggle').forEach(btn=>{btn.title=btn.ariaLabel=state.theme==='dark'?'Ativar modo claro':'Ativar modo escuro';});
    try{localStorage.setItem('mits-theme',state.theme);}catch{}
    renderCapa();$('#work-art').dataset.token='';renderWork();
  }
  function closeDialog(){$('#overlay').hidden=true;$('#login-dialog').hidden=true;$('#editor-dialog').hidden=true;state.dialog=null;document.body.style.overflow='';}
  function showDialog(which){closeDialog();$('#overlay').hidden=false;$(`#${which}-dialog`).hidden=false;state.dialog=which;document.body.style.overflow='hidden';}
  async function openAdmin(){
    if(!state.online && !await refreshData()){msg(`A administração está indisponível: ${state.lastError||'API offline'}. Confira /api/data no Netlify.`);return;}
    try{const {authenticated}=await api('session');if(authenticated){openEditor();return;}}catch{}
    $('#login-form').reset();$('#login-error').hidden=true;showDialog('login');$('#admin-pass').focus();
  }
  function fillWork(){const entry=state.data.artworks[Number($('#position').value)-1]||work();
    for(const k of ['artist','title','year','price','technique','dimensions','status'])$(`#${k}`).value=entry[k]??'';
    $('#photo').value='';$('#remove-photo').checked=false;
    $('#image-note').textContent=entry.imageUpdatedAt?'Esta obra tem uma imagem cadastrada. Se não escolher outra, ela será mantida.':'Nenhuma fotografia cadastrada.';
  }
  function toggleTab(tab){const isWork=tab==='work';$('#edit-work').hidden=!isWork;$('#edit-exhibition').hidden=isWork;
    $('#tab-work').setAttribute('aria-selected',String(isWork));$('#tab-exhibition').setAttribute('aria-selected',String(!isWork));$('#save-message').textContent='';}
  function openEditor(){showDialog('editor');$('#position').value=String(state.active);fillWork();
    $('#curator').value=state.data.settings.curator||'';$('#artists-list').value=state.data.settings.artists||'';toggleTab('work');}
  async function login(event){event.preventDefault();const button=$('#login-form button[type=submit]');button.disabled=true;$('#login-error').hidden=true;
    try{await api('login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:$('#admin-pass').value})});$('#login-form').reset();openEditor();}
    catch(error){$('#login-error').textContent=error.message;$('#login-error').hidden=false;}finally{button.disabled=false;}}
  async function saveWork(event){event.preventDefault();const button=$('#save-work');button.disabled=true;$('#save-message').textContent='Salvando…';
    try{
      const f=new FormData($('#edit-work'));const id=Number(f.get('id'));
      const old=state.data.artworks[id-1];
      let imageUpdatedAt=old.imageUpdatedAt;
      const file=f.get('image');const remove=$('#remove-photo').checked;
      if(file instanceof File && file.size && !remove){
        if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Use JPG, PNG ou WebP.');
        if(file.size>5*1024*1024)throw Error('A imagem deve ter no máximo 5 MB.');
        const upload=new FormData();upload.append('id',String(id));upload.append('image',file);
        const result=await api('upload',{method:'POST',body:upload});imageUpdatedAt=result.imageUpdatedAt;
      }
      const updated={id,artist:String(f.get('artist')||'').trim(),title:String(f.get('title')||'').trim(),
        year:String(f.get('year')||'').trim(),price:String(f.get('price')||'').trim(),
        technique:String(f.get('technique')||'').trim(),dimensions:String(f.get('dimensions')||'').trim(),
        status:String(f.get('status')),imageUpdatedAt:remove?null:imageUpdatedAt,removeImage:remove};
      if(!allowedStatus.has(updated.status))throw Error('Status inválido.');
      const {work:saved}=await api('save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'artwork',work:updated})});
      state.data.artworks[id-1]={...defaultWork(id),...saved};
      $('#save-message').textContent=`Obra ${id} atualizada. Valor: ${saved.price||'(não cadastrado)'}.`;
      fillWork();if(state.active===id){$('#work-art').dataset.token='';renderWork();}
    }catch(error){$('#save-message').textContent=`Não foi possível salvar: ${error.message}`;}
    finally{button.disabled=false;}
  }
  async function saveExhibition(event){event.preventDefault();const button=$('#save-exhibition');button.disabled=true;$('#save-message').textContent='Salvando…';
    try{const settings={curator:$('#curator').value.trim(),artists:$('#artists-list').value.trim()};
      const result=await api('save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'settings',settings})});
      state.data.settings=result.settings;renderCapaContent();$('#save-message').textContent='Exposição atualizada.';
    }catch(error){$('#save-message').textContent=`Não foi possível salvar: ${error.message}`;}finally{button.disabled=false;}
  }
  function init(){
    createHotspots();
    try{applyTheme(localStorage.getItem('mits-theme')||'light');}catch{applyTheme('light');}
    $$('.theme-toggle').forEach(b=>b.addEventListener('click',()=>applyTheme(state.theme==='dark'?'light':'dark')));
    $$('.admin-trigger').forEach(b=>b.addEventListener('click',openAdmin));
    $('#enter').addEventListener('click',()=>go(1));$('#previous').addEventListener('click',()=>go(state.active-1));$('#next').addEventListener('click',()=>go(state.active+1));
    $('#back-home').addEventListener('click',()=>location.hash='inicio');
    $('#overlay').addEventListener('click',e=>{if(e.target===$('#overlay'))closeDialog();});
    $$('[data-close]').forEach(b=>b.addEventListener('click',closeDialog));
    $('#login-form').addEventListener('submit',login);$('#edit-work').addEventListener('submit',saveWork);$('#edit-exhibition').addEventListener('submit',saveExhibition);
    $('#tab-work').addEventListener('click',()=>toggleTab('work'));
    $('#tab-exhibition').addEventListener('click',()=>toggleTab('exhibition'));
    $('#position').addEventListener('change',fillWork);
    $('#logout').addEventListener('click',async()=>{try{await api('logout',{method:'POST'});}catch{}closeDialog();msg('Acesso encerrado.');});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.dialog)closeDialog();if(!state.dialog&&!$('#gallery').hidden){if(e.key==='ArrowLeft')go(state.active-1);if(e.key==='ArrowRight')go(state.active+1);}});
    window.addEventListener('hashchange',route);
    const onViewChange=()=>{$('#home-art').dataset.source='';$('#work-art').dataset.token='';renderCapa();renderWork();};
    if(mobileQuery.addEventListener)mobileQuery.addEventListener('change',onViewChange);else mobileQuery.addListener(onViewChange);
    route();refreshData();
  }
  document.addEventListener('DOMContentLoaded',init);
})();
