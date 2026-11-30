// 읽기 가이드
// 결과 글을 문장 단위로 나눠 한 줄에 한 문장씩 넣고, 지금 읽는 문장만 선명하게 보여 준다.
// 앞 문장 / 뒤 문장 버튼(또는 ← / → 키)으로 지금 읽는 문장을 옮긴다.
(() => {
  const output = document.querySelector('#reading-text');
  const guideToggle = document.querySelector('#reading-guide');
  const wordToggle = document.querySelector('#word-highlight'); // 현재 단어 표시 스위치
  const prevButton = document.querySelector('.arrow-btn--left');
  const nextButton = document.querySelector('.arrow-btn--right');
  const wordPrevButton = document.querySelector('#word-prev'); // 단어 이동 버튼(오지우님이 만들 예정). 없으면 null
  const wordNextButton = document.querySelector('#word-next');
  if (!output || !guideToggle || !prevButton || !nextButton) return;

  // 입력 화면이 넘겨준 글과 언어
  let source;
  try {
    source = JSON.parse(sessionStorage.getItem('readly.source'));
  } catch {
    // 페이지를 바로 열면 저장된 글이 없을 수 있다.
  }
  if (!source || typeof source.text !== 'string' || !source.text.trim()) {
    // '읽을 글이 없어요' 안내는 헷갈리는 글자 강조(confusable-letters.js)가 보여 준다.
    guideToggle.disabled = true;
    return;
  }
  const lang = ['ko', 'en'].includes(source.lang) ? source.lang : 'ko';

  // 글을 문장 목록으로 나눈다. 문장 뒤의 공백은 그 문장에 붙어 있다.
  function splitSentences(value) {
    // 붙여 쓴 한글 문장의 경계를 보완하되 3.14, 파일명 등의 마침표는 유지한다.
    const spaced = value.replace(/([가-힣][.!?。！？]+)(?=[가-힣])/gu, '$1 ');
    if ('Segmenter' in Intl) {
      const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' });
      const parts = Array.from(segmenter.segment(spaced), part => part.segment)
      //한글 문장 뒤에 영어 소문자가 오면 한 번 더 나눈다.
        .flatMap(part => part.split(/(?<=[가-힣][.!?。！？]+)\s+(?=[a-z])/u));      
      //따옴표 바로 뒤에 한글이 붙어 있으면 앞 문장에 다시 붙인다.
      return parts.reduce((list, part) => {
        const last = list[list.length - 1];
        if (last && /[.!?。！？]["'”’」』]$/u.test(last) && /^[가-힣]/u.test(part)) {
          list[list.length - 1] = last + part;
        } else {
          list.push(part);
        }
        return list;
      }, []);
    }
    // Intl.Segmenter가 없는 브라우저: 문장 부호 뒤에 공백이 있을 때만 나눈다.
    return spaced.match(/.+?(?:[.!?…]+(?=\s|$)\s*|$)/g) || [spaced];
  }

    // 문장 안의 단어를 <span class="word-item">으로 감싼다. 단어 사이 공백은 그대로 둔다.
  function fillWords(item, text) {
    text.split(/(\s+)/).forEach(piece => {
      if (!piece) return;
      if (/^\s+$/.test(piece)) {
        item.append(piece);
        return;
      }
      const word = document.createElement('span');
      word.className = 'word-item';
      word.textContent = piece;
      item.append(word);
    });
  }

  // 문장마다 <span class="sentence-item">으로 감싸서 결과 칸에 넣는다.
  // CSS에서 문장 하나를 한 줄씩 보여 주므로, 문장 뒤 공백은 넣지 않는다.
  const paragraphs = source.text.trim().split(/\r?\n[^\S\r\n]*\r?\n(?:\s*\r?\n)*/);
  const sentences = paragraphs.flatMap((paragraph, paragraphIndex) =>
    splitSentences(paragraph.replace(/\s+/g, ' ').trim()).map((body, sentenceIndex) => {
      const item = document.createElement('span');
      item.className = 'sentence-item';
      if (paragraphIndex > 0 && sentenceIndex === 0) item.classList.add('paragraph-start');
      fillWords(item, body.trim());
      return item;
    })
  );
  output.replaceChildren(...sentences);
  // 헷갈리는 글자 강조(confusable-letters.js)가 새로 넣은 글에 다시 색을 입히도록
  // 강조 스위치에 change 신호를 보낸다. (confusable-letters.js가 먼저 실행된 뒤 이 파일이 실행된다)
  document.querySelector('#highlight')?.dispatchEvent(new Event('change'));

  let current = 0;
  let currentWord = 0;

  // index번 문장의 단어 목록
  function wordsOf(index) {
    return sentences[index].querySelectorAll('.word-item');
  }

    // 현재 단어 표시가 켜져 있는지. 읽기 가이드가 꺼져 있으면 항상 꺼진 것으로 본다.
  function showsWord() {
    return guideToggle.checked && (!wordToggle || wordToggle.checked);
  }

  // 지금 문장·지금 단어 표시와 가이드 켜짐 상태를 화면에 반영한다.
  function update() {
    output.classList.toggle('is-guided', guideToggle.checked);
    output.classList.toggle('shows-word', showsWord());
    if (wordToggle) wordToggle.disabled = !guideToggle.checked;
      // 쓸 수 없는 이동 버튼은 흐리게(누를 수 없게) 한다.
    prevButton.disabled = !guideToggle.checked;
    nextButton.disabled = !guideToggle.checked;
    if (wordPrevButton) wordPrevButton.disabled = !showsWord();
    if (wordNextButton) wordNextButton.disabled = !showsWord();
    sentences.forEach((item, index) => {
      const isCurrent = index === current;
      item.classList.toggle('is-current', isCurrent);
      if (isCurrent && guideToggle.checked) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    output.querySelector('.is-current-word')?.classList.remove('is-current-word');
    wordsOf(current)[currentWord]?.classList.add('is-current-word');
  }

  // 지금 문장을 index번 문장으로, 지금 단어를 그 문장의 word번 단어로 옮긴다.
  // 첫 문장과 마지막 문장에서는 멈춘다. word가 단어 수보다 크면 마지막 단어로 간다.
  // source는 누가 옮겼는지('guide': 버튼·키, 'tts': 소리로 듣기)를 알려 준다.
  function goTo(index, source = 'guide', word = 0) {
    const next = Math.min(Math.max(index, 0), sentences.length - 1);
    const changed = next !== current;
    current = next;
    currentWord = Math.min(Math.max(word, 0), Math.max(wordsOf(current).length - 1, 0));
    update();
    if (guideToggle.checked) sentences[current].scrollIntoView({ block: 'nearest' });
    if (changed) {
      output.dispatchEvent(new CustomEvent('readly:sentence-change', { detail: { index: current, source } }));
    }
  }

  // 버튼·키로 지금 문장을 step만큼 옮긴다. 옮긴 문장의 첫 단어부터 시작한다.
  function move(step) {
    if (!guideToggle.checked) return;
    goTo(current + step);
  }

  // 버튼·키로 지금 단어를 step만큼 옮긴다. 문장 끝을 넘어가면 다음(앞) 문장으로 간다.
  function moveWord(step) {
    if (!showsWord()) return;
    const target = currentWord + step;
    if (target < 0) {
      if (current > 0) goTo(current - 1, 'guide', Infinity);
    } else if (target >= wordsOf(current).length) {
      if (current < sentences.length - 1) goTo(current + 1, 'guide', 0);
    } else {
      currentWord = target;
      update();
      // 같은 문장 안에서 단어만 옮긴 경우: TTS가 옮긴 단어부터 다시 읽도록 알린다.
      output.dispatchEvent(new CustomEvent('readly:word-change', { detail: { index: current, word: currentWord } }));
    }
  }

  // index번 문장에서 단어마다 시작 글자 위치를 구한다. (TTS가 단어 위치를 맞출 때 쓴다)
  function wordStarts(index) {
    const text = sentences[index].textContent;
    let start = 0;
    return Array.from(wordsOf(index), word => {
      start = text.indexOf(word.textContent, start);
      const wordStart = start;
      start += word.textContent.length;
      return wordStart;
    });
  }

  // TTS가 읽고 있는 글자 위치(charIndex)에 맞춰 지금 문장의 단어를 옮긴다.
  function followWord(charIndex) {
    const starts = wordStarts(current);
    let found = 0;
    starts.forEach((start, index) => {
      if (start <= charIndex) found = index;
    });
    currentWord = found;
    update();
  }

  // TTS(tts.js)가 문장 목록과 지금 문장을 쓸 수 있게 열어 둔다.
  window.readingGuide = {
    get count() { return sentences.length; },
    get current() { return current; },
    get currentWord() { return currentWord; },
    get showsWord() { return showsWord(); },
    textAt: index => sentences[index].textContent,
    wordStart: (index, word) => wordStarts(index)[word] || 0,
    goTo,
    followWord,
  };

  prevButton.addEventListener('click', () => move(-1));
  nextButton.addEventListener('click', () => move(1));
  // 읽기 가이드를 켜면 현재 단어 표시도 켜지고, 끄면 함께 꺼진다.
  guideToggle.addEventListener('change', () => {
    if (wordToggle) wordToggle.checked = guideToggle.checked;
    update();
  });
  wordToggle?.addEventListener('change', update);
  if (wordToggle && !guideToggle.checked) wordToggle.checked = false;

  // 단어 이동 버튼(오지우님이 만들 예정). 아직 없으면 건너뛴다.
  wordPrevButton?.addEventListener('click', () => moveWord(-1));
  wordNextButton?.addEventListener('click', () => moveWord(1));

  // 키보드: ↑ / ↓는 문장 이동, ← / →는 단어 이동. 입력 칸·슬라이더를 조작할 때는 무시한다.
  const keyActions = {
    ArrowUp: () => move(-1),
    ArrowDown: () => move(1),
    ArrowLeft: () => moveWord(-1),
    ArrowRight: () => moveWord(1),
  };

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest('input, select, textarea, [contenteditable="true"]')) return;
    const action = keyActions[event.code];
    if (!action) return;
    action();
    event.preventDefault();
  });
  update();
})();