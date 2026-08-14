const API_BASE = 'http://localhost:4001/api/tasks'

const listEl = document.getElementById('task-list')
const formEl = document.getElementById('add-form')
const titleInput = document.getElementById('title-input')

async function loadTasks() {
  const res = await fetch(API_BASE)
  const tasks = await res.json()
  render(tasks)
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
    label.textContent = task.title

    const deleteBtn = document.createElement('button')
    deleteBtn.textContent = 'Delete'
    deleteBtn.addEventListener('click', () => deleteTask(task.id))

    li.append(checkbox, label, deleteBtn)
    listEl.appendChild(li)
  }
}

async function toggleDone(task) {
  await fetch(`${API_BASE}/${task.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: task.title, done: !task.done })
  })
  loadTasks()
}

async function deleteTask(id) {
  await fetch(`${API_BASE}/${id}`, { method: 'DELETE' })
  loadTasks()
}

formEl.addEventListener('submit', async (e) => {
  e.preventDefault()
  const title = titleInput.value.trim()
  if (!title) return
  await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, done: false })
  })
  titleInput.value = ''
  loadTasks()
})

loadTasks()
