import { sharedSheet } from '../utils/sharedStyles.js';
import { validateSubject } from '../utils/validators.js';
import { notify } from '../utils/notify.js';
import { confirmAction } from '../utils/dialogs.js';
import { getExams } from '../services/examService.js';
import {
  getSubjects, getSubjectById, createSubject, updateSubject,
  deleteSubject, findDuplicateSubjectCode
} from '../services/subjectService.js';

const FIELD_IDS = ['codigo', 'nombre', 'descripcion', 'creditos'];

const COLUMNS = [
  { key: 'codigo', label: 'Código' },
  { key: 'nombre', label: 'Nombre' },
  { key: 'descripcion', label: 'Descripción' },
  { key: 'creditos', label: 'Créditos' }
];

const field = (id, label, input) => `
  <div class="field">
    <label for="${id}">${label}</label>
    ${input}
    <p class="error" id="${id}-error"></p>
  </div>`;

class SubjectsView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.adoptedStyleSheets = [sharedSheet];
    this.editingId = null;
    this.onSubmit = this.onSubmit.bind(this);
    this.onEdit = this.onEdit.bind(this);
    this.onDelete = this.onDelete.bind(this);
    this.resetForm = this.resetForm.bind(this);
  }

  connectedCallback() {
    this.shadowRoot.innerHTML = `
      <style>
        .layout { display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
        @media (min-width: 900px) {
          .layout { grid-template-columns: 340px minmax(0, 1fr); align-items: start; }
        }
      </style>

      <h1>Gestión de asignaturas</h1>
      <div class="layout">
        <section class="card" aria-labelledby="form-title">
          <h2 id="form-title">Nueva asignatura</h2>
          <form id="form" novalidate>
            ${field('codigo', 'Código',
              '<input id="codigo" autocomplete="off" aria-describedby="codigo-error">')}
            ${field('nombre', 'Nombre',
              '<input id="nombre" autocomplete="off" aria-describedby="nombre-error">')}
            ${field('descripcion', 'Descripción',
              '<textarea id="descripcion" rows="3" aria-describedby="descripcion-error"></textarea>')}
            ${field('creditos', 'Número de créditos',
              '<input id="creditos" type="number" min="1" max="20" inputmode="numeric" aria-describedby="creditos-error">')}
            <div class="actions">
              <button class="btn" type="submit" id="submit">Guardar</button>
              <button class="btn btn-secondary" type="button" id="cancel" hidden>Cancelar</button>
            </div>
          </form>
        </section>

        <section class="card" aria-labelledby="table-title">
          <h2 id="table-title">Asignaturas registradas</h2>
          <data-table id="table"></data-table>
        </section>
      </div>`;

    this.form = this.$('form');
    this.table = this.$('table');
    this.table.columns = COLUMNS;
    this.table.labelKey = 'nombre';
    this.table.emptyMessage = 'Aún no hay asignaturas. Crea la primera con el formulario.';

    this.form.addEventListener('submit', this.onSubmit);
    this.$('cancel').addEventListener('click', this.resetForm);
    this.table.addEventListener('row-edit', this.onEdit);
    this.table.addEventListener('row-delete', this.onDelete);

    this.refreshTable();
  }

  disconnectedCallback() {
    this.form?.removeEventListener('submit', this.onSubmit);
    this.table?.removeEventListener('row-edit', this.onEdit);
    this.table?.removeEventListener('row-delete', this.onDelete);
  }

  $(id) { return this.shadowRoot.getElementById(id); }

  refreshTable() {
    this.table.rows = getSubjects();
  }

  readForm() {
    const text = id => this.$(id).value.trim();
    return {
      codigo: text('codigo').toUpperCase(),
      nombre: text('nombre'),
      descripcion: text('descripcion'),
      creditos: text('creditos')
    };
  }

  showErrors(errors) {
    FIELD_IDS.forEach(id => {
      const message = errors[id] ?? '';
      this.$(`${id}-error`).textContent = message;
      if (message) this.$(id).setAttribute('aria-invalid', 'true');
      else this.$(id).removeAttribute('aria-invalid');
    });
    const firstInvalid = FIELD_IDS.find(id => errors[id]);
    if (firstInvalid) this.$(firstInvalid).focus();
  }

  setMode(editing) {
    this.$('form-title').textContent = editing ? 'Editar asignatura' : 'Nueva asignatura';
    this.$('submit').textContent = editing ? 'Actualizar' : 'Guardar';
    this.$('cancel').hidden = !editing;
  }

  resetForm() {
    this.form.reset();
    this.editingId = null;
    this.showErrors({});
    this.setMode(false);
  }

  onSubmit(event) {
    event.preventDefault();
    const data = this.readForm();

    const errors = validateSubject(data);
    const duplicates = findDuplicateSubjectCode(data.codigo, this.editingId);
    for (const key in duplicates) if (!errors[key]) errors[key] = duplicates[key];

    this.showErrors(errors);
    if (Object.keys(errors).length) return;

    try {
      if (this.editingId) {
        updateSubject(this.editingId, data);
        notify('Asignatura actualizada correctamente.');
      } else {
        createSubject(data);
        notify('Asignatura creada correctamente.');
      }
      this.resetForm();
      this.refreshTable();
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  onEdit(event) {
    const subject = getSubjectById(event.detail.id);
    if (!subject) return;

    this.editingId = subject.id;
    this.$('codigo').value = subject.codigo;
    this.$('nombre').value = subject.nombre;
    this.$('descripcion').value = subject.descripcion;
    this.$('creditos').value = subject.creditos;

    this.showErrors({});
    this.setMode(true);
    this.form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.$('codigo').focus();
  }

  async onDelete(event) {
    const subject = getSubjectById(event.detail.id);
    if (!subject) return;

    // Cuántos exámenes usan esta asignatura (se les quitará la asociación)
    const used = getExams().filter(exam => exam.subjectId === subject.id).length;
    const extra = used > 0 ? ` Se quitará de ${used} examen(es).` : '';

    const confirmed = await confirmAction({
      title: 'Eliminar asignatura',
      message: `¿Seguro que deseas eliminar "${subject.nombre}"?${extra} Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar'
    });
    if (!confirmed) return;

    deleteSubject(subject.id);   // los exámenes quedan como (sin asignatura) se ven en examService
    if (this.editingId === subject.id) this.resetForm();
    this.refreshTable();
    notify('Asignatura eliminada.');
  }
}