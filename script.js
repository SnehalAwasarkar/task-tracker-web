const API_BASE = 'http://localhost:4001/api/tasks'

const listEl = document.getElementById('task-list')
const formEl = document.getElementById('add-form')
const titleInput = document.getElementById('title-input')
const gmailIdInput = document.getElementById('gmail-id-input')
const priorityInput = document.getElementById('priority-input')
const categoryInput = document.getElementById('category-input')
const dueDateInput = document.getElementById('due-date-input')
const recurrenceFrequencyInput = document.getElementById('recurrence-frequency')
const recurrenceIntervalInput = document.getElementById('recurrence-interval')
const recurrenceEndDateInput = document.getElementById('recurrence-end-date')
const filterCategoryEl = document.getElementById('filter-category')
const sortByEl = document.getElementById('sort-by')
const listStatusEl = document.getElementById('list-status')
const summaryErrorEl = document.getElementById('summary-error')
const toastEl = document.getElementById('toast')

const state = {
  statusFilter: 'all',
  categoryFilter: 'all',
  sort: ''
}

recurrenceFrequencyInput.addEventListener('change', () => {
  const hasFrequency = recurrenceFrequencyInput.value !== ''
  recurrenceIntervalInput.classList.toggle('hidden', !hasFrequency)
  recurrenceEndDateInput.classList.toggle('hidden', !hasFrequency)
})

document.getElementById('filter-status').addEventListener('click', (e) => {
  const btn = e.target.closest('button.toggle')
  if (!btn) return
  document.querySelectorAll('#filter-status .toggle').forEach(b => b.classList.remove('active'))
  btn.classList.add('active')
  state.statusFilter = btn.dataset.value
  refresh()
})

filterCategoryEl.addEventListener('change', () => {
  state.categoryFilter = filterCategoryEl.value
  refresh()
})

sortByEl.addEventListener('change', () => {
  state.sort = sortByEl.value
  refresh()
})

function buildTasksUrl() {
  const params = new URLSearchParams()
  if (state.categoryFilter !== 'all') params.set('category', state.categoryFilter)
  if (state.statusFilter !== 'all') params.set('done', state.statusFilter)
  if (state.sort) params.set('sort', state.sort)
  const qs = params.toString()
  return qs ? `${API_BASE}?${qs}` : API_BASE
}

let toastTimer = null
function showToast(message) {
  toastEl.textContent = message
  toastEl.classList.remove('hidden')
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden')
  }, 4000)
}

async function loadSummary() {
  summaryErrorEl.classList.add('hidden')
  summaryErrorEl.textContent = ''
  try {
    const res = await fetch(`${API_BASE}/summary`)
    if (!res.ok) throw new Error(`${res.status}`)
    const data = await res.json()
    document.getElementById('count-total').textContent = data.total
    document.getElementById('count-active').textContent = data.active
    document.getElementById('count-done').textContent = data.done
    document.getElementById('count-high').textContent = data.highPriority
  } catch {
    summaryErrorEl.textContent = 'Unable to load summary.'
    summaryErrorEl.classList.remove('hidden')
    ;['count-total', 'count-active', 'count-done', 'count-high'].forEach(id => {
      document.getElementById(id).textContent = '\u2014'
    })
  }
}

async function loadTasks() {
  listStatusEl.className = 'list-status'
  listStatusEl.textContent = 'Loading\u2026'
  listEl.innerHTML = ''

  let res
  try {
    res = await fetch(buildTasksUrl())
  } catch {
    listStatusEl.textContent = 'Unable to load tasks. Please check your connection and try again.'
    listStatusEl.classList.add('error')
    return
  }

  if (res.status === 400) {
    listStatusEl.textContent = "That filter combination isn't valid."
    listStatusEl.classList.add('error')
    state.statusFilter = 'all'
    state.categoryFilter = 'all'
    state.sort = ''
    document.querySelectorAll('#filter-status .toggle').forEach(b => {
      b.classList.toggle('active', b.dataset.value === 'all')
    })
    filterCategoryEl.value = 'all'
    sortByEl.value = ''
    return
  }

  if (!res.ok) {
    listStatusEl.textContent = 'Something went wrong loading your tasks. Please try again later.'
    listStatusEl.classList.add('error')
    return
  }

  const tasks = await res.json()
  listStatusEl.classList.add('hidden')

  if (tasks.length === 0) {
    listStatusEl.classList.remove('hidden')
    listStatusEl.textContent = emptyMessage()
    return
  }

  render(tasks)
}

function emptyMessage() {
  const cat = state.categoryFilter
  const status = state.statusFilter
  if (cat !== 'all') return `No ${cat} tasks yet`
  if (status === 'false') return 'No active tasks'
  if (status === 'true') return 'No completed tasks'
  return 'No tasks yet'
}

