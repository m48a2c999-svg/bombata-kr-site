#!/usr/bin/env node
/* =========================================================
   봄바타 코리아 — 상품 상세 페이지·사이트맵·구글 상품 피드 만들기
   - 상품 정보는 assets/products.js 하나에서 읽습니다.
   - 상품·가격·사진을 고친 뒤:  node tools/build-pages.js
   - 만드는 것:
       bags/<slug>/index.html   상품별 상세 페이지 (검색 노출용, 구매는 첫 화면 주문창으로 연결)
       bags/index.html          컬렉션 목록 페이지
       sitemap.xml              전체 주소
       google-merchant.tsv      Google Merchant Center 상품 피드
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BASE = 'https://www.bombata.kr';

// products.js 를 브라우저처럼 읽기
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/products.js'), 'utf8'), ctx);
const SITE = ctx.window.SITE;
const PRODUCTS = ctx.window.PRODUCTS;

// 약관(policy.html)과 같은 배송·반품 조건 — 바뀌면 여기와 policy.html 을 같이 고치세요
const POLICY = {
  freeShipping: SITE.freeShippingOver === 0,
  handlingDays: [1, 3],         // 결제 후 1~3 영업일 내 출고 (약관 제7조)
  transitDays: [1, 2],          // 국내 택배 통상 배송일 (약관에 명시 없음 — 일반적인 택배 기준)
  returnDays: 7,                // 수령 후 7일 이내 (교환·환불 정책)
  returnFee: 6000,              // 단순 변심 왕복 배송비 (고객 부담)
};
// 사전예약 출고 시기: "2027년 2월 중순 순차 출고(예정)" (12/16 이탈리아 출항 · 해상 약 50일) → 2월 20일 기준
const PREORDER_DATE = '2027-02-20';
const isPre = SITE.mode === 'preorder';

const slugOf = p => ({ g100: '100gr', 'nylon-20': 'nylon-2-0' }[p.id] || p.id);
const urlOf = p => `${BASE}/bags/${slugOf(p)}/`;
const imgUrl = f => `${BASE}/img/p/${f}`;
const won = n => n.toLocaleString('ko-KR') + '원';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const titleOf = p => `봄바타 ${p.name} (${p.en}) 노트북 가방`;

function offerLd(p) {
  const o = {
    '@type': 'Offer',
    url: urlOf(p),
    price: p.price,
    priceCurrency: 'KRW',
    itemCondition: 'https://schema.org/NewCondition',
    availability: isPre ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
    seller: { '@type': 'Organization', name: '엘모컴퍼니' },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingRate: { '@type': 'MonetaryAmount', value: POLICY.freeShipping ? 0 : SITE.shippingFee, currency: 'KRW' },
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'KR' },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: POLICY.handlingDays[0], maxValue: POLICY.handlingDays[1], unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: POLICY.transitDays[0], maxValue: POLICY.transitDays[1], unitCode: 'DAY' },
      },
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'KR',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: POLICY.returnDays,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/ReturnShippingFees',
      returnShippingFeesAmount: { '@type': 'MonetaryAmount', value: POLICY.returnFee, currency: 'KRW' },
    },
  };
  if (isPre) o.availabilityStarts = PREORDER_DATE;
  return o;
}
module.exports = { offerLd, PRODUCTS, urlOf, titleOf };

function productLd(p) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: titleOf(p),
    sku: p.code,
    mpn: p.code,
    brand: { '@type': 'Brand', name: 'Bombata' },
    image: p.colors.map(c => imgUrl(c.img)).concat(p.gallery.slice(0, 2).map(imgUrl)),
    description: `${p.tagline}. ${p.story}`,
    color: p.colors.map(c => c.name).join(', '),
    material: p.material.split(' · ')[0],
    size: `${p.dims}, ${p.laptop}`,
    weight: { '@type': 'QuantitativeValue', value: 0.8, unitCode: 'KGM' },
    category: { '@type': 'CategoryCode', inCodeSet: 'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt', codeValue: '101', name: 'Luggage & Bags > Briefcases' },
    offers: offerLd(p),
  };
}
function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };
}

const CSS = `
:root{--paper:#fff;--ivory:#f4f4f2;--ink:#111;--ink2:#5e5e5e;--line:#e6e6e6;
--sans:'Instrument Sans','Pretendard',-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:var(--sans);color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased;line-height:1.6;overflow-x:hidden}
img{display:block;max-width:100%}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.wrap{max-width:1240px;margin:0 auto;padding:0 32px}
.bmark{display:inline-block;vertical-align:middle;height:var(--bh,30px);width:calc(var(--bh,30px) * 5.44);background:url('/img/p/Logo_Bombata_Urbanite_Black.png') no-repeat;background-size:calc(var(--bh,30px) * 10.59) auto;background-position:0 calc(var(--bh,30px) * -.131);font-size:0;color:transparent}
.bmark.w{background-image:url('/img/p/Logo_Bombata_Urbanite_White.png')}
header{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.9);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.hd{display:flex;align-items:center;justify-content:space-between;height:64px}
.logo{display:flex;align-items:center;gap:12px}
.logo small{font-size:10px;letter-spacing:.32em;color:var(--ink2);white-space:nowrap}
.hd nav{display:flex;gap:28px;font-size:14px}
.hd nav a:hover{text-decoration:underline;text-underline-offset:4px}
.crumb{font-size:12px;color:var(--ink2);padding:22px 0 18px;letter-spacing:.02em}
.crumb a:hover{color:var(--ink)}
.crumb span{margin:0 8px;color:#bbb}
.pd{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:64px;align-items:start;padding-bottom:72px}
.main{background:#f6f6f6;aspect-ratio:3/4;overflow:hidden}
.main img{width:100%;height:100%;object-fit:contain}
.thumbs{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:8px}
.thumbs button{background:#f6f6f6;aspect-ratio:3/4;overflow:hidden;outline:1px solid transparent;outline-offset:-1px}
.thumbs button[aria-current=true]{outline-color:var(--ink)}
.thumbs img{width:100%;height:100%;object-fit:cover}
.info{position:sticky;top:96px}
.eyebrow{font-size:11px;letter-spacing:.28em;color:var(--ink2);text-transform:uppercase}
h1{font-size:34px;line-height:1.2;font-weight:600;letter-spacing:-.01em;margin:12px 0 10px;word-break:keep-all}
.tag{font-size:16px;color:var(--ink2);word-break:keep-all}
.price{font-size:24px;font-weight:600;margin:26px 0 6px}
.ship{font-size:13px;color:var(--ink2)}
.pre{margin-top:18px;padding:14px 16px;background:var(--ivory);font-size:13px;line-height:1.7;word-break:keep-all}
.colors{margin:26px 0 8px;font-size:13px}
.colors b{font-weight:600;margin-right:8px}
.chips{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}
.chip{width:34px;height:34px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);position:relative}
.chip[aria-pressed=true]::after{content:"";position:absolute;inset:-5px;border:1px solid var(--ink);border-radius:50%}
.cta{display:flex;align-items:center;justify-content:center;width:100%;height:56px;margin-top:28px;background:var(--ink);color:#fff;font-size:15px;font-weight:600;letter-spacing:.04em}
.cta:hover{background:#333}
.cta2{display:flex;align-items:center;justify-content:center;width:100%;height:50px;margin-top:10px;border:1px solid var(--ink);font-size:14px}
.note{font-size:12px;color:var(--ink2);margin-top:10px;text-align:center}
.spec{margin-top:34px;border-top:1px solid var(--ink);font-size:14px;width:100%;border-collapse:collapse}
.spec th,.spec td{text-align:left;word-break:keep-all;padding:12px 0;border-bottom:1px solid var(--line);vertical-align:top}
.spec th{width:34%;font-weight:500;color:var(--ink2)}
.story{border-top:1px solid var(--line);padding:64px 0;display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}
.story h2{font-size:26px;font-weight:600;line-height:1.35;word-break:keep-all;margin-bottom:18px}
.story p{color:#333;word-break:keep-all;font-size:16px;line-height:1.9}
.story figure{background:var(--ivory);aspect-ratio:1/1;overflow:hidden}
.story figure img{width:100%;height:100%;object-fit:cover}
.looks{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:8px;padding-bottom:64px}
.looks img{width:100%;aspect-ratio:3/4;object-fit:cover;background:var(--ivory)}
.terms{border-top:1px solid var(--line);padding:56px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:40px;font-size:14px;color:#333}
.terms h3{font-size:15px;margin-bottom:10px;color:var(--ink)}
.terms p{word-break:keep-all;line-height:1.8}
.terms a{text-decoration:underline;text-underline-offset:3px}
.more{border-top:1px solid var(--line);padding:56px 0 80px}
.more h2,.list h1{font-size:22px;font-weight:600;margin-bottom:24px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px 16px}
.card .ph{background:#f6f6f6;aspect-ratio:3/4;overflow:hidden}
.card .ph img{width:100%;height:100%;object-fit:contain;transition:transform .5s}
.card:hover .ph img{transform:scale(1.03)}
.card b{display:block;font-weight:600;font-size:15px;margin-top:12px}
.card span{display:block;font-size:13px;color:var(--ink2)}
.card i{display:block;font-style:normal;font-size:14px;margin-top:4px}
.list{padding:8px 0 80px}
.list .lead{color:var(--ink2);margin:-12px 0 32px;word-break:keep-all}
footer{background:#111;color:#a9a191;font-size:12px;line-height:1.9;padding:64px 0 44px}
.ft-top{display:flex;justify-content:space-between;gap:32px;flex-wrap:wrap;padding-bottom:32px;border-bottom:1px solid #2c2a24;margin-bottom:26px}
.ft-links{display:flex;gap:22px;flex-wrap:wrap;color:#e2d9c8;font-size:13px}
.ft-links a:hover{color:#fff}
.ft-biz span{display:inline-block;margin-right:16px}
.ft-biz span b{color:#d9d0bf;font-weight:500;margin-right:6px}
.ft-note{margin-top:20px;color:#77705f}
@media (max-width:900px){
  .wrap{padding:0 18px}
  .pd{grid-template-columns:1fr;gap:28px;padding-bottom:48px}
  .info{position:static}
  h1{font-size:26px}
  .story{grid-template-columns:1fr;gap:28px;padding:44px 0}
  .terms{grid-template-columns:1fr;gap:26px;padding:40px 0}
  .grid{grid-template-columns:repeat(2,1fr)}
  .hd nav{gap:18px;font-size:13px}
  .logo .bmark{--bh:22px!important}.logo small{display:none}
}`;

const HEAD_FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">`;

const HEADER = `<header><div class="wrap hd">
  <a class="logo" href="/" aria-label="봄바타 코리아 홈"><span class="bmark" style="--bh:30px" role="img" aria-label="Bombata">Bombata</span><small>KOREA</small></a>
  <nav><a href="/bags/">컬렉션</a><a href="/#faq">FAQ</a><a href="/policy.html#refund">교환·환불</a></nav>
</div></header>`;

const FOOTER = `<footer><div class="wrap">
  <div class="ft-top">
    <div><span class="bmark w" style="--bh:40px" role="img" aria-label="Bombata">Bombata</span>
      <div style="margin-top:6px;letter-spacing:.3em;font-size:10px">DIRECT IMPORT · KOREA</div></div>
    <div class="ft-links">
      <a href="/policy.html#terms">이용약관</a>
      <a href="/policy.html#privacy"><b style="color:#fff">개인정보처리방침</b></a>
      <a href="/policy.html#refund">교환·환불 정책</a>
      <a href="${esc(SITE.smartstoreHome)}" target="_blank" rel="noopener">네이버 스마트스토어</a>
    </div>
  </div>
  <div class="ft-biz">
    <span><b>상호</b>엘모컴퍼니 (ELMO COMPANY)</span>
    <span><b>대표</b>조승완</span>
    <span><b>사업자등록번호</b>108-18-93619</span>
    <span><b>통신판매업신고</b>제2026-서울동작-1363호 <a href="https://www.ftc.go.kr/bizCommPop.do?wrkr_no=1081893619" target="_blank" rel="noopener" style="text-decoration:underline">사업자정보 확인</a></span><br>
    <span><b>주소</b>서울특별시 동작구 상도로 410, 2층 (상도동)</span>
    <span><b>고객센터</b>02-3482-2701 (평일 10:00–17:00)</span>
    <span><b>이메일</b>did418@naver.com</span>
    <span><b>개인정보보호책임자</b>조승완</span>
  </div>
  <div class="ft-note">Bombata® 및 관련 상표의 권리는 Extreme Design srl(이탈리아)에 있습니다. 상품 이미지 © Extreme Design srl. 엘모컴퍼니는 한국 수입·판매를 담당합니다.<br>© 2026 ELMO COMPANY. All rights reserved.</div>
</div></footer>`;

function card(p) {
  return `<a class="card" href="/bags/${slugOf(p)}/"><div class="ph"><img src="/img/p/${p.colors[0].img}" alt="${esc(titleOf(p))} ${esc(p.colors[0].name)}" loading="lazy" width="1800" height="3000"></div>
  <b>${esc(p.name)} <small style="font-weight:400;color:var(--ink2)">${esc(p.en)}</small></b><span>${esc(p.tagline)}</span><i>${won(p.price)}</i></a>`;
}

function page(p) {
  const url = urlOf(p);
  const title = `${titleOf(p)} | 봄바타`;
  // Naver Search Advisor flags descriptions over 80 chars
  const descLong = `${p.tagline}. 봄바타 ${p.name} 노트북 가방, ${p.colors.length}가지 색상 · ${won(p.price)} · 무료배송`;
  const desc = [...descLong].length <= 80 ? descLong : `봄바타 ${p.name}(${p.en}) 14~16인치 노트북 가방, ${p.colors.length}가지 색상 · ${won(p.price)} · 무료배송`;
  const thumbs = p.colors.map((c, i) => ({ src: c.img, alt: `${titleOf(p)} ${c.name}`, ci: i }))
    .concat(p.gallery.filter(g => !p.colors.some(c => c.img === g)).slice(0, Math.max(0, 5 - p.colors.length)).map(g => ({ src: g, alt: `${titleOf(p)} 디테일` })));
  const others = PRODUCTS.filter(o => o.id !== p.id);
  const storyImg = p.looks[0] || p.matImg;
  const looks = p.looks.slice(1, 4);
  const crumbs = [['홈', `${BASE}/`], ['컬렉션', `${BASE}/bags/`], [`${p.name} (${p.en})`, url]];
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="봄바타 코리아">
<meta property="og:title" content="${esc(titleOf(p))}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/img/meta/${p.colors[0].img.replace(/\.webp$/, '.jpg')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
${HEAD_FONTS}
<script type="application/ld+json">${JSON.stringify([productLd(p), breadcrumbLd(crumbs)])}</script>
<style>${CSS}</style>
</head>
<body>
${HEADER}
<main class="wrap">
  <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a><span>/</span><a href="/bags/">컬렉션</a><span>/</span>${esc(p.name)}</nav>
  <section class="pd">
    <div>
      <div class="main"><img id="mainImg" src="/img/p/${p.colors[0].img}" alt="${esc(titleOf(p))} ${esc(p.colors[0].name)}" width="1800" height="3000"></div>
      <div class="thumbs">${thumbs.map((t, i) => `<button type="button" data-src="/img/p/${t.src}" data-alt="${esc(t.alt)}"${t.ci != null ? ` data-ci="${t.ci}"` : ''} aria-label="${esc(t.alt)}" aria-current="${i === 0}"><img src="/img/p/${t.src}" alt="" loading="lazy"></button>`).join('')}</div>
    </div>
    <div class="info">
      <div class="eyebrow">Bombata · ${esc(p.en)}${p.badge ? ' · ' + esc(p.badge) : ''}</div>
      <h1>${esc(titleOf(p))}</h1>
      <p class="tag">${esc(p.tagline)}</p>
      <div class="price">${won(p.price)}</div>
      <div class="ship">${POLICY.freeShipping ? '무료배송' : '배송비 ' + won(SITE.shippingFee)} · 제주·도서산간 추가 비용이 있을 수 있습니다</div>
      ${isPre ? `<div class="pre"><b>사전예약 상품</b> · ${esc(SITE.preorderNotice)}.<br>결제 순서대로 출고하며, 출고 전에는 언제든 전액 환불됩니다.</div>` : ''}
      <div class="colors"><b>색상</b><span id="colorName">${esc(p.colors[0].name)}</span>
        <div class="chips">${p.colors.map((c, i) => `<button type="button" class="chip" style="background:${c.hex}" data-ci="${i}" data-src="/img/p/${c.img}" data-name="${esc(c.name)}" data-alt="${esc(titleOf(p) + ' ' + c.name)}" aria-label="${esc(c.name)}" aria-pressed="${i === 0}"></button>`).join('')}</div>
      </div>
      <a class="cta" id="buy" href="/#p-${p.id}">${isPre ? '사전예약 구매하기' : '구매하기'}</a>
      <a class="cta2" href="/bags/">다른 소재 보기</a>
      <p class="note">구매하기를 누르면 봄바타 코리아 주문창이 열립니다</p>
      <table class="spec"><tbody>
        <tr><th>소재</th><td>${esc(p.material)}</td></tr>
        <tr><th>사이즈</th><td>${esc(p.size)} 노트북용</td></tr>
        <tr><th>외형</th><td>${esc(p.dims)}</td></tr>
        <tr><th>노트북 수납부</th><td>${esc(p.laptop)}</td></tr>
        <tr><th>무게</th><td>${esc(p.weight)}</td></tr>
        <tr><th>구성</th><td>본체 + 동일 컬러 숄더 스트랩</td></tr>
        <tr><th>디자인</th><td>이탈리아 (Extreme Design srl, Prato)</td></tr>
        <tr><th>제조국</th><td>중국</td></tr>
        <tr><th>품번</th><td>${esc(p.code)}</td></tr>
      </tbody></table>
    </div>
  </section>
  <section class="story">
    <div><div class="eyebrow">Story</div><h2>${esc(p.tagline)}</h2><p>${esc(p.story)}</p></div>
    <figure><img src="/img/p/${storyImg}" alt="${esc(titleOf(p))} ${p.looks[0] ? '착용 모습' : '소재 디테일'}" loading="lazy"></figure>
  </section>
  ${looks.length ? `<section class="looks" style="--n:${looks.length}">${looks.map(l => `<img src="/img/p/${l}" alt="${esc(titleOf(p))} 착용 모습" loading="lazy">`).join('')}</section>` : ''}
  <section class="terms">
    <div><h3>배송</h3><p>${POLICY.freeShipping ? '전 상품 무료배송.' : ''} 재고 상품은 결제 후 ${POLICY.handlingDays[0]}~${POLICY.handlingDays[1]} 영업일 안에 출고합니다.${isPre ? ' 사전예약 상품은 ' + esc(SITE.preorderNotice) + '입니다. 이탈리아에서 배로 들여오는 일정이라 실제 출고일은 문자로 다시 안내드립니다.' : ''}</p></div>
    <div><h3>교환·반품</h3><p>상품 수령 후 ${POLICY.returnDays}일 이내 고객센터로 접수해 주세요. 단순 변심은 왕복 배송비 ${won(POLICY.returnFee)}을 부담하시고, 불량·오배송은 회사가 부담합니다. <a href="/policy.html#refund">교환·환불 정책</a></p></div>
    <div><h3>정품·A/S</h3><p>엘모컴퍼니가 이탈리아 제조사 Extreme Design srl과 직접 거래해 정식 수입한 제품입니다. 교환·반품·A/S는 국내 고객센터(02-3482-2701)에서 직접 처리합니다.</p></div>
  </section>
  <section class="more">
    <h2>다른 소재도 보기</h2>
    <div class="grid">${others.slice(0, 4).map(card).join('')}</div>
  </section>
</main>
${FOOTER}
<script>
(function(){
  var main=document.getElementById('mainImg'),name=document.getElementById('colorName');
  var thumbs=[].slice.call(document.querySelectorAll('.thumbs button')),chips=[].slice.call(document.querySelectorAll('.chip'));
  function show(src,alt,ci){main.src=src;main.alt=alt;
    thumbs.forEach(function(t){t.setAttribute('aria-current',t.dataset.src===src)});
    if(ci!=null){chips.forEach(function(c){c.setAttribute('aria-pressed',c.dataset.ci===String(ci))});name.textContent=chips[ci].dataset.name;}}
  thumbs.forEach(function(t){t.addEventListener('click',function(){show(t.dataset.src,t.dataset.alt,t.dataset.ci)})});
  chips.forEach(function(c){c.addEventListener('click',function(){show(c.dataset.src,c.dataset.alt,c.dataset.ci)})});
})();
</script>
</body>
</html>
`;
}

function listPage() {
  const url = `${BASE}/bags/`;
  const title = '봄바타 노트북 가방 컬렉션 | 봄바타 코리아';
  const desc = '이탈리아 봄바타(Bombata) 14~16인치 노트북 가방 7종. 패딩·벨루토·테디·트위드 등 패브릭 소재, 무료배송 · 본사 직수입.';
  const itemList = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: '봄바타 노트북 가방 컬렉션',
    itemListElement: PRODUCTS.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(p), name: titleOf(p) })),
  };
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="봄바타 코리아">
<meta property="og:title" content="봄바타 노트북 가방 컬렉션">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/assets/og.jpg?v=2">
<meta name="theme-color" content="#ffffff">
${HEAD_FONTS}
<script type="application/ld+json">${JSON.stringify([itemList, breadcrumbLd([['홈', `${BASE}/`], ['컬렉션', url]])])}</script>
<style>${CSS}</style>
</head>
<body>
${HEADER}
<main class="wrap list">
  <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a><span>/</span>컬렉션</nav>
  <h1>봄바타 노트북 가방 컬렉션</h1>
  <p class="lead">이탈리아 프라토에서 디자인한 진짜 패브릭 노트북 가방 ${PRODUCTS.length}종. 모두 14~16인치 노트북이 들어가고, 같은 색 숄더 스트랩이 함께 들어 있습니다. ${isPre ? esc(SITE.preorderNotice) + '.' : ''}</p>
  <div class="grid">${PRODUCTS.map(card).join('')}</div>
</main>
${FOOTER}
</body>
</html>
`;
}

function sitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`${BASE}/`, `${BASE}/bags/`, ...PRODUCTS.map(urlOf), `${BASE}/policy.html`];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
}

// Google Merchant Center 피드 (탭 구분). 색상별 한 줄, 같은 모델은 item_group_id 로 묶음
function merchantFeed() {
  const cols = ['id', 'item_group_id', 'title', 'description', 'link', 'image_link', 'additional_image_link', 'availability', 'availability_date', 'price', 'condition', 'brand', 'mpn', 'color', 'material', 'google_product_category', 'product_type', 'shipping'];
  const clean = s => String(s).replace(/[\t\r\n]+/g, ' ');
  const rows = [cols.join('\t')];
  for (const p of PRODUCTS) {
    for (const c of p.colors) {
      const r = {
        id: `${p.code}-${c.key}`,
        item_group_id: p.code,
        title: `봄바타 ${p.name} 노트북 가방 14~16인치 – ${c.name}`,
        description: `${p.tagline}. ${p.story} 크기 ${p.dims}, ${p.laptop} 노트북 수납. 이탈리아 디자인(Designed in Italy), 한국 공식 수입 봄바타 코리아.`,
        link: urlOf(p),
        image_link: `${BASE}/img/meta/${c.img.replace(/\.webp$/, '.jpg')}`,
        additional_image_link: p.gallery.slice(0, 3).map(imgUrl).join(','),
        availability: isPre ? 'preorder' : 'in_stock',
        availability_date: isPre ? `${PREORDER_DATE}T00:00:00+09:00` : '',
        price: `${p.price} KRW`,
        condition: 'new',
        brand: 'Bombata',
        mpn: p.code,
        color: c.name,
        material: p.material.split(' · ')[0],
        google_product_category: 'Luggage & Bags > Briefcases',
        product_type: '가방 > 노트북 가방',
        shipping: `KR:::${POLICY.freeShipping ? 0 : SITE.shippingFee} KRW`,
      };
      rows.push(cols.map(k => clean(r[k])).join('\t'));
    }
  }
  return rows.join('\n') + '\n';
}

if (require.main === module) {
  for (const p of PRODUCTS) {
    const dir = path.join(ROOT, 'bags', slugOf(p));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(p));
  }
  fs.writeFileSync(path.join(ROOT, 'bags', 'index.html'), listPage());
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap());
  fs.writeFileSync(path.join(ROOT, 'google-merchant.tsv'), merchantFeed());
  console.log(`상품 페이지 ${PRODUCTS.length}개 + 컬렉션 목록 + sitemap.xml + google-merchant.tsv 생성`);
}
