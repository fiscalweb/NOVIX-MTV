const API = "https://archive.org/advancedsearch.php";
const META = "https://archive.org/metadata/";
const audio = document.getElementById("audioPlayer");
const grid = document.getElementById("trackGrid");
const statusLine = document.getElementById("musicStatus");
const favoritesGrid = document.getElementById("favoritesGrid");
const favoritesEmpty = document.getElementById("favoritesEmpty");
const loadMoreBtn = document.getElementById("loadMore");
let tracks = [];
let offset = 0;
let currentQuery = "music";
let currentIndex = -1;
let isLoading = false;
let favorites = JSON.parse(localStorage.getItem("novixMtvFavorites") || "[]");

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clean = value => Array.isArray(value) ? value[0] : (value || "");
function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
function formatTime(seconds){if(!Number.isFinite(seconds))return "0:00";return Math.floor(seconds/60)+":"+String(Math.floor(seconds%60)).padStart(2,"0");}
function saveFavorites(){localStorage.setItem("novixMtvFavorites",JSON.stringify(favorites));renderFavorites();}
function isFavorite(track){return favorites.some(x=>x.identifier===track.identifier && x.file===track.file);}
function cardHTML(track,index){const liked=isFavorite(track);return `<article class="track-card"><div class="track-cover">${track.cover?`<img src="${escapeHtml(track.cover)}" alt="" loading="lazy" onerror="this.remove()">`:"♫"}</div><div class="track-title" title="${escapeHtml(track.title)}">${escapeHtml(track.title)}</div><div class="track-artist">${escapeHtml(track.artist || "Artista não informado")}</div><div class="track-actions"><button class="small-play" data-play="${index}" aria-label="Reproduzir ${escapeHtml(track.title)}">▶</button><button class="heart-btn ${liked?"liked":""}" data-fav="${index}" aria-label="Favoritar">♥</button></div><div class="track-source">Internet Archive · <a href="${escapeHtml(track.source)}" target="_blank" rel="noopener">ver origem</a></div></article>`;}
function renderTracks(){if(!tracks.length){grid.innerHTML='<div class="empty-results">Nenhuma música carregada ainda. Faça uma busca por um estilo ou artista.</div>';return;}grid.innerHTML=tracks.map(cardHTML).join("");}
function renderFavorites(){favoritesGrid.innerHTML=favorites.map((t,i)=>cardHTML(t,i)).join("");favoritesEmpty.hidden=favorites.length>0;if(!favorites.length)favoritesGrid.innerHTML="";}
async function searchArchive(query,append=false){
  if(isLoading)return;isLoading=true;currentQuery=query;statusLine.textContent="Buscando músicas disponíveis...";loadMoreBtn.hidden=true;
  if(!append){tracks=[];offset=0;renderTracks();}
  try{
    const params=new URLSearchParams({q:`(${query}) AND mediatype:audio`,fl:"identifier,title,creator,licenseurl,year",rows:"16",page:String(Math.floor(offset/16)+1),output:"json",sort:"downloads desc"});
    const response=await fetch(`${API}?${params}`);
    if(!response.ok)throw new Error("Não foi possível consultar o catálogo.");
    const data=await response.json();const docs=data.response?.docs||[];
    if(!docs.length){statusLine.textContent="Não encontramos resultados para essa busca.";isLoading=false;return;}
    const results=await Promise.all(docs.map(async doc=>{
      try{
        const r=await fetch(META+encodeURIComponent(doc.identifier));if(!r.ok)return null;
        const meta=await r.json();const filesList=meta.files||[];
        const file=filesList.find(f=>/\.mp3$/i.test(f.name||"") && !f.name.toLowerCase().includes("sample"));
        if(!file)return null;
        const license=String(meta.metadata?.licenseurl||doc.licenseurl||"");
        const title=clean(meta.metadata?.title)||clean(doc.title)||doc.identifier;
        const creator=clean(meta.metadata?.creator)||clean(doc.creator)||"Artista não informado";
        const coverFile=filesList.find(f=>/\.(jpg|jpeg|png)$/i.test(f.name||"") && /cover|thumb/i.test(f.name));
        return {identifier:doc.identifier,title,artist:creator,file:file.name,source:`https://archive.org/details/${encodeURIComponent(doc.identifier)}`,url:`https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(file.name).replace(/%2F/g,"/")}`,license,cover:coverFile?`https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(coverFile.name).replace(/%2F/g,"/")}`:""};
      }catch(e){return null;}
    }));
    const usable=results.filter(Boolean);
    tracks=append?tracks.concat(usable):usable;
    renderTracks();
    statusLine.textContent=usable.length?`${usable.length} faixa(s) encontradas com arquivo MP3 disponível. Confira a licença na página de origem antes de reutilizar.`:"Encontramos itens, mas nenhum arquivo MP3 direto estava disponível. Tente outra busca.";
    offset+=16;loadMoreBtn.hidden=docs.length<16;
  }catch(error){statusLine.textContent="Não foi possível carregar o catálogo agora. Confira sua conexão e tente novamente.";console.error(error);}
  isLoading=false;
}
function playTrack(index,list=tracks){const track=list[index];if(!track)return;audio.src=track.url;audio.play().then(()=>{document.getElementById("nowTitle").textContent=track.title;document.getElementById("nowArtist").textContent=track.artist;document.getElementById("miniCover").textContent="♫";document.getElementById("playPauseBtn").textContent="Ⅱ";currentIndex=tracks.findIndex(t=>t.identifier===track.identifier&&t.file===track.file);}).catch(()=>toast("Este áudio não pôde ser reproduzido. Tente outra faixa."));}
function toggleFavorite(index,list=tracks){const track=list[index];if(!track)return;if(isFavorite(track)){favorites=favorites.filter(x=>!(x.identifier===track.identifier&&x.file===track.file));toast("Removida dos favoritos.");}else{favorites.push(track);toast("Adicionada aos favoritos!");}saveFavorites();renderTracks();}
grid.addEventListener("click",e=>{const p=e.target.closest("[data-play]"),f=e.target.closest("[data-fav]");if(p)playTrack(Number(p.dataset.play));if(f)toggleFavorite(Number(f.dataset.fav));});
favoritesGrid.addEventListener("click",e=>{const p=e.target.closest("[data-play]"),f=e.target.closest("[data-fav]");if(p)playTrack(Number(p.dataset.play),favorites);if(f)toggleFavorite(Number(f.dataset.fav),favorites);});
document.getElementById("searchForm").addEventListener("submit",e=>{e.preventDefault();const q=document.getElementById("searchInput").value.trim();if(q)searchArchive(q);});
document.querySelectorAll("[data-query]").forEach(b=>b.addEventListener("click",()=>{document.getElementById("searchInput").value=b.dataset.query;searchArchive(b.dataset.query);document.getElementById("musicas").scrollIntoView({behavior:"smooth"});}));
document.querySelectorAll("[data-genre]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-genre]").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");searchArchive(b.dataset.genre==="music"?"music":b.dataset.genre);}));
loadMoreBtn.addEventListener("click",()=>searchArchive(currentQuery,true));
document.getElementById("videoSearchForm").addEventListener("submit",e=>{e.preventDefault();const q=document.getElementById("videoSearchInput").value.trim();if(!q)return;const url="https://www.youtube.com/results?search_query="+encodeURIComponent(q+" videoclipe oficial");document.getElementById("videoSearchResult").innerHTML=`<a href="${url}" target="_blank" rel="noopener">Abrir resultados de “${escapeHtml(q)}” no YouTube ↗</a>`;});
function youtubeId(raw){try{const u=new URL(raw);if(u.hostname==="youtu.be")return u.pathname.slice(1);if(u.hostname.includes("youtube.com")){if(u.pathname==="/watch")return u.searchParams.get("v");if(u.pathname.startsWith("/embed/")||u.pathname.startsWith("/shorts/"))return u.pathname.split("/")[2];}}catch(e){}return null;}
document.getElementById("embedForm").addEventListener("submit",e=>{e.preventDefault();const id=youtubeId(document.getElementById("youtubeUrl").value.trim());if(!id||!/^[\w-]{11}$/.test(id)){toast("Cole um link válido de vídeo do YouTube.");return;}document.getElementById("youtubeFrame").src="https://www.youtube-nocookie.com/embed/"+id;document.getElementById("videoPlayerWrap").hidden=false;document.getElementById("videoPlayerWrap").scrollIntoView({behavior:"smooth",block:"center"});});
document.getElementById("artistForm").addEventListener("submit",e=>{e.preventDefault();const q=document.getElementById("artistInput").value.trim();if(q)document.getElementById("artistResult").innerHTML=`<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q+" artista músicas oficiais")}">Pesquisar músicas e vídeos de ${escapeHtml(q)} ↗</a>`;});
document.getElementById("lyricsForm").addEventListener("submit",e=>{e.preventDefault();const q=document.getElementById("lyricsInput").value.trim();if(q)document.getElementById("lyricsResult").innerHTML=`<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(q+" letra da música")}">Pesquisar letra de ${escapeHtml(q)} ↗</a>`;});
document.getElementById("playPauseBtn").addEventListener("click",()=>{if(!audio.src){toast("Escolha uma música primeiro.");return;}if(audio.paused){audio.play();document.getElementById("playPauseBtn").textContent="Ⅱ";}else{audio.pause();document.getElementById("playPauseBtn").textContent="▶";}});
document.getElementById("nextBtn").addEventListener("click",()=>{if(tracks.length)playTrack((currentIndex+1+tracks.length)%tracks.length);});
document.getElementById("prevBtn").addEventListener("click",()=>{if(tracks.length)playTrack((currentIndex-1+tracks.length)%tracks.length);});
audio.addEventListener("timeupdate",()=>{document.getElementById("progress").value=audio.duration?(audio.currentTime/audio.duration)*100:0;document.getElementById("currentTime").textContent=formatTime(audio.currentTime);document.getElementById("duration").textContent=formatTime(audio.duration);});
document.getElementById("progress").addEventListener("input",e=>{if(audio.duration)audio.currentTime=(Number(e.target.value)/100)*audio.duration;});
audio.addEventListener("ended",()=>{if(tracks.length)playTrack((currentIndex+1+tracks.length)%tracks.length);});
document.getElementById("menuToggle").addEventListener("click",()=>document.querySelector(".desktop-nav").classList.toggle("open"));
document.querySelectorAll(".desktop-nav a").forEach(a=>a.addEventListener("click",()=>document.querySelector(".desktop-nav").classList.remove("open")));
renderFavorites();
searchArchive("music");