function formatDate(iso) {
  if (!iso) return 'No due date'
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function render(tasks) {
  listEl.innerHTML = ''
  for (const task of tasks) {
    const li = document.createElement('li')
    li.className = task.done ? 'done' : ''

    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.checked = task.done
    checkbox.addEventListener('change', () => toggleDone(task))

    const label = document.createElement('span')
    label.className = 'task-title'
    label.textContent = task.title

    const priorityBadge = document.createElement('span')
    priorityBadge.textContent = task.priority || 'medium'
    priorityBadge.className = `priority priority-${task.priority || 'medium'}`

    const categoryBadge = document.createElement('span')
    categoryBadge.textContent = task.category || 'personal'
    categoryBadge.className = 'category'

    const dueDateEl = document.createElement('span')
    dueDateEl.textContent = formatDate(task.dueDate)
    dueDateEl.className = 'due-date'

    const deleteBtn = document.createElement('button')
    deleteBtn.textContent = 'Delete'
    deleteBtn.addEventListener('click', () => deleteTask(task.id))

    const items = [checkbox, label]

    if (task.recurrence) {
      const repeatBadge = document.createElement('span')
      repeatBadge.className = 'recurrence-badge'
      const interval = task.recurrence.interval > 1 ? `${task.recurrence.interval} ` : ''
      repeatBadge.title = `Repeats every ${interval}${task.recurrence.frequency}`
      repeatBadge.textContent = '\u21BB'
      items.push(repeatBadge)
    }

    items.push(priorityBadge, categoryBadge, dueDateEl)

    if (task.recurrence && !task.done) {
      const stopBtn = document.createElement('button')
      stopBtn.textContent = 'Stop repeating'
      stopBtn.className = 'stop-repeat-btn'
      stopBtn.addEventListener('click', () => stopRecurrence(task.id, stopBtn))
      items.push(stopBtn)
    }

    items.push(deleteBtn)
    li.append(...items)
    listEl.appendChild(li)
  }
}

async function toggleDone(task) {
  const markingDone = !task.done
  const res = await fetch(`${API_BASE}/${task.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: task.title, done: markingDone, priority: task.priority, category: task.category, dueDate: task.dueDate, recurrence: task.recurrence || null })
  })

  if (res.ok && markingDone && task.recurrence) {
    const data = await res.json()
    if (data.nextOccurrence) {
      showToast(`Next occurrence created for ${formatDate(data.nextOccurrence.dueDate)}`)
    } else {
      showToast('This was the last occurrence')
    }
  }

  refresh()
}

async function stopRecurrence(id, btn) {
  btn.disabled = true
  try {
    const res = await fetch(`${API_BASE}/${id}/recurrence`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recurrence: null })
    })
    if (!res.ok) throw new Error(`${res.status}`)
    refresh()
  } catch {
    btn.disabled = false
    showToast("Unable to update this task's recurrence. Please try again.")
  }
}

async function deleteTask(id) {
  await fetch(`${API_BASE}/${id}`, { method: 'DELETE' })
  refresh()
}

function refresh() {
  loadSummary()
  loadTasks()
}

async function exportToExcel() {
  let res
  try {
    res = await fetch(buildTasksUrl())
  } catch {
    showToast('Unable to load tasks for export.')
    return
  }
  if (!res.ok) {
    showToast('Something went wrong. Could not export.')
    return
  }
  const tasks = await res.json()
  const headers = ['Title', 'Gmail ID', 'Priority', 'Category', 'Due Date', 'Status']
  const rows = tasks.map(t => [
    t.title,
    t.gmailId || '',
    t.priority || 'medium',
    t.category || 'personal',
    t.dueDate ? formatDate(t.dueDate) : 'No due date',
    t.done ? 'Done' : 'Active'
  ])
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'tasks.csv'
  a.click()
  URL.revokeObjectURL(url)
}

document.getElementById('export-btn').addEventListener('click', exportToExcel)

formEl.addEventListener('submit', async (e) => {
  e.preventDefault()
  const title = titleInput.value.trim()
  if (!title) return
  const gmailId = gmailIdInput.value.trim()
  const priority = priorityInput.value
  const category = categoryInput.value
  const dueDate = dueDateInput.value || null

  let recurrence = null
  const freq = recurrenceFrequencyInput.value
  if (freq) {
    recurrence = {
      frequency: freq,
      interval: parseInt(recurrenceIntervalInput.value, 10) || 1,
      endDate: recurrenceEndDateInput.value || null
    }
  }

  await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, done: false, priority, category, dueDate, recurrence, gmailId })
  })
  titleInput.value = ''
  gmailIdInput.value = ''
  priorityInput.value = 'medium'
  categoryInput.value = 'personal'
  dueDateInput.value = ''
  recurrenceFrequencyInput.value = ''
  recurrenceIntervalInput.value = '1'
  recurrenceIntervalInput.classList.add('hidden')
  recurrenceEndDateInput.value = ''
  recurrenceEndDateInput.classList.add('hidden')
  refresh()
})

refresh()
