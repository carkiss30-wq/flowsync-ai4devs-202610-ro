import Task from '#models/task'
import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrar una tarea. `openspec/specs/tasks/spec.md` no tiene todavía ningún
 * requisito sobre el borrado: lo que se comprueba aquí sale de RF-12 del PRD
 * y de los criterios CA-1, CA-3, CA-10 y CA-11 de
 * `docs/backlog/E2-gestion-tareas/us-borrar-tarea.md`.
 */
test.group('Tasks | borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  /** Una cuenta con sesión iniciada. */
  async function cuenta(client: any, email: string) {
    const user = await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return { user, token: login.body().data.token as string }
  }

  const tareaDe = (user: User, title = 'Revisar el informe') =>
    Task.create({ title, status: 'pending', assigneeId: user.id })

  test('borrar una tarea responde 204 sin cuerpo y no toca las demás', async ({
    client,
    assert,
  }) => {
    const { user, token } = await cuenta(client, 'ada-borra@example.com')
    const task = await tareaDe(user)
    const otra = await tareaDe(user, 'Otra tarea')

    const response = await client
      .delete(`/api/v1/tasks/${task.id}`)
      .header('Authorization', `Bearer ${token}`)

    response.assertStatus(204)
    assert.equal(response.text(), '')
    assert.isNull(await Task.find(task.id))
    assert.isNotNull(await Task.find(otra.id))
  })

  test('se puede borrar la tarea de otra persona', async ({ client, assert }) => {
    const { user: responsable } = await cuenta(client, 'ada-responsable@example.com')
    const { token } = await cuenta(client, 'grace-borra@example.com')
    const task = await tareaDe(responsable)

    const response = await client
      .delete(`/api/v1/tasks/${task.id}`)
      .header('Authorization', `Bearer ${token}`)

    response.assertStatus(204)
    assert.isNull(await Task.find(task.id))
  })

  test('borrar una tarea que ya no existe responde 404', async ({ client }) => {
    const { user, token } = await cuenta(client, 'ada-repite@example.com')
    const task = await tareaDe(user)
    await task.delete()

    const response = await client
      .delete(`/api/v1/tasks/${task.id}`)
      .header('Authorization', `Bearer ${token}`)

    response.assertStatus(404)
  })

  test('sin sesión no se borra nada', async ({ client, assert }) => {
    const { user } = await cuenta(client, 'ada-sin-sesion@example.com')
    const task = await tareaDe(user)

    const response = await client.delete(`/api/v1/tasks/${task.id}`)

    response.assertStatus(401)
    assert.isNotNull(await Task.find(task.id))
  })
})
