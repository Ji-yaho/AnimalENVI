/* 공통 헤더·푸터를 모든 페이지에 넣습니다.
   메뉴나 연락처를 바꿀 때는 이 파일만 고치면 모든 페이지에 반영됩니다. */
const LAB = {
  nameKo: "동물환경학연구실",
  nameEn: "Animal Environmental Laboratory",
  univ: "한경국립대학교",
  dept: "동물생명융합학부",                // [예시] 실제 학과명으로 수정
  address: "경기도 안성시 중앙로 327, 한경국립대학교 ○○관 ○○○호", // [예시]
  email: "lab@hknu.ac.kr",                // [예시]
  phone: "031-670-0000",                  // [예시]
  scholar: "https://scholar.google.com/citations?user=_SyYJbUAAAAJ",
  orcid: "https://orcid.org/0000-0002-5759-4108",
};

const MENU = [
  ["index.html", "Home"],
  ["research.html", "Research"],
  ["projects.html", "Projects"],
  ["publications.html", "Publications"],
  ["people.html", "People"],
  ["gallery.html", "Gallery"],
  ["contact.html", "Contact"],
];

(function () {
  const here = location.pathname.split("/").pop() || "index.html";

  const header = document.getElementById("site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <div class="container">
        <a class="brand" href="index.html">
          <strong>${LAB.nameKo}</strong>
          <span>${LAB.nameEn} · ${LAB.univ}</span>
        </a>
        <button class="nav-toggle" aria-label="메뉴 열기">☰</button>
        <nav class="nav">
          ${MENU.map(([href, label]) =>
            `<a href="${href}"${href === here ? ' class="active"' : ""}>${label}</a>`
          ).join("")}
        </nav>
      </div>`;
    const nav = header.querySelector(".nav");
    header.querySelector(".nav-toggle").addEventListener("click", () => nav.classList.toggle("open"));
  }

  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <strong>${LAB.nameKo}</strong><br>
            ${LAB.nameEn}<br>
            ${LAB.univ} ${LAB.dept}<br>
            ${LAB.address}
          </div>
          <div>
            Email: <a href="mailto:${LAB.email}">${LAB.email}</a><br>
            Tel: ${LAB.phone}<br><br>
            <a href="${LAB.scholar}" target="_blank" rel="noopener">Google Scholar</a> · <a href="${LAB.orcid}" target="_blank" rel="noopener">ORCID</a>
          </div>
          <div>
            <a href="publications.html">Publications</a><br>
            <a href="projects.html">Projects</a><br>
            <a href="gallery.html">Gallery</a>
          </div>
        </div>
        <div class="copy">© ${new Date().getFullYear()} ${LAB.nameEn}, ${LAB.univ}. All rights reserved.</div>
      </div>`;
  }

  /* 논문 페이지: data/publications.js (자동 생성) 로 목록·통계·필터를 만듭니다 */
  const pubList = document.getElementById("pub-list");
  const D = window.PUBLICATIONS;
  if (pubList && D) {
    const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("pub-total", D.stats.total);
    set("pub-cites", D.stats.citations);
    set("pub-h", D.stats.h_index);
    set("pub-updated", D.updated);

    const cite = (p) => {
      const authors = p.authors.map((a) => (a.me ? `<b>${esc(a.name)}</b>` : esc(a.name))).join(", ");
      let vol = p.volume ? `, ${esc(p.volume)}` : "";
      if (p.issue) vol += `(${esc(p.issue)})`;
      const pages = p.pages ? `, ${esc(p.pages)}` : "";
      const doi = p.doi ? ` <a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">DOI</a>` : "";
      const cited = p.cited ? ` <span class="cited">· 피인용 ${p.cited}</span>` : "";
      const title = /[.?!]$/.test(p.title) ? p.title : p.title + ".";
      return `${authors}${authors ? " " : ""}(${p.year ?? "-"}). <span class="title">${esc(title)}</span> ` +
             `<span class="venue">${esc(p.venue)}</span>${vol}${pages}.${doi}${cited}`;
    };

    // 연도별 묶음
    const years = [...new Set(D.publications.map((p) => p.year))];
    let n = D.publications.length;
    pubList.innerHTML = years.map((y) => {
      const items = D.publications.filter((p) => p.year === y);
      const start = n; n -= items.length;
      return `<div class="pub-group"><h2 class="pub-year">${y ?? "연도 미상"}</h2>
        <ol class="pubs" reversed start="${start}">
          ${items.map((p) => `<li data-topic="${esc(p.topic)}">${cite(p)}</li>`).join("")}
        </ol></div>`;
    }).join("");

    // 주제 필터 (논문이 있는 주제만 표시)
    const filters = document.querySelector(".filters");
    const count = (t) => D.publications.filter((p) => t === "all" || p.topic === t).length;
    const topics = [{ key: "all", label: "전체" }, ...D.topics].filter((t) => count(t.key) > 0);
    filters.innerHTML = topics.map((t, i) =>
      `<button data-topic="${t.key}"${i === 0 ? ' class="active"' : ""}>${esc(t.label)} (${count(t.key)})</button>`).join("");
    filters.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const t = b.dataset.topic;
      filters.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
      pubList.querySelectorAll(".pubs li").forEach((li) => (li.hidden = !(t === "all" || li.dataset.topic === t)));
      pubList.querySelectorAll(".pub-group").forEach((g) => {
        g.hidden = ![...g.querySelectorAll("li")].some((li) => !li.hidden);
      });
    }));
  }

  /* 갤러리: 사진 클릭 시 크게 보기 */
  const lb = document.querySelector(".lightbox");
  if (lb) {
    document.querySelectorAll(".gallery .ph img").forEach((img) =>
      img.addEventListener("click", () => {
        lb.querySelector("img").src = img.src;
        lb.classList.add("open");
      })
    );
    lb.addEventListener("click", () => lb.classList.remove("open"));
  }
})();
