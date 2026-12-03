# To-Do List

**[Live Demo](https://olisebz.github.io/to-do/)**

## Description

A modern, feature-rich to-do list application built to help you stay organized. It allows you to add tasks with categories and due dates, track your progress, and manages everything with a clean, responsive interface. Built with semantic HTML, modern CSS, and vanilla JavaScript.

## Features

- **Categorize Tasks**: Organize tasks by category (Personal, Work, School, etc.)
- **Bigger Input Area**: Multi-line text support for detailed task descriptions
- **Due Dates**: Set due dates for tasks with smart highlighting:
    - 🟢 Today
    - 🔴 Overdue
    - ⚪ Future dates
    - Automatic year display
- **Task Management**:
    - Add new tasks quickly
    - Mark tasks as complete
    - Delete individual tasks
    - "Check all" / "Reset" batch actions
    - "Clear completed" to tidy up your list
- **Priorities**: High / Medium / Low, shown as a colored stripe and badge
- **Inline Editing**: Double-click a task (or use the pencil) to edit it
- **Search, Filter & Sort**: Search by text, filter by status (All / Active / Done) and category, and sort by due date, priority, newest or A→Z
- **Drag & Drop Reordering**: Rearrange tasks in manual order
- **Undo Delete**: Deleted or cleared tasks can be restored from a toast (or `Ctrl+Z`)
- **Dark Mode**: Follows your system setting, with a toggle that is remembered
- **Progress Bar**: See what share of your tasks is done, with confetti when you finish everything 🎉
- **Smarter Due Dates**: "Tomorrow", "in 3 days" and "2 days overdue" labels, plus an overdue count in the footer
- **Keyboard Shortcuts**: `N` new task, `/` search, `1`/`2`/`3` filters, `D` dark mode, `?` for the full list
- **Import / Export**: Back up or move your tasks as a JSON file (⋯ menu)
- **Cross-Tab Sync**: Changes in one tab show up in your other open tabs
- **Tasks Counter**: See how many active tasks you have left
- **Date Header**: Always see the current date at the top
- **LocalStorage Persistence**: Your tasks are saved automatically and persist between reloads.
- **Responsiveness**: Works perfectly on desktop and mobile devices.

## Files

- `index.html`: Structure of the app using semantic HTML5 tags.
- `style.css`: Modern styling with CSS variables, flexbox, and animations.
- `script.js`: App logic handling state, events, and data storage.

## Technology Stack

- **HTML5** (Semantic)
- **CSS3** (Variables, Transitions, Flexbox)
- **JavaScript** (ES6+, LocalStorage)


## How It Works

### Data Structure

Tasks are stored in browser's LocalStorage as an array of objects:

```json
[
  { 
    "text": "Project Deadline", 
    "done": false, 
    "category": "Work",
    "dueDate": "2026-11-25",
    "priority": "high",
    "id": "mf3k2a9x1b2c",
    "createdAt": 1764000000000
  }
]
```

### Key Functions

- `render()`: Rebuilds the list from the `todos` array, applying search, filters and sorting.
- `addTodo()`: Creates a new task with category, priority and optional due date.
- `removeTodos()` / `undoDelete()`: Delete tasks and restore them at their original position.
- `updateDate()`: Displays the current full date in the header.
- `updateStats()`: Updates the "X tasks left" counter.
- `renderItem()`: Generates the DOM for one task with smart date formatting.

Tasks saved by older versions are migrated automatically (they get an `id` and `priority`).

## Usage

1. **Add a Task**: Type your task name.
2. **Select Category**: Choose a category (defaults to **Other**).
3. **Set Priority & Due Date**: Both optional.
4. **Hit Enter**: Or click the + button to add.

## Deployment

Deployed via [GitHub Pages](https://pages.github.com/). To run locally, simply open `index.html` in your browser.
