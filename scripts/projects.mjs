export function projectDirectory({sponsors={},banner=[],projects}, logos, {esc,link,showMetadata=true}) {
  const sponsorMarks=banner.map(id=>{
    const {file,width,height}=logos[id];
    return '<li class="sponsor-cell" data-sponsor="'+esc(id)+'"><img src="/brand/sponsors/'+esc(file)+'" width="'+width+'" height="'+height+'" alt="'+esc(sponsors[id])+' ('+esc(id)+')"></li>';
  }).join('');
  const strip=banner.length?`<section class="sponsor-banner" aria-labelledby="sponsor-heading">
    <div class="sponsor-bar"><h2 id="sponsor-heading">Past grant sponsors</h2>
      <button class="sponsor-toggle" type="button" aria-label="Pause sponsor scrolling" hidden>Pause</button></div>
    <div class="sponsor-window"><div class="sponsor-track"><ul class="sponsor-list">${sponsorMarks}</ul></div></div>
  </section>`:'';
  const entries=projects.map(p=>`<article class="grant-entry${showMetadata?'':' grant-entry-wide'}" aria-labelledby="${esc(p.id)}">
    ${showMetadata?`<div class="grant-meta">${p.period||p.category?'<span class="grant-period">'+esc(p.period||p.category)+'</span>':''}
      ${p.sponsors?.length?'<span class="grant-sponsors">'+p.sponsors.map(id=>'<abbr title="'+esc(sponsors[id])+'">'+esc(id)+'</abbr>').join(' · ')+'</span>':''}</div>`:''}
    <div class="grant-copy"><h3 id="${esc(p.id)}">${esc(p.title)}</h3><p>${esc(p.description)}</p>
      ${p.links?.length?'<ul class="grant-links" aria-label="Sources for '+esc(p.title)+'">'+p.links.map(l=>'<li>'+link(l.url,l.label)+'</li>').join('')+'</ul>':''}</div>
  </article>`).join('');
  return strip+'<section class="grant-list" aria-labelledby="research-projects"><h2 id="research-projects">Research projects <span>'+projects.length+'</span></h2>'+entries+'</section>'+
    (banner.length?'<script type="module" src="/assets/sponsor-banner.js"></script>':'');
}
