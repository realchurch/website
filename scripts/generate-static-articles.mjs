/* Generate bilingual static content from the existing, shared article data.
 * Node built-ins only; no network, deploy, dependency install, or root legacy overwrite.
 * All validation and rendering happen before writes. Run from any working directory.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { articles } from '../js/data/articles.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://jonginchoi.com';
const PID = SITE + '/#person';
const langs = ['ko', 'en'];
const template = (lang, type) => fs.readFileSync(path.join(root, 'scripts/templates', lang + '-' + type + '.html.tmpl'), 'utf8');
const escape = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const json = value => JSON.stringify({'@context':'https://schema.org','@graph':value},null,2).replaceAll('</','<\\/');
const absolute = (l,f) => SITE + (l === 'ko' && f === 'index.html' ? '/' : '/' + l + '/' + f);
const special = {1:'beings-in-heaven',2:'caregiving-war',3:'gray-rhino-moon',4:'9-blessings-old-age'};
const number = a => {
  const m = /^article([1-9]\d*)$/.exec(a.id);
  if (!m) throw new Error('Invalid article id: ' + a.id);
  return Number(m[1]);
};
const filename = a => 'article-' + (special[number(a)] || number(a)) + '.html';
const topics = [
  ['well-dying','웰다잉과 죽음 준비','Well-dying and end-of-life',[43,37,38,39,40,41]],
  ['suicide-prevention','자살 예방과 교회 돌봄','Suicide prevention and pastoral care',[30,31,32,33,34,35,36]],
  ['worship','예배와 교회','Worship and church',[25,26,27,28,29]],
  ['aging','노년과 커뮤니케이션','Aging and communication',[20,21,22,23,24,4]],
  ['caregiving','간병과 돌봄','Caregiving',[15,16,17,18,19,2]],
  ['stewardship','청지기와 재정','Stewardship and finances',[10,11,12,13,14,42]],
  ['faith','천국과 신앙','Heaven and faith',[5,6,7,8,9,1]],
  ['crisis','위기와 사회','Crisis and society',[3]]
];
const sorted = [...articles].sort((a,b)=>number(b)-number(a));
if (new Set(sorted.map(filename)).size !== sorted.length) throw new Error('Duplicate article URL');
for (const a of sorted) {
  if (topics.filter(t=>t[3].includes(number(a))).length !== 1) throw new Error('Assign exactly one topic to '+a.id);
  for (const l of langs) for (const k of ['title','excerpt','author','date','content'])
    if (typeof a[l]?.[k] !== 'string' || !a[l][k].trim()) throw new Error('Missing '+l+'/'+a.id+'/'+k);
}
const group = a => topics.find(t=>t[3].includes(number(a)));
const authorRef = () => ({'@id':PID});
const label = (l,t) => t[l==='ko'?1:2];
function iso(s) {
  let m = /^(\d{4})년\s*(\d+)월\s*(\d+)일$/.exec(s);
  let y,mo,d;
  if (m) [,y,mo,d]=m;
  else {
    m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(s);
    if (!m) return null;
    const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
    y=m[3];mo=months.indexOf(m[1])+1;d=m[2];if(!mo)return null;
  }
  const result=[String(y),String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
  const dt=new Date(result+'T00:00:00Z');
  return Number.isFinite(dt.valueOf())&&dt.toISOString().slice(0,10)===result?result:null;
}
const tagDate=(s,cls='')=>iso(s)?`<time${cls?' class="'+cls+'"':''} datetime="${iso(s)}">${escape(s)}</time>`:`<span${cls?' class="'+cls+'"':''}>${escape(s)}</span>`;
function shared(l) {
  const source=fs.readFileSync(path.join(root,l,'about.html'),'utf8');
  const m=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(source);
  if(!m)throw new Error('Missing profile graph: '+l);
  const graph=JSON.parse(m[1])['@graph'];
  const p=graph.find(n=>n['@id']===PID && n['@type']==='Person');
  const w=graph.find(n=>n['@id']===SITE+'/#website' && n['@type']==='WebSite');
  if(!p||!w)throw new Error('Missing stable Person/WebSite nodes');
  return [p,w];
}
function page(l,f,title,description,kind='WebPage') {
  const u=absolute(l,f);
  return {'@type':kind,'@id':u+'#webpage',url:u,name:title,description,inLanguage:l,isPartOf:{'@id':SITE+'/#website'},about:authorRef()};
}
function substitute(t, data) {
  return t.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>{
    if(!Object.hasOwn(data,k))throw new Error('Missing template token '+k);
    return data[k];
  });
}
const output = new Map();
for (const l of langs) {
  const ko=l==='ko', author=ko?'최종인 목사':'Rev. Choi Jong-in', common=shared(l);
  for (const a of sorted) {
    const f=filename(a), t=a[l], topic=group(a), date=iso(t.date), u=absolute(l,f);
    const historical=topic[0]==='suicide-prevention';
    const description=historical?(ko?`최종인 목사의 ${date?date.slice(0,4)+'년 ':''}목회적 칼럼. 자살 예방과 교회의 돌봄에 관한 글이며 당시의 사회적 맥락을 반영합니다.`:`A ${date?date.slice(0,4)+' ':''}pastoral column by Rev. Choi Jong-in on suicide prevention and church care, reflecting its publication context.`):t.excerpt;
    const duplicate=sorted.filter(b=>b[l].title===t.title).length>1;
    const displayTitle=t.title+(duplicate&&date?' ('+date+')':'');
    const title=displayTitle+' | '+author;
    const graphPage=page(l,f,t.title,description);graphPage.mainEntity={'@id':u+'#article'};
    const article={'@type':'BlogPosting','@id':u+'#article',headline:t.title,description,author:authorRef(),inLanguage:l,mainEntityOfPage:{'@id':u+'#webpage'},url:u,articleSection:label(l,topic)};
    if(date)article.datePublished=date;
    // Published source uses h3 without h2 on some pages. Promote only in that case.
    const content=/<h2\b/i.test(t.content)?t.content:t.content.replace(/<(\/?)[hH]3(?=[\s>])/g,'<$1h2');
    const related=sorted.filter(b=>b!==a&&group(b)===topic).slice(0,2);
    const relatedHtml=`<h2>${ko?'관련 칼럼':'Related articles'}</h2>`+(related.length?`<ul>${related.map(b=>`<li><a href="${filename(b)}">${escape(b[l].title)}</a></li>`).join('')}</ul>`:'')+`<a href="articles.html#${topic[0]}">${escape(label(l,topic))} ${ko?'칼럼 목록':'articles'}</a>`;
    const note=historical?`<p class="source-note">${ko?'이 글은 발표 당시의 목회적 칼럼이며, 통계와 제도는 이후 달라졌을 수 있습니다.':'This is a pastoral column from its original publication period. Statistics and policies may have changed.'}</p>`:'';
    output.set(l+'/'+f,substitute(template(l,'article'),{
      TITLE:escape(title),SOCIAL_TITLE:escape(duplicate?title:t.title),HEADLINE:escape(t.title),
      DESCRIPTION:escape(description),KEYWORDS:escape([author,label(l,topic),t.title].join(', ')),
      URL:u,KO_URL:absolute('ko',f),EN_URL:absolute('en',f),X_DEFAULT_URL:absolute('ko',f),OTHER_PATH:'/'+(ko?'en':'ko')+'/'+f,
      SCHEMA:json([...common,graphPage,article]),BYLINE:`<a href="about.html">${escape(t.author)}</a> | ${tagDate(t.date)}`,
      NOTE:note,CONTENT:content,RELATED:relatedHtml
    }));
  }
  const listUrl=absolute(l,'articles.html'),pageTitle=ko?'칼럼 & 묵상':'Articles & Reflections';
  const listDesc=ko?'신앙, 신학, 돌봄 사역, 그리스도인의 삶에 관한 최종인 목사의 칼럼 모음.':'Articles and reflections by Rev. Choi Jong-in on Christian faith, theology, caregiving, and ministry.';
  const entries=[];
  const groups=topics.map(topic=>{
    const cards=sorted.filter(a=>group(a)===topic).map(a=>{
      const t=a[l],f=filename(a), title=t.title+(sorted.filter(b=>b[l].title===t.title).length>1?' ('+t.date+')':'');
      entries.push({'@type':'ListItem',position:entries.length+1,url:absolute(l,f),name:title});
      return `<article class="article-item">
        ${tagDate(t.date,'article-date')}
        <h3 class="article-title"><a href="${f}">${escape(title)}</a></h3>
        <p class="article-excerpt">${escape(t.excerpt)}</p>
        <a href="${f}" class="read-more">${ko?'전체 읽기':'Read Full Article'} →</a>
      </article>`;
    });
    return `<section id="${topic[0]}" class="topic-group"><h2 class="topic-heading">${escape(label(l,topic))}</h2>${cards.join('\n')}</section>`;
  });
  output.set(l+'/articles.html',substitute(template(l,'articles'),{
    SCHEMA:json([...common,page(l,'articles.html',pageTitle,listDesc,'CollectionPage'),{'@type':'ItemList','@id':listUrl+'#list',itemListElement:entries}]),
    TOPIC_NAV:topics.map(t=>`<a href="#${t[0]}">${escape(label(l,t))}</a>`).join(''),ARTICLE_LIST:groups.join('\n')
  }));
}
// Canonical sitemap from all actual bilingual pages AND newly generated pages.
// Validate both translations and the eight original book slugs before writing anything.
const originals=['hospice-guide','luke-end-of-life','christian-spirituality','dementia-worship','cancer-church','welldying-coaching','daniel-confidence','elder-care-ethics'];
const pathsByLang=Object.fromEntries(langs.map(l=>[l,new Set([
  ...fs.readdirSync(path.join(root,l)).filter(f=>f.endsWith('.html') && f!=='article.html'),
  ...[...output.keys()].filter(p=>p.startsWith(l+'/')).map(p=>p.split('/')[1])
])]));
for (const l of langs) {
  for (const f of pathsByLang[l]) if(!pathsByLang[l==='ko'?'en':'ko'].has(f))throw new Error('Missing bilingual peer for '+l+'/'+f);
  for(const f of originals)if(!pathsByLang[l].has('book-'+f+'.html'))throw new Error('Missing original book URL: '+l+'/'+f);
  for(const f of pathsByLang[l])if(f.startsWith('article-')&&!output.has(l+'/'+f))throw new Error('Stale article without source data: '+l+'/'+f);
}
const sitemap=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
for(const f of [...pathsByLang.ko].sort())for(const l of langs){
  sitemap.push('  <url>',`    <loc>${absolute(l,f)}</loc>`,...['ko','en','x-default'].map(a=>`    <xhtml:link rel="alternate" hreflang="${a}" href="${absolute(a==='x-default'?'ko':a,f)}"/>`),'  </url>');
}
sitemap.push('</urlset>','');
output.set('sitemap.xml',sitemap.join('\n'));
let changed=0;
for(const [relative,contents] of output){
  const target=path.join(root,relative);
  if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')===contents)continue;
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,contents);changed++;
}
console.log(`Generated ${sorted.length} KO + ${sorted.length} EN articles, 2 lists, ${pathsByLang.ko.size*2} canonical URLs including ${[...pathsByLang.ko].filter(f=>f.startsWith('book-')).length*2} book URLs; ${changed} files changed.`);
