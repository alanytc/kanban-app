(() => {
  const STORAGE_KEY = "minimal_todos_v1";
  const STATUSES = ["todo", "process", "done"];
  const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  const PRIORITY_LABELS = {
    high: "High",
    medium: "Medium",
    low: "Low",
  };

  const CATEGORY_LABELS = {
    work: "工作",
    life: "生活",
  };

  const form = document.getElementById("todo-form");
  const taskInput = document.getElementById("todo-input");
  const assigneeInput = document.getElementById("assignee-input");
  const categorySelect = document.getElementById("category-select");
  const prioritySelect = document.getElementById("priority-select");
  const filterButtons = document.querySelectorAll(".filter-btn");
  const board = document.getElementById("board");
  const columns = document.querySelectorAll(".column");
  const summaryEl = document.getElementById("summary");
  const footerStatsEl = document.getElementById("footer-stats");
  const clearCompletedBtn = document.getElementById("clear-completed");
  const todayDateEl = document.getElementById("today-date");

  const statusLists = {};
  const statusCounts = {};
  const statusEmpties = {};

  STATUSES.forEach((status) => {
    statusLists[status] = document.querySelector(`[data-status-list="${status}"]`);
    statusCounts[status] = document.querySelector(`[data-status-count="${status}"]`);
    statusEmpties[status] = document.querySelector(`[data-status-empty="${status}"]`);
  });

  let todos = loadTodos();
  let currentFilter = "all";
  let draggedTodoId = null;

  function normalizeStatus(item) {
    if (STATUSES.includes(item.status)) {
      return item.status;
    }
    return item.completed ? "done" : "todo";
  }

  function normalizePriority(value) {
    return value in PRIORITY_ORDER ? value : "medium";
  }

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.text === "string" &&
            (item.category === "work" || item.category === "life")
        )
        .map((item) => ({
          id: item.id,
          text: item.text,
          category: item.category,
          assignee: typeof item.assignee === "string" ? item.assignee : "",
          priority: normalizePriority(item.priority),
          status: normalizeStatus(item),
          createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
        }));
    } catch {
      return [];
    }
  }

  function saveTodos() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // Ignore storage quota or private mode errors gracefully.
    }
  }

  function createId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function addTodo(text, category, assignee, priority) {
    const trimmedText = text.trim();
    if (!trimmedText) return false;

    const normalizedCategory = category === "life" ? "life" : "work";
    const trimmedAssignee = (assignee || "").trim();
    const normalizedPriority = normalizePriority(priority);

    todos.unshift({
      id: createId(),
      text: trimmedText,
      category: normalizedCategory,
      assignee: trimmedAssignee,
      priority: normalizedPriority,
      status: "todo",
      createdAt: Date.now(),
    });

    saveTodos();
    render();
    return true;
  }

  function moveTodo(id, nextStatus) {
    if (!STATUSES.includes(nextStatus)) return;
    const target = todos.find((item) => item.id === id);
    if (!target || target.status === nextStatus) return;
    target.status = nextStatus;
    saveTodos();
    render();
  }

  function toggleTodo(id) {
    const target = todos.find((item) => item.id === id);
    if (!target) return;
    target.status = target.status === "done" ? "todo" : "done";
    saveTodos();
    render();
  }

  function deleteTodo(id) {
    const next = todos.filter((item) => item.id !== id);
    if (next.length === todos.length) return;
    todos = next;
    saveTodos();
    render();
  }

  function clearCompleted() {
    const next = todos.filter((item) => item.status !== "done");
    if (next.length === todos.length) return;
    todos = next;
    saveTodos();
    render();
  }

  function setFilter(filter) {
    if (filter !== "all" && filter !== "work" && filter !== "life") return;
    currentFilter = filter;
    render();
  }

  function getFilteredTodos() {
    if (currentFilter === "all") return todos;
    return todos.filter((item) => item.category === currentFilter);
  }

  function renderDate() {
    try {
      const formatter = new Intl.DateTimeFormat("zh-Hant-TW", {
        month: "long",
        day: "numeric",
        weekday: "short",
      });
      todayDateEl.textContent = formatter.format(new Date());
    } catch {
      todayDateEl.textContent = "";
    }
  }

  function createTodoElement(todo) {
    const isDone = todo.status === "done";
    const li = document.createElement("li");
    li.className = `todo-item${isDone ? " is-completed" : ""}`;
    li.dataset.id = todo.id;
    li.draggable = true;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = isDone;
    checkbox.setAttribute(
      "aria-label",
      `標記「${todo.text}」為${isDone ? "未完成" : "已完成"}`
    );

    const content = document.createElement("div");
    content.className = "todo-content";

    const textEl = document.createElement("p");
    textEl.className = "todo-text";
    textEl.textContent = todo.text;

    const meta = document.createElement("div");
    meta.className = "todo-meta";

    const categoryBadge = document.createElement("span");
    categoryBadge.className = `badge badge-${todo.category}`;
    categoryBadge.textContent = CATEGORY_LABELS[todo.category];
    meta.appendChild(categoryBadge);

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `badge badge-priority-${todo.priority}`;
    priorityBadge.textContent = PRIORITY_LABELS[todo.priority];
    meta.appendChild(priorityBadge);

    if (todo.assignee) {
      const assigneeBadge = document.createElement("span");
      assigneeBadge.className = "badge badge-assignee";
      assigneeBadge.textContent = `負責人：${todo.assignee}`;
      meta.appendChild(assigneeBadge);
    }

    content.appendChild(textEl);
    content.appendChild(meta);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.dataset.action = "delete";
    deleteBtn.setAttribute("aria-label", `刪除「${todo.text}」`);
    deleteBtn.textContent = "×";

    li.appendChild(checkbox);
    li.appendChild(content);
    li.appendChild(deleteBtn);

    return li;
  }

  function renderCounts() {
    const totalCount = todos.length;
    const workCount = todos.filter((t) => t.category === "work").length;
    const lifeCount = todos.filter((t) => t.category === "life").length;
    const doneCount = todos.filter((t) => t.status === "done").length;
    const remainingCount = totalCount - doneCount;

    summaryEl.textContent = `剩餘 ${remainingCount} 項未完成`;
    footerStatsEl.textContent = `共 ${totalCount} 項任務`;
    clearCompletedBtn.hidden = doneCount === 0;

    const counts = { all: totalCount, work: workCount, life: lifeCount };
    filterButtons.forEach((btn) => {
      const filter = btn.dataset.filter;
      const isActive = filter === currentFilter;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));

      const countSpan = btn.querySelector("[data-count]");
      if (countSpan && filter in counts) {
        countSpan.textContent = String(counts[filter]);
      }
    });
  }

  function render() {
    const visibleTodos = getFilteredTodos();

    STATUSES.forEach((status) => {
      const listEl = statusLists[status];
      const countEl = statusCounts[status];
      const emptyEl = statusEmpties[status];
      const items = visibleTodos
        .filter((todo) => todo.status === status)
        .sort((a, b) => {
          const diff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
          if (diff !== 0) return diff;
          return b.createdAt - a.createdAt;
        });

      listEl.textContent = "";
      items.forEach((todo) => {
        listEl.appendChild(createTodoElement(todo));
      });

      countEl.textContent = String(items.length);
      emptyEl.hidden = items.length > 0;
    });

    renderCounts();
  }

  function clearDragHighlights() {
    columns.forEach((col) => col.classList.remove("is-drag-over"));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const added = addTodo(
      taskInput.value,
      categorySelect.value,
      assigneeInput.value,
      prioritySelect.value
    );
    if (added) {
      taskInput.value = "";
      assigneeInput.value = "";
      prioritySelect.value = "medium";
      taskInput.focus();
    }
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  board.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains("todo-checkbox")) {
      return;
    }
    const item = target.closest(".todo-item");
    if (!item || !item.dataset.id) return;
    toggleTodo(item.dataset.id);
  });

  board.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const deleteBtn = target.closest('[data-action="delete"]');
    if (!deleteBtn) return;
    const item = deleteBtn.closest(".todo-item");
    if (!item || !item.dataset.id) return;
    deleteTodo(item.dataset.id);
  });

  board.addEventListener("dragstart", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const item = target.closest(".todo-item");
    if (!item || !item.dataset.id) return;

    draggedTodoId = item.dataset.id;
    item.classList.add("is-dragging");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggedTodoId);
    }
  });

  board.addEventListener("dragend", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement) {
      const item = target.closest(".todo-item");
      if (item) item.classList.remove("is-dragging");
    }
    draggedTodoId = null;
    clearDragHighlights();
  });

  columns.forEach((col) => {
    col.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      col.classList.add("is-drag-over");
    });

    col.addEventListener("dragleave", (event) => {
      if (event.relatedTarget && col.contains(event.relatedTarget)) {
        return;
      }
      col.classList.remove("is-drag-over");
    });

    col.addEventListener("drop", (event) => {
      event.preventDefault();
      col.classList.remove("is-drag-over");
      const targetStatus = col.dataset.status;
      const droppedId =
        (event.dataTransfer && event.dataTransfer.getData("text/plain")) || draggedTodoId;
      if (!droppedId || !targetStatus) return;
      moveTodo(droppedId, targetStatus);
      draggedTodoId = null;
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);

  renderDate();
  render();
})();
