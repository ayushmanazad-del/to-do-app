// --- 1. Persistent Storage Setup ---
const STORAGE_KEY = 'vanilla-todo-state';

function loadState() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        // Schema validation could be added here
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.warn("Storage parsed failed, reverting to default state.", e);
        return [];
    }
}

function saveState(todos) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// --- 2. Reactive State Management ---
const state = new Proxy({
    todos: loadState(),
    filter: 'all' // can be 'all', 'active', or 'completed'
}, {
    set(target, property, value) {
        target[property] = value;
        if (property === 'todos') saveState(value);
        render(); // Automatically trigger re-render on state change
        return true;
    }
});

// Sync state across multiple browser tabs
window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
        state.todos = loadState(); 
    }
});

// --- 3. DOM Elements ---
const todoList = document.getElementById('todo-list');
const newTodoInput = document.getElementById('new-todo');
const todoCount = document.getElementById('todo-count');
const clearCompletedBtn = document.getElementById('clear-completed');

// --- 4. The Render Pipeline ---
function render() {
    const fragment = document.createDocumentFragment();
    let activeCount = 0;

    // Filter array functionally before rendering
    const filteredTodos = state.todos.filter(todo => {
        if (!todo.completed) activeCount++;
        if (state.filter === 'active') return !todo.completed;
        if (state.filter === 'completed') return todo.completed;
        return true;
    });

    // Create DOM nodes programmatically
    filteredTodos.forEach(todo => {
        const li = document.createElement('li');
        li.dataset.id = todo.id;
        if (todo.completed) li.classList.add('completed');

        const viewDiv = document.createElement('div');
        viewDiv.classList.add('todo-view');

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.classList.add('toggle');
        checkbox.checked = todo.completed;
        checkbox.setAttribute('aria-label', 'Toggle completion status');

        const label = document.createElement('label');
        label.classList.add('todo-text');
        // Securely inject user data as raw text, preventing XSS
        label.textContent = todo.title; 

        const deleteBtn = document.createElement('button');
        deleteBtn.classList.add('destroy');
        deleteBtn.textContent = 'X';
        deleteBtn.setAttribute('aria-label', `Delete task: ${todo.title}`);

        viewDiv.append(checkbox, label, deleteBtn);
        li.append(viewDiv);
        fragment.append(li);
    });

    // Replace old nodes entirely in one reflow
    todoList.replaceChildren(fragment);
    
    // Update footer metrics
    todoCount.textContent = `${activeCount} item${activeCount !== 1 ? 's' : ''} left`;
    clearCompletedBtn.style.display = (state.todos.length - activeCount > 0) ? 'block' : 'none';
}

// --- 5. Event Delegation & Actions ---

// Create task
newTodoInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        const title = e.target.value.trim();
        if (title) {
            // Generating a unique ID using Date.now() for this demo environment
            state.todos = [...state.todos, { id: Date.now().toString(), title, completed: false }];
            e.target.value = ''; 
        }
    }
});

// Centralized delegator for toggle and delete actions
todoList.addEventListener('click', (e) => {
    // Traverse upwards to find the specific list item ID
    const id = e.target.closest('li')?.dataset.id;
    if (!id) return;

    if (e.target.matches('.destroy')) {
        state.todos = state.todos.filter(t => t.id !== id);
    } else if (e.target.matches('.toggle')) {
        state.todos = state.todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
    }
});

// Inline editing logic and focus management
todoList.addEventListener('dblclick', (e) => {
    const label = e.target.closest('.todo-text');
    if (!label) return;

    const li = label.closest('li');
    const id = li.dataset.id;
    const todo = state.todos.find(t => t.id === id);

    li.classList.add('editing');
    
    const input = document.createElement('input');
    input.type = 'text';
    input.classList.add('todo-edit-input');
    input.value = todo.title;
    
    li.append(input);
    input.focus(); // Shift keyboard focus automatically

    const finishEditing = () => {
        const newTitle = input.value.trim();
        if (newTitle) {
            state.todos = state.todos.map(t => t.id === id ? { ...t, title: newTitle } : t);
        } else {
            // If the user clears the text entirely, destroy the task
            state.todos = state.todos.filter(t => t.id !== id);
        }
    };

    // Save on losing focus or hitting Enter; cancel on Escape
    input.addEventListener('blur', finishEditing);
    input.addEventListener('keydown', (evt) => {
        if (evt.key === 'Enter') {
            input.blur(); 
        } else if (evt.key === 'Escape') {
            input.removeEventListener('blur', finishEditing);
            render(); // Discard temporary changes by triggering a fresh re-render
        }
    });
});

// Clear all completed tasks
clearCompletedBtn.addEventListener('click', () => {
    state.todos = state.todos.filter(t => !t.completed);
});

// Listen to URL hash fragments for the filtering system
window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#/', '');
    state.filter = hash || 'all';
});

// --- 6. Initial Boot ---
// Check initial URL hash and run first render cycle
window.dispatchEvent(new Event('hashchange'));