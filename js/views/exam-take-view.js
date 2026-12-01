import { sharedSheet } from '../utils/sharedStyles.js';
import { escapeHTML } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';
import { confirmAction } from '../utils/dialogs.js';
import { navigate } from '../router.js';
import { getExamById } from '../services/examService.js';
import {
  getAttempt, saveAnswer, clearAttempt, gradeExam, saveResult
} from '../services/resultService.js';

class ExamTakeView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sharedSheet];
    this.finished = false;
    this.onChange = this.onChange.bind(this);
    this.onFinishClick = this.onFinishClick.bind(this);
    this.onTimeUp = this.onTimeUp.bind(this);
  }

  connectedCallback() {
    this.attempt = getAttempt();
    this.exam = this.attempt ? getExamById(this.attempt.examId) : null;

    if (!this.exam) {
      clearAttempt();
      notify('No hay un examen en curso. Elige uno de la lista.', 'error');
      navigate('/');
      return;
    }

    this.answers = { ...this.attempt.respuestas };
    const { preguntas } = this.exam;

    const questionsHtml = preguntas.map((question, i) => `
      <li class="card question">
        <h2 id="qt-${i}">
          <span class="num">Pregunta ${i + 1} de ${preguntas.length}</span>
          ${escapeHTML(question.enunciado)}
        </h2>
        <div class="options" role="radiogroup" aria-labelledby="qt-${i}">
          ${question.respuestas.map(answer => `
            <label class="option">
              <input type="radio" name="q-${escapeHTML(question.id)}"
                     value="${escapeHTML(answer.id)}"
                     data-question="${escapeHTML(question.id)}"
                     ${this.answers[question.id] === answer.id ? 'checked' : ''}>
              <span>${escapeHTML(answer.texto)}</span>
            </label>`).join('')}
        </div>
      </li>`).join('');

    this.shadowRoot.innerHTML = `
      <style>
        .header {
          position: sticky; top: 0; z-index: 5;
          display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
          gap: var(--space-2); padding: var(--space-2) var(--space-3); margin-bottom: var(--space-3);
          background: var(--color-surface); border-radius: var(--radius); box-shadow: var(--shadow);
        }
        .header h1 { margin: 0; font-size: 1.4rem; }
        .meta { margin: 0.2rem 0 0; color: var(--color-muted); font-size: 0.9rem; }
        .questions { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .question h2 { font-size: 1.05rem; margin: 0 0 var(--space-2); }
        .num {
          display: block; font-size: 0.8rem; color: var(--color-primary);
          text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 0.25rem;
        }
        .options { display: grid; gap: var(--space-1); }
        .option {
          display: flex; align-items: center; gap: var(--space-1);
          margin: 0; font-weight: 400; cursor: pointer;
          padding: 0.7rem 0.9rem; border: 1px solid var(--color-border); border-radius: var(--radius);
          transition: border-color var(--transition), background var(--transition);
        }
        .option:hover { background: var(--color-bg); }
        .option:has(input:checked) { border-color: var(--color-primary); background: #eef0fd; }
        .option:focus-within { box-shadow: 0 0 0 3px rgba(59, 76, 202, 0.25); }
        .option input { width: auto; flex: none; padding: 0; transform: scale(1.2); accent-color: var(--color-primary); }
        .footer {
          display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
          gap: var(--space-2); margin-top: var(--space-3);
        }
        #progress { margin: 0; color: var(--color-muted); }
        @media (max-width: 600px) {
          .header { padding: var(--space-1) var(--space-2); }
          .header h1 { font-size: 1.1rem; }
          .meta { font-size: 0.8rem; }
        }
      </style>

      <header class="header">
        <div>
          <h1 id="title"></h1>
          <p class="meta" id="meta"></p>
          <p class="meta" id="student"></p>
        </div>
        <exam-timer id="timer"></exam-timer>
      </header>

      <form id="form" novalidate>
        <ol class="questions">${questionsHtml}</ol>
        <div class="footer">
          <p id="progress" aria-live="polite"></p>
          <button class="btn" type="button" id="finish">Terminar examen</button>
        </div>
      </form>`;

    this.$('title').textContent = this.exam.titulo;
    this.$('meta').textContent =
      `${preguntas.length} preguntas · aprobación ${this.exam.porcentajeAprobacion}%`;
    this.$('student').textContent = `${this.attempt.nombre} · ID ${this.attempt.documento}`;
    this.updateProgress();

    this.$('form').addEventListener('change', this.onChange);
    this.$('finish').addEventListener('click', this.onFinishClick);

    this.timer = this.$('timer');
    this.timer.addEventListener('time-up', this.onTimeUp);
    this.timer.endTime = this.attempt.fin;
  }

  disconnectedCallback() {
    this.timer?.removeEventListener('time-up', this.onTimeUp);
    this.$('form')?.removeEventListener('change', this.onChange);
  }

  $(id) { return this.shadowRoot.getElementById(id); }

  answeredCount() {
    return Object.keys(this.answers).length;
  }

  updateProgress() {
    this.$('progress').textContent =
      `${this.answeredCount()} de ${this.exam.preguntas.length} respondidas`;
  }

  onChange(event) {
    const input = event.target;
    if (!input.matches('input[type="radio"]')) return;
    this.answers[input.dataset.question] = input.value;
    saveAnswer(input.dataset.question, input.value);
    this.updateProgress();
  }

  async onFinishClick() {
    const pending = this.exam.preguntas.length - this.answeredCount();
    const confirmed = await confirmAction({
      title: 'Terminar examen',
      message: pending > 0
        ? `Te faltan ${pending} pregunta(s) por responder y contarán como incorrectas. ¿Terminar de todas formas?`
        : 'Ya respondiste todas las preguntas. Después de terminar no podrás cambiar tus respuestas.',
      confirmText: 'Terminar'
    });
    if (confirmed) this.finish();
  }

  onTimeUp() {
    this.finish(true);
  }

  finish(auto = false) {
    if (this.finished) return;
    this.finished = true;
    this.$('finish').disabled = true;

    document.querySelectorAll('app-modal').forEach(modal => modal.remove());

    const graded = gradeExam(this.exam, this.answers);
    const result = saveResult({
      examId: this.exam.id,
      examTitulo: this.exam.titulo,
      porcentajeAprobacion: this.exam.porcentajeAprobacion,
      documento: this.attempt.documento,
      nombre: this.attempt.nombre,
      respuestas: this.answers,
      ...graded
    });
    clearAttempt();

    if (auto) notify('Se acabó el tiempo. Tu examen se envió automáticamente.', 'error');
    navigate(`/resolver/resultado?id=${encodeURIComponent(result.id)}`);
  }
}

customElements.define('exam-take-view', ExamTakeView);