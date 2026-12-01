import { get, set, generateId, KEYS } from '../config/storage.js';

export function getSubjects() {
  return get(KEYS.SUBJECTS, []);
}

export function getSubjectById(id) {
  return getSubjects().find(subject => subject.id === id) ?? null;
}

export function findDuplicateSubjectCode(codigo, ignoreId = null) {
  const duplicated = getSubjects().some(
    s => s.id !== ignoreId && s.codigo.toLowerCase() === codigo.toLowerCase()
  );
  return duplicated ? { codigo: 'Ya existe una asignatura con este código.' } : {};
}

export function createSubject(data) {
  const subject = {
    id: generateId(),
    codigo: data.codigo,
    nombre: data.nombre,
    descripcion: data.descripcion,
    creditos: Number(data.creditos)
  };
  set(KEYS.SUBJECTS, [...getSubjects(), subject]);
  return subject;
}

export function updateSubject(id, data) {
  const subjects = getSubjects();
  const index = subjects.findIndex(s => s.id === id);
  if (index === -1) throw new Error('La asignatura ya no existe.');

  subjects[index] = {
    ...subjects[index],
    codigo: data.codigo,
    nombre: data.nombre,
    descripcion: data.descripcion,
    creditos: Number(data.creditos)
  };
  set(KEYS.SUBJECTS, subjects);
  return subjects[index];
}

export function deleteSubject(id) {
  set(KEYS.SUBJECTS, getSubjects().filter(s => s.id !== id));
}