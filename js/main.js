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
            Tel: ${LAB.phone}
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

  /* 논문 페이지: 주제별 필터 */
  const filters = document.querySelector(".filters");
  if (filters) {
    const pubs = [...document.querySelectorAll(".pubs li")];
    filters.querySelectorAll("button").forEach((b) => {
      const t = b.dataset.topic;
      const n = t === "all" ? pubs.length : pubs.filter((li) => li.dataset.topic === t).length;
      b.textContent += ` (${n})`;
      b.addEventListener("click", () => {
        filters.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        pubs.forEach((li) => (li.hidden = !(t === "all" || li.dataset.topic === t)));
        document.querySelectorAll(".pub-group").forEach((g) => {
          g.hidden = ![...g.querySelectorAll("li")].some((li) => !li.hidden);
        });
      });
    });
    const total = document.getElementById("pub-total");
    if (total) total.textContent = pubs.length;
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
