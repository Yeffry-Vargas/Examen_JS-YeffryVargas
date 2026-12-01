import { initStorage } from './config/storage.js';
import './components/app-navbar.js';
import './components/toast-message.js';
import './components/app-modal.js';
import './components/data-table.js';
import './components/exam-timer.js';
import './views/login-view.js';
import './views/users-view.js';
import './views/exams-view.js';
import './views/questions-editor.js';
import './views/exam-list-view.js';
import './views/exam-start-view.js';
import './views/exam-take-view.js';
import './views/result-view.js';
import { startRouter } from './router.js';

await initStorage();
startRouter();