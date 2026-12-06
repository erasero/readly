/* 도움말: 헤더의 도움말 버튼을 누르면 페이지별 이용 가이드를 패널로 띄운다 */
(() => {
  const GUIDES = {
    home: {
      title: "홈",
      desc: "하고 싶은 일을 골라 바로 시작해요.",
      steps: [
        "색상 변환, 텍스트 변환, 글쓰기 가이드 중 필요한 카드를 골라요.",
        "카드를 누르면 그 기능의 첫 화면으로 이동해요.",
        "언제든 왼쪽 위 Readly 로고를 누르면 홈으로 돌아와요."
      ],
      buttons: [
        ["색상 변환", "색각 유형에 맞게 이미지와 동영상의 색을 바꿔요."],
        ["텍스트 변환", "글꼴과 간격을 바꾸고 소리로 읽어 줘요."],
        ["글쓰기 가이드", "직접 쓴 글의 맞춤법과 띄어쓰기를 고쳐 줘요."]
      ],
      tips: ["모든 화면 오른쪽 위의 도움말에서 그 화면의 사용법을 볼 수 있어요."]
    },
    "color-upload": {
      title: "파일 업로드",
      desc: "사진이나 동영상을 올리고, 내 색각 유형에 맞게 바꿀 수 있어요.",
      steps: [
        "바꾸고 싶은 사진이나 동영상을 올려요.",
        "내 색각 유형을 골라요.",
        "변환하기를 눌러 결과 화면으로 이동해요."
      ],
      buttons: [
        ["파일 선택", "기기에 저장된 사진이나 동영상을 불러와요."],
        ["변환하기", "올린 사진이나 동영상의 색을 고른 색각 유형에 맞게 바꿔요."]
      ],
      tips: [
        "이미지는 JPG(JPEG) 또는 PDF 형식을 지원해요.",
        "동영상은 MP4 형식을 지원해요."
      ],
      faq: [["파일이 올라가지 않아요", "지원하는 파일 형식인지 확인해 주세요."]]
    },
    "image-result": {
      title: "이미지 변환 결과",
      desc: "보정된 이미지를 원본과 비교하고 저장해요.",
      steps: [
        "위쪽 '적용된 유형'이 내가 고른 색각 유형(적색·녹색·청색 계열)인지 확인해요.",
        "원본 사진과 변환 사진을 보며 보정 전후의 색 차이를 비교해요.",
        "마음에 들면 오른쪽 위 '다운로드'를 눌러 이미지로 저장해요."
      ],
      buttons: [
        ["다운로드", "변환된 이미지를 '원본파일명-readly-converted.png' 파일로 저장해요."],
        ["다른 파일 올리기", "업로드 화면으로 돌아가 새 이미지나 동영상을 골라요."],
        ["업로드로 돌아가기", "이전 화면으로 이동해 색각 유형을 다시 골라요."]
      ],
      tips: [
        "색각 유형(Protan·Deutan·Tritan)은 결과 화면에서 바꿀 수 없어요. 업로드 화면에서 바꿔 주세요.",
        "변환된 이미지는 손실 없는 PNG 형식으로 저장돼서 화질이 선명해요."
      ],
      faq: [["다른 색각 유형을 적용하고 싶어요", "'업로드로 돌아가기'를 눌러 유형을 다시 고른 뒤 변환하기를 눌러 주세요."]]
    },
    "video-result": {
      title: "동영상 변환 결과",
      desc: "보정된 동영상을 재생하며 비교하고 저장해요.",
      steps: [
        "첫 장면과 위쪽 '적용된 유형'을 확인한 뒤 재생 버튼을 눌러요.",
        "재생 중이나 일시정지 상태에서 '원본'과 '변환'을 눌러 보정 효과를 비교해요.",
        "다 봤으면 오른쪽 위 '다운로드'를 눌러 변환된 MP4 동영상을 저장해요."
      ],
      buttons: [
        ["재생 / 일시정지", "왼쪽 아래 버튼으로 동영상을 재생하거나 멈춰요."],
        ["원본 / 변환", "원본 영상과 보정된 영상을 바로바로 바꿔 보며 비교해요."],
        ["재생 위치 슬라이더", "원하는 시간으로 재생 위치를 옮겨요."],
        ["다운로드", "변환된 동영상을 '원본파일명-readly-converted.mp4' 파일로 저장해요."],
        ["다른 파일 올리기 / 업로드로 돌아가기", "업로드 화면으로 이동해 다른 파일을 올리거나 색각 유형을 바꿔요."]
      ],
      tips: [
        "다운로드를 누르면 영상을 끝까지 재생하지 않아도 빠르게 MP4 파일로 저장돼요.",
        "특정 장면에서 '원본'과 '변환'을 번갈아 누르면 색 차이를 자세히 비교할 수 있어요."
      ],
      faq: [
        ["다른 색각 유형을 적용하고 싶어요", "'업로드로 돌아가기'를 눌러 유형을 다시 고른 뒤 변환하기를 눌러 주세요."],
        ["다운로드가 되지 않아요", "고속 변환(WebCodecs) 기능을 지원하는 최신 Chrome 또는 Edge 브라우저를 이용해 주세요."]
      ]
    },
    "text-upload": {
      title: "텍스트 입력",
      desc: "파일을 올리거나 글을 직접 입력할 수 있어요.",
      steps: [
        "파일을 올리거나 읽고 싶은 글을 직접 입력해요.",
        "변환을 눌러 읽기 화면으로 이동해요."
      ],
      buttons: [
        ["파일 선택", "기기에 저장된 파일을 불러와요."],
        ["변환", "입력한 글을 읽기 화면에 보여 줘요."]
      ],
      keys: [[["Ctrl", "V"], "복사한 글 붙여넣기"], [["Ctrl", "A"], "입력한 글 전체 선택"]],
      tips: [
        "파일이 잘 올라가면 성공 안내 메시지가 나와요.",
        "파일이 없어도 글을 직접 입력해서 쓸 수 있어요.",
        "PC, 태블릿, 휴대폰 어디서나 쓸 수 있어요."
      ],
      faq: [
        ["파일이 올라가지 않아요", "지원하는 파일 형식인지 확인해 주세요."],
        ["변환이 되지 않아요", "입력 칸이 비어 있지 않은지 확인해 주세요."]
      ]
    },
    "text-result": {
      title: "텍스트 변환 결과",
      desc: "읽기 편하게 바꾼 글을 보고, 소리로 들어요.",
      steps: [
        "글꼴, 자간, 행간을 내 눈에 편하게 맞춰요.",
        "읽기 가이드를 켜고, 지금 읽는 문장과 단어를 따라가며 읽어요.",
        "소리로 듣기를 누르면 지금 단어부터 읽어 줘요.",
        "필요하면 PDF 다운로드로 저장해요."
      ],
      keys: [[["↑", "↓"], "앞 문장 / 뒤 문장"], [["←", "→"], "앞 단어 / 뒤 단어"], [["Space"], "소리로 듣기 / 일시정지"]],
      buttons: [
        ["텍스트 추가", "새로운 글을 입력하는 화면으로 가요. (최대 1,000자)"],
        ["PDF 다운로드", "바꾼 글을 PDF로 저장해요. 헷갈리는 글자 강조는 켜져 있으면 함께 저장되고, 읽기 가이드와 현재 단어 표시는 저장되지 않아요."],
        ["글꼴", "변환 글꼴(영어 OpenDyslexic, 한글 Noto Sans KR)과 기본 글꼴 중에서 골라요."],
        ["자간 / 행간", "글자 사이, 줄 사이 간격을 넓히거나 좁혀요."],
        ["헷갈리는 글자 강조", "b·d·p·q, ㅂ·ㅍ처럼 헷갈리기 쉬운 글자에 색을 입혀요."],
        ["읽기 가이드", "지금 읽는 문장만 선명하게, 나머지는 흐리게 보여 줘요."],
        ["현재 단어 표시", "지금 읽는 단어에 파란 상자를 그려요. 읽기 가이드가 켜져 있을 때만 쓸 수 있어요."],
        ["소리로 듣기", "글을 읽어 줘요. 읽는 중에 누르면 멈추고, 다시 누르면 멈춘 단어부터 읽어요."],
        ["앞 문장 / 뒤 문장 (위·아래 버튼)", "지금 읽는 문장을 옮겨요."],
        ["앞 단어 / 뒤 단어 (왼쪽·오른쪽 버튼)", "지금 읽는 단어를 옮겨요. 문장 끝에서는 다음 문장으로 넘어가요."],
        ["속도", "읽어 주는 빠르기를 바꿔요."]
      ],
      tips: [
        "버튼 배치가 키보드 방향키와 같아요. 위아래는 문장, 양옆은 단어예요.",
        "읽는 중에 문장이나 단어를 옮기면, 옮긴 곳부터 다시 읽어 줘요.",
        "단어 상자 없이 문장만 보고 싶으면 현재 단어 표시만 꺼요."
      ],
      faq: [
        ["이동 버튼이 흐려서 안 눌려요", "읽기 가이드를 켜 주세요. 단어 버튼은 현재 단어 표시도 켜야 해요."],
        ["화살표 키가 안 먹어요", "슬라이더나 입력 칸 바깥을 한 번 클릭한 뒤 눌러 주세요."],
        ["PDF에 글자 색이 안 나와요", "인쇄 창의 '설정 더보기'에서 '배경 그래픽'을 체크해 주세요."]
      ]
    },
    writing: {
      title: "글쓰기 가이드",
      desc: "문장 단위로 쓰고 맞춤법을 고치며 글을 쉽게 쓸 수 있어요.",
      steps: [
        "입력 칸에 쓸 문장을 입력해요. (최대 200자)",
        "맞춤법 교정 결과를 확인하고, 적용하지 않을 항목은 무시해요.",
        "일괄 적용을 눌러 문장을 결과 영역에 추가해요. 추가한 문장은 눌러서 고칠 수 있어요.",
        "결과 읽어 주기로 쓴 글을 들으며 점검해요.",
        "다 쓴 글은 복사해서 필요한 곳에 써요."
      ],
      keys: [[["Enter"], "입력한 문장을 교정 사항을 반영해 확정"]],
      buttons: [
        ["일괄 적용", "적용할 교정 사항을 반영하고 문장을 결과 영역에 추가해요."],
        ["무시", "그 교정 사항을 적용할지 말지 바꿔요."],
        ["음성 입력", "말하면 알아듣고 문장을 입력해요."],
        ["복사", "결과 영역의 문장 전체를 복사해요."],
        ["읽기", "쓴 문장을 소리로 읽어 줘요."]
      ],
      tips: [
        "문장을 입력하면 1~2초 뒤 맞춤법 교정 결과가 나와요. 원하는 항목만 골라 적용할 수 있어요.",
        "결과 영역의 문장을 누르면 그 문장을 다시 불러와 고칠 수 있어요.",
        "글자 간격과 줄 간격을 조절하면 내게 편한 모양으로 쓸 수 있어요."
      ],
      faq: [
        ["교정 결과가 원하는 내용과 달라요", "그 교정 항목을 무시해 주세요."],
        ["이미 추가한 문장을 고치고 싶어요", "결과 영역에서 그 문장을 눌러 다시 고쳐 주세요."],
        ["문장을 직접 입력하기 어려워요", "음성 입력 버튼을 써 보세요."]
      ]
    }
  };

  const page = (location.pathname.split("/").pop() || "index.html").replace(".html", "");
  const guide = GUIDES[page === "index" ? "home" : page];
  const trigger = document.querySelector(".help-link");
  if (!guide || !trigger) return;

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const section = (title, body) => `<section class="help-sec"><h3>${title}</h3>${body}</section>`;

  let html = section("사용 순서", `<ol class="help-steps">${guide.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`);
  if (guide.keys) {
    html += section("키보드로 하기", `<ul class="help-keys">${guide.keys
      .map(([keys, what]) => `<li><span class="help-keys__caps">${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join("")}</span>${esc(what)}</li>`)
      .join("")}</ul>`);
  }
  if (guide.buttons) {
    html += `<details class="help-sec" open><summary><h3>버튼 설명<span class="help-count">${guide.buttons.length}개</span></h3></summary>
      <dl class="help-buttons">${guide.buttons.map(([name, what]) => `<div><dt>${esc(name)}</dt><dd>${esc(what)}</dd></div>`).join("")}</dl></details>`;
  }
  if (guide.tips) html += section("팁", `<ul class="help-tips">${guide.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`);
  if (guide.faq) {
    html += section("이럴 땐 이렇게", `<div class="help-faq">${guide.faq
      .map(([q, a]) => `<div><p class="help-faq__q">${esc(q)}</p><p class="help-faq__a">${esc(a)}</p></div>`)
      .join("")}</div>`);
  }

  const backdrop = document.createElement("div");
  backdrop.className = "help-backdrop";
  backdrop.hidden = true;

  const panel = document.createElement("aside");
  panel.className = "help-panel";
  panel.id = "help-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "help-title");
  panel.innerHTML = `
    <div class="help-panel__head">
      <p class="help-panel__label">도움말</p>
      <h2 class="help-panel__title" id="help-title">${esc(guide.title)}</h2>
      <p class="help-panel__desc">${esc(guide.desc)}</p>
      <button class="help-panel__close" type="button" aria-label="도움말 닫기" data-help-close>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="help-panel__body">${html}</div>
    <div class="help-panel__foot">
      <span>Esc 키로도 닫을 수 있어요.</span>
      <button class="btn btn--primary" type="button" data-help-close>닫기</button>
    </div>`;

  document.body.append(backdrop, panel);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", "help-panel");
  trigger.setAttribute("aria-expanded", "false");

  const focusables = () => [...panel.querySelectorAll("button, summary, a[href]")].filter((el) => el.offsetParent !== null);

  function open() {
    backdrop.hidden = false;
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("is-open");
    document.body.classList.add("help-open");
    panel.querySelector(".help-panel__body").scrollTop = 0;
    panel.querySelector(".help-panel__close").focus();
  }

  function close() {
    backdrop.hidden = true;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.classList.remove("is-open");
    document.body.classList.remove("help-open");
    trigger.focus();
  }

  trigger.addEventListener("click", (e) => {
    e.preventDefault();
    panel.hidden ? open() : close();
  });
  backdrop.addEventListener("click", close);
  panel.querySelectorAll("[data-help-close]").forEach((b) => b.addEventListener("click", close));

  // 패널 안의 키 입력이 페이지 단축키(방향키, Space)로 넘어가지 않게 막는다
  panel.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      close();
      return;
    }
    if (e.key === "Tab") {
      const list = focusables();
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
