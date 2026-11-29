(() => {
  const button = document.querySelector('#pdf-download');
  const output = document.querySelector('#reading-text');
  if (!button || !output) return;

  // 변환된 글이 없으면 버튼 비활성화
  document.addEventListener('DOMContentLoaded', () => {
    if (!output.querySelector('.sentence-item')) button.disabled = true;
  });

  // 저장 파일 이름을 바꿨다가, 인쇄 창이 닫히면 원래 제목으로 되돌림
  const originalTitle = document.title;
  window.addEventListener('afterprint', () => {
    document.title = originalTitle;
  });

  button.addEventListener('click', () => {
    const today = new Date().toLocaleDateString('sv-SE'); // 2026-11-29 형식
    document.title = `Readly_텍스트변환_${today}`;
    window.print();
  });
})();