// Chapter check: prediction questions with explanations. Answers are kept in localStorage.
import { store } from '../ui/store';
import { content } from '../content';


export function renderQuiz(host: HTMLElement, chapter: 'ch01' | 'ch02' | 'ch03' | 'ch04' | 'ch05' | 'ch06' | 'ch07' | 'ch08' | 'ch09' | 'ch10' | 'ch11' | 'ch12' | 'ch13' = 'ch01') {
  const items = content.quizzes[chapter];
  const KEY = `grid-atlas.quiz.${chapter}`;
  const back = `#/ch/${+chapter.slice(2)}`;
  // Show options in a fixed, question-specific order so the right answer is not always in the same place; data-j keeps the original index.
  const order = (i: number, n: number) => { const idx = Array.from({ length: n }, (_, k) => k); let h = (i + 1) * 2654435761 + chapter.charCodeAt(3) * 40503; for (let k = n - 1; k > 0; k--) { h = (Math.imul(h ^ (h >>> 13), 1597334677) + 12345) >>> 0; const r = h % (k + 1); [idx[k], idx[r]] = [idx[r], idx[k]]; } return idx; };
  const saved: Record<number, number> = JSON.parse(store.get(KEY) || '{}');
  host.innerHTML = `<div class="quiz">
    <div class="quiz-head">
      <h2>Check your understanding</h2>
      <p>These questions ask you to predict, not to recall. Pick an answer to see the reasoning.</p>
      <div class="score" id="score"></div>
    </div>
    ${items.map((q, i) => `
      <div class="q-card" data-i="${i}">
        <div class="q-n">${i + 1}</div>
        <div class="q-main">
          <div class="q-text">${q.q}</div>
          <div class="q-options">${order(i, q.options.length).map((j) => `<button class="q-opt" data-j="${j}">${q.options[j]}</button>`).join('')}</div>
          <div class="q-explain prose" hidden>${q.explain}</div>
        </div>
      </div>`).join('')}
    <div class="quiz-foot"><button class="btn" id="reset-quiz">Reset answers</button> <a class="btn" href="${back}">Back to the chapter</a></div>
  </div>`;

  function paint() {
    let right = 0;
    host.querySelectorAll<HTMLElement>('.q-card').forEach((card) => {
      const i = +card.dataset.i!;
      const a = saved[i];
      card.querySelectorAll<HTMLButtonElement>('.q-opt').forEach((b) => {
        const j = +b.dataset.j!;
        b.classList.toggle('right', a !== undefined && j === items[i].answer);
        b.classList.toggle('wrong', a === j && j !== items[i].answer);
        b.disabled = a !== undefined;
      });
      (card.querySelector('.q-explain') as HTMLElement).hidden = a === undefined;
      card.classList.toggle('done', a !== undefined);
      if (a === items[i].answer) right++;
    });
    const n = Object.keys(saved).length;
    (host.querySelector('#score') as HTMLElement).textContent = n ? `${right} of ${n} answered correctly, ${items.length - n} to go` : `${items.length} questions`;
  }
  host.querySelectorAll<HTMLButtonElement>('.q-opt').forEach((b) => b.addEventListener('click', () => {
    const i = +(b.closest('.q-card') as HTMLElement).dataset.i!;
    saved[i] = +b.dataset.j!;
    store.set(KEY, JSON.stringify(saved));
    paint();
  }));
  (host.querySelector('#reset-quiz') as HTMLButtonElement).addEventListener('click', () => {
    for (const k of Object.keys(saved)) delete saved[+k];
    store.remove(KEY);
    paint();
  });
  paint();
  return () => {};
}
