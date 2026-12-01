import { sharedSheet } from '../utils/sharedStyles.js';
import { notify } from '../utils/notify.js';
import { navigate } from '../router.js';
import { getResultById } from '../services/resultService.js';

class ResultView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sharedSheet];
  }

  connectedCallback() {
    const params = new URLSearchParams(location.hash.split('?')[1] ?? '');
    const result = getResultById(params.get('id'));

    if (!result) {
      notify('No se encontró ese resultado.', 'error');
      navigate('/');
      return;
    }

    const status = result.aprobado ? 'pass' : 'fail';

    this.shadowRoot.innerHTML = `
      <style>
        .wrapper { max-width: 520px; margin: var(--space-3) auto; text-align: center; }
        .pass { --tone: var(--color-success); }
        .fail { --tone: var(--color-danger); }
        .who, .detail { color: var(--color-muted); margin: 0; }
        h1 { margin: 0.3rem 0 var(--space-2); }
        .score { font-size: 4rem; font-weight: 800; line-height: 1; margin: 0; color: var(--tone); }
        .track {
          position: relative; height: 14px; margin: var(--space-3) 0;
          background: var(--color-border); border-radius: 999px;
        }
        .bar {
          height: 100%; border-radius: 999px; background: var(--tone);
          width: var(--pct); animation: grow 0.9s ease-out;
        }
        .mark {
          position: absolute; top: -5px; bottom: -5px; width: 3px;
          background: var(--color-text); border-radius: 2px;
        }
        @keyframes grow { from { width: 0; } }
        @media (prefers-reduced-motion: reduce) { .bar { animation: none; } }
        .verdict { font-size: 1.3rem; font-weight: 700; color: var(--tone); margin: 0 0 var(--space-1); }
        a.btn { display: inline-block; text-decoration: none; margin-top: var(--space-3); }
      </style>

      <div class="wrapper">
        <div class="card ${status}">
          <p class="who" id="who"></p>
          <h1 id="exam"></h1>
          <p class="score"><span id="pct"></span>%</p>
          <div class="track" aria-hidden="true">
            <div class="bar" id="bar"></div>
            <div class="mark" id="mark" title="Porcentaje mínimo para aprobar"></div>
          </div>
          <p class="verdict" id="verdict" role="status"></p>
          <p class="detail" id="detail"></p>
          <a class="btn" href="#/">Volver a los exámenes</a>
        </div>
      </div>`;

    const $ = id => this.shadowRoot.getElementById(id);
    $('who').textContent = `${result.nombre} · ID ${result.documento}`;
    $('exam').textContent = result.examTitulo;
    $('pct').textContent = result.porcentaje;
    $('bar').style.setProperty('--pct', `${result.porcentaje}%`);
    $('mark').style.left = `${result.porcentajeAprobacion}%`;
    $('verdict').textContent = result.aprobado
      ? '¡Felicitaciones, aprobaste el examen!'
      : 'No aprobaste el examen. ¡Sigue practicando!';
    $('detail').textContent =
      `Acertaste ${result.correctas} de ${result.total} preguntas. ` +
      `Necesitabas al menos ${result.porcentajeAprobacion}%.`;
  }
}

customElements.define('result-view', ResultView);